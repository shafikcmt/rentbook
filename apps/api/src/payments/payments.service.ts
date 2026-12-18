import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { BkashClient } from './bkash.client';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
    private readonly bkash: BkashClient,
    private readonly config: ConfigService,
  ) {}

  private get apiPublicUrl() {
    return this.config.get<string>('API_PUBLIC_URL', 'http://localhost:4000').replace(/\/$/, '');
  }

  get partnerUrl() {
    return this.config.get<string>('PARTNER_URL', 'http://localhost:3002').replace(/\/$/, '');
  }

  /** Owner/driver pays wallet dues (or tops up) with bKash. */
  async startDuesPayment(userId: string, amount: number) {
    const wallet = await this.wallet.ensure(userId);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const pending = await this.prisma.transaction.create({
      data: {
        walletId: wallet.id,
        type: 'TOP_UP',
        status: 'PENDING',
        amount,
        method: 'bkash',
        note: 'Wallet dues payment',
      },
    });
    try {
      const created = await this.bkash.create({
        amount,
        invoice: pending.id,
        payer: user.phone.replace('+88', ''),
        callbackURL: `${this.apiPublicUrl}/api/v1/payments/bkash/callback`,
      });
      await this.prisma.transaction.update({
        where: { id: pending.id },
        data: { reference: created.paymentID },
      });
      return { url: created.bkashURL, paymentID: created.paymentID, mock: this.bkash.isMock };
    } catch (error) {
      await this.prisma.transaction.update({
        where: { id: pending.id },
        data: { status: 'FAILED' },
      });
      throw new BadRequestException(
        `bKash is not available right now: ${(error as Error).message}`,
      );
    }
  }

  /** bKash redirects here after the customer pays or cancels. Returns where to send the browser. */
  async handleCallback(paymentID: string, status: string): Promise<string> {
    const back = (result: string) => `${this.partnerUrl}/bn/wallet?payment=${result}`;
    const pending = await this.prisma.transaction.findFirst({
      where: { reference: paymentID, method: 'bkash' },
    });
    if (!pending) return back('failed');
    if (pending.status === 'SUCCESS') return back('success');
    if (status !== 'success') {
      await this.prisma.transaction.update({
        where: { id: pending.id },
        data: { status: 'FAILED' },
      });
      return back(status === 'cancel' ? 'cancelled' : 'failed');
    }

    const result = await this.bkash.execute(paymentID, pending.amount);
    if (!result.ok) {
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
        method: 'bkash',
        reference: result.trxID ?? paymentID,
        pendingId: pending.id,
      });
    });
    return back('success');
  }

  get isMock() {
    return this.bkash.isMock;
  }
}
