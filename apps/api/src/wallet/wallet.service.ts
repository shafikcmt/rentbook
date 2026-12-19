import { BadRequestException, Injectable } from '@nestjs/common';
import { availableForPayout, isWalletOverLimit, type WalletDto } from '@rentbook/types';
import type { Prisma, TransactionType } from '../generated/prisma/client';
import { toTransaction } from '../common/serializers';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';

type Tx = Prisma.TransactionClient;

/**
 * Driver/owner wallet. Cash trips debit commission so the balance can go negative;
 * past `-negativeLimit` the wallet is blocked from new trips until dues are paid with bKash.
 */
@Injectable()
export class WalletService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  async ensure(userId: string, tx: Tx = this.prisma) {
    const existing = await tx.wallet.findUnique({ where: { userId } });
    if (existing) return existing;
    return tx.wallet.create({
      data: { userId, negativeLimit: await this.settings.getInt('default_negative_limit') },
    });
  }

  /** Move money in or out of a wallet and record it, then re-evaluate the auto-block. */
  async apply(
    tx: Tx,
    userId: string,
    entry: {
      type: TransactionType;
      amount: number;
      tripId?: string;
      method?: string;
      reference?: string;
      note?: string;
      /** Complete this PENDING transaction instead of creating a new one */
      pendingId?: string;
    },
  ) {
    const wallet = await this.ensure(userId, tx);
    const updated = await tx.wallet.update({
      where: { id: wallet.id },
      data: { balance: { increment: entry.amount } },
    });
    const wasOver = isWalletOverLimit(wallet.balance, wallet.negativeLimit);
    const over = isWalletOverLimit(updated.balance, updated.negativeLimit);
    // Auto-block when dues pass the limit; auto-unblock only when paying brings it back.
    // A manual admin block (wallet within limit) stays until the admin lifts it.
    const isBlocked = over ? true : wasOver ? false : updated.isBlocked;
    if (isBlocked !== updated.isBlocked) {
      await tx.wallet.update({ where: { id: wallet.id }, data: { isBlocked } });
    }
    if (entry.pendingId) {
      await tx.transaction.update({
        where: { id: entry.pendingId },
        data: { status: 'SUCCESS', balanceAfter: updated.balance, reference: entry.reference },
      });
      return { ...updated, isBlocked };
    }
    await tx.transaction.create({
      data: {
        walletId: wallet.id,
        tripId: entry.tripId,
        type: entry.type,
        status: 'SUCCESS',
        amount: entry.amount,
        balanceAfter: updated.balance,
        method: entry.method ?? 'system',
        reference: entry.reference,
        note: entry.note,
      },
    });
    return { ...updated, isBlocked };
  }

  async get(userId: string): Promise<WalletDto> {
    const wallet = await this.ensure(userId);
    const transactions = await this.prisma.transaction.findMany({
      where: { walletId: wallet.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { trip: { select: { code: true } } },
    });
    const pending = await this.prisma.transaction.aggregate({
      where: { walletId: wallet.id, type: 'WITHDRAWAL', status: 'PENDING' },
      _sum: { amount: true },
    });
    const pendingPayouts = Math.abs(pending._sum.amount ?? 0);
    return {
      balance: wallet.balance,
      negativeLimit: wallet.negativeLimit,
      isBlocked: wallet.isBlocked,
      due: Math.max(0, -wallet.balance),
      pendingPayouts,
      available: availableForPayout(wallet.balance, pendingPayouts),
      transactions: transactions.map(toTransaction),
    };
  }

  async assertCanTakeTrips(userId: string) {
    const wallet = await this.ensure(userId);
    if (wallet.isBlocked || isWalletOverLimit(wallet.balance, wallet.negativeLimit)) {
      throw new BadRequestException('WALLET_BLOCKED');
    }
  }
}
