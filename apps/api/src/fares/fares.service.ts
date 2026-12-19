import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  calculateFixedFare,
  decidePricingMode,
  estimateWaitingCharge,
  isBidWithinRange,
  median,
  suggestedBidRange,
  type LatLng,
  type QuoteDto,
  type TripType,
} from '@rentbook/types';
import type { Fare, Prisma, VehicleType } from '../generated/prisma/client';
import { toFare } from '../common/serializers';
import { PlacesService } from '../places/places.service';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';

export interface QuoteInput {
  vehicleType: VehicleType;
  tripType: TripType;
  pickup: LatLng;
  drop: LatLng;
  waitHours?: number;
  discount?: number;
}

@Injectable()
export class FaresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly places: PlacesService,
    private readonly settings: SettingsService,
  ) {}

  async listActive() {
    const fares = await this.prisma.fare.findMany({
      where: { isActive: true },
      orderBy: [{ vehicleType: 'asc' }, { fromArea: 'asc' }],
    });
    return fares.map(toFare);
  }

  async listAll() {
    const fares = await this.prisma.fare.findMany({
      orderBy: [{ vehicleType: 'asc' }, { fromArea: 'asc' }],
    });
    return fares.map(toFare);
  }

  /** Route fare (either direction) if the admin set one, otherwise the general fare. */
  async findRule(
    vehicleType: VehicleType,
    fromArea: string,
    toArea: string,
  ): Promise<{ fare: Fare; isRoute: boolean }> {
    const route = await this.prisma.fare.findFirst({
      where: {
        vehicleType,
        isActive: true,
        OR: [
          { fromArea, toArea },
          { fromArea: toArea, toArea: fromArea },
        ],
      },
    });
    if (route) return { fare: route, isRoute: true };
    const general = await this.prisma.fare.findFirst({
      where: { vehicleType, isActive: true, fromArea: null },
      orderBy: { updatedAt: 'desc' },
    });
    if (!general) throw new BadRequestException('This vehicle type is not available right now');
    return { fare: general, isRoute: false };
  }

  async quote(
    input: QuoteInput,
  ): Promise<
    QuoteDto & { fareId: string; commissionPct: number; fromArea: string; toArea: string }
  > {
    const distanceKm = await this.places.distanceKm(input.pickup, input.drop);
    const fromArea = this.places.areaOf(input.pickup);
    const toArea = this.places.areaOf(input.drop);
    const { fare, isRoute } = await this.findRule(input.vehicleType, fromArea, toArea);

    const pricingMode = isRoute
      ? fare.pricingMode
      : decidePricingMode(distanceKm, await this.settings.getInt('long_trip_km'));
    const fixed = calculateFixedFare(fare, distanceKm, input.tripType);
    const range =
      pricingMode === 'BIDDING'
        ? suggestedBidRange(fare, distanceKm, input.tripType)
        : { min: fixed, max: fixed };
    const isRound = input.tripType === 'ROUND_TRIP';

    return {
      fareId: fare.id,
      commissionPct: Number(fare.commissionPct),
      fromArea,
      toArea,
      vehicleType: input.vehicleType,
      tripType: input.tripType,
      pricingMode,
      distanceKm,
      fare: pricingMode === 'BIDDING' ? Math.round((range.min + range.max) / 2) : fixed,
      range,
      waitingPerHour: isRound ? fare.waitingPerHour : 0,
      freeWaitMinutes: isRound ? fare.freeWaitMinutes : 0,
      waitingEstimate: isRound
        ? estimateWaitingCharge(input.waitHours ?? 0, fare.waitingPerHour, fare.freeWaitMinutes)
        : 0,
      discount: input.discount ?? 0,
    };
  }

  /**
   * What a long route usually costs: median accepted bid on this route (either direction)
   * in the last 90 days. Null until at least 3 trips.
   */
  async typicalFare(vehicleType: VehicleType, fromArea: string | null, toArea: string | null) {
    if (!fromArea || !toArea) return null;
    const rows = await this.prisma.trip.findMany({
      where: {
        vehicleType,
        pricingMode: 'BIDDING',
        finalFare: { not: null },
        status: { not: 'CANCELLED' },
        createdAt: { gte: new Date(Date.now() - 90 * 86_400_000) },
        OR: [
          { fromArea, toArea },
          { fromArea: toArea, toArea: fromArea },
        ],
      },
      select: { finalFare: true },
      take: 500,
    });
    if (rows.length < 3) return null;
    return median(rows.map((r) => r.finalFare!));
  }

  /** Owners can only bid inside the admin-defined min/max. */
  assertBidAllowed(amount: number, range: { min: number; max: number }) {
    if (!isBidWithinRange(amount, range)) {
      throw new BadRequestException(
        `Bid must be between ৳${range.min / 100} and ৳${range.max / 100}`,
      );
    }
  }

  async create(data: Prisma.FareCreateInput) {
    this.assertSane(data);
    return toFare(await this.prisma.fare.create({ data }));
  }

  async update(id: string, data: Prisma.FareUpdateInput) {
    const existing = await this.prisma.fare.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Fare not found');
    this.assertSane({ ...existing, ...data } as { minFare: number; maxFare: number });
    return toFare(await this.prisma.fare.update({ where: { id }, data }));
  }

  private assertSane(f: { minFare?: unknown; maxFare?: unknown }) {
    if (typeof f.minFare === 'number' && typeof f.maxFare === 'number' && f.minFare > f.maxFare) {
      throw new BadRequestException('Minimum fare must not be above maximum fare');
    }
  }
}
