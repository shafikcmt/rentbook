import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  FRAUD_LIMITS,
  isFarFrom,
  isTooFast,
  type FraudKind,
  type LatLng,
} from '@rentbook/types';
import type { Redis } from 'ioredis';
import { PrismaService } from '../prisma/prisma.service';
import { REDIS } from '../redis/redis.module';

/**
 * Simple, explainable fraud checks. They never block a trip on their own:
 * they leave a flag for an admin to review (Admin → Safety), except too many
 * cancellations, which pauses new bookings for a while.
 */
@Injectable()
export class FraudService {
  private readonly logger = new Logger(FraudService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  async flag(userId: string, kind: FraudKind, detail: string, tripId?: string) {
    try {
      // One open flag of a kind per trip (or per user per day for counters) is enough.
      const since = new Date(Date.now() - 86_400_000);
      const existing = await this.prisma.fraudFlag.findFirst({
        where: tripId
          ? { userId, kind, tripId }
          : { userId, kind, tripId: null, createdAt: { gte: since } },
      });
      if (existing) return;
      await this.prisma.fraudFlag.create({ data: { userId, kind, detail, tripId } });
    } catch (error) {
      this.logger.warn(`Could not save fraud flag: ${(error as Error).message}`);
    }
  }

  private async lastFix(vehicleId: string | null): Promise<(LatLng & { at: Date }) | null> {
    if (!vehicleId) return null;
    const v = await this.prisma.vehicle.findUnique({
      where: { id: vehicleId },
      select: { lat: true, lng: true, locationAt: true },
    });
    return v?.lat != null && v.lng != null && v.locationAt
      ? { lat: v.lat, lng: v.lng, at: v.locationAt }
      : null;
  }

  /** Driver pressed "start trip": were they actually at the pickup? */
  async onStart(trip: {
    id: string;
    code: string;
    driverId: string | null;
    vehicleId: string | null;
    pickupLat: number;
    pickupLng: number;
  }) {
    if (!trip.driverId) return;
    const fix = await this.lastFix(trip.vehicleId);
    if (isFarFrom(fix, { lat: trip.pickupLat, lng: trip.pickupLng }, FRAUD_LIMITS.startFarKm)) {
      await this.flag(
        trip.driverId,
        'START_FAR_FROM_PICKUP',
        `${trip.code}: started more than ${FRAUD_LIMITS.startFarKm} km from the pickup`,
        trip.id,
      );
    }
  }

  /** Driver pressed "complete": near the drop, and not impossibly fast? */
  async onComplete(trip: {
    id: string;
    code: string;
    type: string;
    driverId: string | null;
    vehicleId: string | null;
    dropLat: number;
    dropLng: number;
    distanceKm: number | null;
    startedAt: Date | null;
  }) {
    if (!trip.driverId) return;
    if (isTooFast(trip.distanceKm, trip.startedAt, new Date())) {
      await this.flag(
        trip.driverId,
        'TOO_FAST',
        `${trip.code}: ${trip.distanceKm} km finished too fast`,
        trip.id,
      );
    }
    // Up-down trips end back near the pickup, so only check one-way trips.
    if (trip.type === 'ONE_WAY') {
      const fix = await this.lastFix(trip.vehicleId);
      if (isFarFrom(fix, { lat: trip.dropLat, lng: trip.dropLng }, FRAUD_LIMITS.completeFarKm)) {
        await this.flag(
          trip.driverId,
          'COMPLETE_FAR_FROM_DROP',
          `${trip.code}: completed more than ${FRAUD_LIMITS.completeFarKm} km from the drop`,
          trip.id,
        );
      }
    }
  }

  private cancelsToday(customerId: string) {
    return this.prisma.trip.count({
      where: {
        customerId,
        status: 'CANCELLED',
        cancelledAt: { gte: new Date(Date.now() - 86_400_000) },
        cancelReason: { not: { startsWith: 'Admin' } },
      },
    });
  }

  /** After a customer cancels. */
  async onCustomerCancel(customerId: string) {
    const count = await this.cancelsToday(customerId);
    if (count >= FRAUD_LIMITS.cancelsFlag) {
      await this.flag(customerId, 'MANY_CANCELS', `${count} cancellations in 24 hours`);
    }
  }

  /** Too many cancellations in a day: pause new bookings until it calms down. */
  async bookingPaused(customerId: string): Promise<boolean> {
    return (await this.cancelsToday(customerId)) >= FRAUD_LIMITS.cancelsBlock;
  }

  /** Driver gave an accepted trip back. Counted per day in Redis. */
  async onRelease(driverId: string) {
    try {
      const key = `fraud:release:${driverId}`;
      const n = await this.redis.incr(key);
      if (n === 1) await this.redis.expire(key, 86_400);
      if (n >= FRAUD_LIMITS.releasesFlag) {
        await this.flag(driverId, 'MANY_RELEASES', `${n} accepted trips given back in 24 hours`);
      }
    } catch (error) {
      this.logger.warn(`Release counter failed: ${(error as Error).message}`);
    }
  }
}
