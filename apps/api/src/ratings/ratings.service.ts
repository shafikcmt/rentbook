import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { addRating, isValidStars, type RatingDto } from '@rentbook/types';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RatingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The viewer's own rating on a trip, if they gave one. */
  async mine(tripId: string, fromId: string): Promise<RatingDto | null> {
    const r = await this.prisma.rating.findUnique({
      where: { tripId_fromId: { tripId, fromId } },
    });
    return r ? { stars: r.stars, comment: r.comment } : null;
  }

  /**
   * Customer rates the driver, or the driver rates the customer, once per completed trip.
   * `side` says who is rating so we know who receives the stars.
   */
  async rate(
    tripId: string,
    fromId: string,
    side: 'customer' | 'driver',
    stars: number,
    comment?: string,
  ): Promise<RatingDto> {
    if (!isValidStars(stars)) throw new BadRequestException('Give 1 to 5 stars');
    return this.prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findUnique({ where: { id: tripId } });
      const mineAs = side === 'customer' ? trip?.customerId : trip?.driverId;
      if (!trip || mineAs !== fromId) throw new NotFoundException('Trip not found');
      if (trip.status !== 'COMPLETED') throw new BadRequestException('Rate after the trip ends');
      const toId = side === 'customer' ? trip.driverId : trip.customerId;
      if (!toId) throw new BadRequestException('Nobody to rate on this trip');

      const exists = await tx.rating.findUnique({
        where: { tripId_fromId: { tripId, fromId } },
      });
      if (exists) throw new BadRequestException('You already rated this trip');

      const text = comment?.trim() || null;
      await tx.rating.create({ data: { tripId, fromId, toId, stars, comment: text } });
      const target = await tx.user.findUniqueOrThrow({ where: { id: toId } });
      const next = addRating({ avg: target.ratingAvg, count: target.ratingCount }, stars);
      await tx.user.update({
        where: { id: toId },
        data: { ratingAvg: next.avg, ratingCount: next.count },
      });
      return { stars, comment: text };
    });
  }
}
