import { Injectable } from '@nestjs/common';
import { settleTrip } from '@rentbook/types';
import type { Prisma } from '../generated/prisma/client';
import { WalletService } from './wallet.service';

type Tx = Prisma.TransactionClient;

/**
 * Moves money in the driver's wallet once a trip is paid (the owner's wallet for fleet trips).
 * - Cash: driver keeps the cash, commission is debited, referral discount is refunded by RentBook.
 * - Online: the customer paid the merchant account, the driver is credited fare minus commission.
 * Call inside the same DB transaction that marks the trip PAID, exactly once per trip.
 */
@Injectable()
export class SettlementService {
  constructor(private readonly wallet: WalletService) {}

  async settle(
    tx: Tx,
    trip: {
      id: string;
      code: string;
      driverId: string | null;
      vehicleId?: string | null;
      finalFare: number | null;
      estimatedFare: number | null;
      waitingCharge: number;
      discount: number;
    },
    commissionPct: number,
    method: 'CASH' | 'ONLINE',
    reference?: string,
    /** Online: which gateway collected the money (bkash, nagad, card) or "invoice" */
    channel = 'bkash',
  ) {
    const s = settleTrip({
      fare: trip.finalFare ?? trip.estimatedFare ?? 0,
      waitingCharge: trip.waitingCharge,
      discount: trip.discount,
      commissionPct,
      paymentMethod: method,
    });
    // Fleet trips are paid to (and charged from) the vehicle owner's wallet.
    const vehicle = trip.vehicleId
      ? await tx.vehicle.findUnique({ where: { id: trip.vehicleId }, select: { ownerId: true } })
      : null;
    const driverId = vehicle?.ownerId ?? trip.driverId;
    if (!driverId) return s;

    if (method === 'CASH') {
      if (s.commission > 0) {
        await this.wallet.apply(tx, driverId, {
          type: 'COMMISSION',
          amount: -s.commission,
          tripId: trip.id,
          method: 'cash',
          note: `Commission ${trip.code}`,
        });
      }
      if (trip.discount > 0) {
        await this.wallet.apply(tx, driverId, {
          type: 'REFUND',
          amount: Math.min(trip.discount, s.total),
          tripId: trip.id,
          note: `Referral discount paid by RentBook ${trip.code}`,
        });
      }
    } else {
      await this.wallet.apply(tx, driverId, {
        type: 'TRIP_EARNING',
        amount: s.walletDelta,
        tripId: trip.id,
        method: channel,
        reference,
        note:
          channel === 'invoice'
            ? `Earning ${trip.code} (business monthly bill)`
            : `Earning ${trip.code} (paid online)`,
      });
    }
    return s;
  }
}
