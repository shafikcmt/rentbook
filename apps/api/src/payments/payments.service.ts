import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  formatTaka,
  PAYMENT_GATEWAYS,
  type OnlinePaymentStart,
  type PaymentGateway,
} from '@rentbook/types';
import { amountDue } from '../common/serializers';
import { PushService } from '../push/push.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { TrackingService } from '../tracking/tracking.service';
import { SettlementService } from '../wallet/settlement.service';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { BkashClient } from './bkash.client';
import { CardClient } from './card.client';
import type { PaymentGatewayClient } from './gateway';
import { NagadClient } from './nagad.client';

const GATEWAY_LABEL: Record<PaymentGateway, string> = {
  bkash: 'bKash',
  nagad: 'Nagad',
  card: 'card',
};

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
    private readonly bkash: BkashClient,
    private readonly nagad: NagadClient,
    private readonly card: CardClient,
    private readonly config: ConfigService,
    private readonly settlement: SettlementService,
    private readonly realtime: RealtimeGateway,
    private readonly push: PushService,
    private readonly tracking: TrackingService,
  ) {}

  gateway(id: string): PaymentGatewayClient {
    if (id === 'nagad') return this.nagad;
    if (id === 'card') return this.card;
    if (id === 'bkash') return this.bkash;
    throw new NotFoundException('Unknown payment method');
  }

  /** Which online methods are live and which still run on the test page. */
  methods() {
    return PAYMENT_GATEWAYS.map((id) => ({ id, mock: this.gateway(id).isMock }));
  }

  private callbackUrl(gateway: PaymentGateway) {
    return `${this.apiPublicUrl}/api/v1/payments/${gateway}/callback`;
  }

  get webUrl() {
    return this.config.get<string>('WEB_URL', 'http://localhost:3000').replace(/\/$/, '');
  }

  /** Deep links back into the mobile apps after bKash. */
  static readonly CUSTOMER_APP_URL = 'rentbook://';
  static readonly DRIVER_APP_URL = 'rentbook-partner://';

  private get apiPublicUrl() {
    return this.config.get<string>('API_PUBLIC_URL', 'http://localhost:4000').replace(/\/$/, '');
  }

  get partnerUrl() {
    return this.config.get<string>('PARTNER_URL', 'http://localhost:3002').replace(/\/$/, '');
  }

  /** Owner/driver pays wallet dues (or tops up) with bKash, Nagad or card. */
  async startDuesPayment(
    userId: string,
    amount: number,
    returnTo: 'web' | 'app' = 'web',
    method: PaymentGateway = 'bkash',
  ) {
    const gateway = this.gateway(method);
    const wallet = await this.wallet.ensure(userId);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const pending = await this.prisma.transaction.create({
      data: {
        walletId: wallet.id,
        type: 'TOP_UP',
        status: 'PENDING',
        amount,
        method,
        // The "(app)" marker sends the driver back into the app after bKash.
        note: returnTo === 'app' ? 'Wallet dues payment (app)' : 'Wallet dues payment',
      },
    });
    try {
      const created = await gateway.create({
        amount,
        invoice: pending.id,
        payer: user.phone.replace('+88', ''),
        payerName: user.name,
        callbackURL: this.callbackUrl(method),
      });
      await this.prisma.transaction.update({
        where: { id: pending.id },
        data: { reference: created.paymentID },
      });
      return {
        url: created.url,
        paymentID: created.paymentID,
        mock: gateway.isMock,
        gateway: method,
      };
    } catch (error) {
      await this.prisma.transaction.update({
        where: { id: pending.id },
        data: { status: 'FAILED' },
      });
      throw new BadRequestException(
        `${GATEWAY_LABEL[method]} is not available right now: ${(error as Error).message}`,
      );
    }
  }

  /** Customer pays a completed ONLINE trip with bKash, Nagad or card. */
  async startTripPayment(
    userId: string,
    tripId: string,
    returnTo: 'web' | 'app',
    method: PaymentGateway = 'bkash',
  ): Promise<OnlinePaymentStart> {
    const gateway = this.gateway(method);
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: { customer: true },
    });
    if (!trip || trip.customerId !== userId) throw new NotFoundException('Trip not found');
    const amount = amountDue(trip);
    if (amount <= 0) throw new BadRequestException('Nothing to pay for this trip');

    const payment = await this.prisma.payment.create({
      data: { tripId, userId, amount, method, returnTo },
    });
    try {
      const created = await gateway.create({
        amount,
        invoice: payment.id,
        payer: trip.customer.phone.replace('+88', ''),
        payerName: trip.customer.name,
        callbackURL: this.callbackUrl(method),
      });
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { reference: created.paymentID },
      });
      return { url: created.url, mock: gateway.isMock, gateway: method };
    } catch (error) {
      await this.prisma.payment.update({ where: { id: payment.id }, data: { status: 'FAILED' } });
      throw new BadRequestException(
        `${GATEWAY_LABEL[method]} is not available right now: ${(error as Error).message}`,
      );
    }
  }

  /**
   * The gateway sends the payer back here after paying or cancelling.
   * `status` is normalised to success | cancel | failure. Returns where to send the browser.
   */
  async handleCallback(
    gatewayId: string,
    paymentID: string,
    status: string,
    extra: Record<string, string> = {},
  ): Promise<string> {
    const gateway = this.gateway(gatewayId);
    const tripPayment = paymentID
      ? await this.prisma.payment.findUnique({ where: { reference: paymentID } })
      : null;
    if (tripPayment && tripPayment.method === gateway.id) {
      return this.handleTripCallback(gateway, tripPayment.id, paymentID, status, extra);
    }

    const pending = paymentID
      ? await this.prisma.transaction.findFirst({
          where: { reference: paymentID, method: gateway.id, type: 'TOP_UP' },
        })
      : null;
    const toApp = pending?.note?.endsWith('(app)');
    const back = (result: string) =>
      toApp
        ? `${PaymentsService.DRIVER_APP_URL}wallet?payment=${result}`
        : `${this.partnerUrl}/bn/wallet?payment=${result}`;
    if (!pending) return back('failed');
    if (pending.status === 'SUCCESS') return back('success');
    if (status !== 'success') {
      await this.prisma.transaction.update({
        where: { id: pending.id },
        data: { status: 'FAILED' },
      });
      return back(status === 'cancel' ? 'cancelled' : 'failed');
    }

    const result = await gateway.execute(paymentID, pending.amount, extra);
    if (!result.ok || (result.amount !== undefined && result.amount < pending.amount)) {
      await this.prisma.transaction.update({
        where: { id: pending.id },
        data: { status: 'FAILED', note: result.message },
      });
      return back('failed');
    }
    const wallet = await this.prisma.wallet.findUniqueOrThrow({ where: { id: pending.walletId } });
    await this.prisma.$transaction(async (tx) => {
      // Guard against double callbacks.
      const fresh = await tx.transaction.findUniqueOrThrow({ where: { id: pending.id } });
      if (fresh.status === 'SUCCESS') return;
      await this.wallet.apply(tx, wallet.userId, {
        type: 'TOP_UP',
        amount: result.amount ?? pending.amount,
        method: gateway.id,
        reference: result.trxID ?? paymentID,
        pendingId: pending.id,
      });
    });
    return back('success');
  }

  private async handleTripCallback(
    gateway: PaymentGatewayClient,
    paymentId: string,
    paymentID: string,
    status: string,
    extra: Record<string, string>,
  ): Promise<string> {
    const payment = await this.prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    const back = (result: string) =>
      payment.returnTo === 'app'
        ? `${PaymentsService.CUSTOMER_APP_URL}trips/${payment.tripId}?payment=${result}`
        : `${this.webUrl}/bn/trips/${payment.tripId}?payment=${result}`;
    if (payment.status === 'SUCCESS') return back('success');
    if (status !== 'success') {
      await this.prisma.payment.update({ where: { id: payment.id }, data: { status: 'FAILED' } });
      return back(status === 'cancel' ? 'cancelled' : 'failed');
    }
    const result = await gateway.execute(paymentID, payment.amount, extra);
    if (!result.ok || (result.amount !== undefined && result.amount < payment.amount)) {
      await this.prisma.payment.update({ where: { id: payment.id }, data: { status: 'FAILED' } });
      return back('failed');
    }

    const paid = await this.prisma.$transaction(async (tx) => {
      const fresh = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });
      if (fresh.status === 'SUCCESS') return null;
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'SUCCESS', trxId: result.trxID ?? null },
      });
      // Only the first successful payment settles the trip.
      const marked = await tx.trip.updateMany({
        where: { id: payment.tripId, paymentStatus: 'UNPAID', paymentMethod: 'ONLINE' },
        data: { paymentStatus: 'PAID' },
      });
      if (marked.count !== 1) return null;
      const trip = await tx.trip.findUniqueOrThrow({
        where: { id: payment.tripId },
        include: { fare: true, customer: true },
      });
      await this.settlement.settle(
        tx,
        trip,
        trip.fare ? Number(trip.fare.commissionPct) : 0,
        'ONLINE',
        result.trxID ?? paymentID,
        gateway.id,
      );
      return trip;
    });

    if (paid) {
      this.realtime.emitTripUpdate(paid.id, 'trip:paid', { id: paid.id });
      if (paid.driverId) {
        void this.push.toUsers(
          [paid.driverId],
          {
            title: `কাস্টমার ${GATEWAY_LABEL[gateway.id] === 'card' ? 'কার্ডে' : `${GATEWAY_LABEL[gateway.id]}-এ`} পে করেছেন`,
            body: `${paid.code} · ${formatTaka(payment.amount)}`,
            data: { tripId: paid.id },
          },
          'driver',
        );
      }
      void this.tracking.metaEvent(
        'Purchase',
        { id: paid.customer.id, phone: paid.customer.phone, name: paid.customer.name },
        { eventId: `purchase-${paid.id}` },
        { value: payment.amount, contentName: paid.vehicleType },
      );
    }
    return back('success');
  }

  isMock(gatewayId: string) {
    return this.gateway(gatewayId).isMock;
  }
}
