import { BadRequestException, Injectable } from '@nestjs/common';
import { calculateCommission, isBidWithinRange } from '@rentbook/types';
import { PrismaService } from '../prisma/prisma.service';
import type { VehicleType } from '../generated/prisma/client';

@Injectable()
export class FaresService {
  constructor(private readonly prisma: PrismaService) {}

  listActive() {
    return this.prisma.fare.findMany({
      where: { isActive: true },
      orderBy: [{ vehicleType: 'asc' }, { baseFare: 'asc' }],
    });
  }

  /** Fixed-fare estimate for a short trip: base + per-km, never below the admin minimum. */
  async estimate(vehicleType: VehicleType, distanceKm: number) {
    const fare = await this.prisma.fare.findFirst({
      where: { vehicleType, isActive: true, pricingMode: 'FIXED', fromArea: null },
    });
    if (!fare) throw new BadRequestException('No active fare for this vehicle type');

    const raw = fare.baseFare + Math.round(fare.perKm * distanceKm);
    const amount = Math.max(raw, fare.minFare);
    return {
      fareId: fare.id,
      amount,
      commission: calculateCommission(amount, Number(fare.commissionPct)),
    };
  }

  /** Owners can only bid inside the admin-defined min/max. */
  assertBidAllowed(amount: number, fare: { minFare: number; maxFare: number }) {
    if (!isBidWithinRange(amount, { min: fare.minFare, max: fare.maxFare })) {
      throw new BadRequestException(
        `Bid must be between ${fare.minFare / 100} and ${fare.maxFare / 100} BDT`,
      );
    }
  }
}
