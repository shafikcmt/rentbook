import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  canCustomerCancel,
  formatTaka,
  localBdPhone,
  OPEN_TRIP_STATUSES,
  type TripDto,
} from '@rentbook/types';
import type { Prisma } from '../generated/prisma/client';
import { AuthService } from '../auth/auth.service';
import type { AuthUser } from '../common/auth.guard';
import { tripCode } from '../common/codes';
import { bidInclude, toBid, toTrip, tripInclude } from '../common/serializers';
import { FaresService } from '../fares/fares.service';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { SmsService } from '../sms/sms.service';
import type { ClientContext } from '../tracking/tracking.service';
import { TrackingService } from '../tracking/tracking.service';
import type { CreateTripDto } from './trips.dto';

@Injectable()
export class TripsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fares: FaresService,
    private readonly auth: AuthService,
    private readonly realtime: RealtimeGateway,
    private readonly sms: SmsService,
    private readonly tracking: TrackingService,
  ) {}

  /** Completed trip counts, shown next to bidders so customers can judge experience. */
  async completedCounts(userIds: string[]): Promise<Map<string, number>> {
    if (!userIds.length) return new Map();
    const rows = await this.prisma.trip.groupBy({
      by: ['driverId'],
      where: { driverId: { in: userIds }, status: 'COMPLETED' },
      _count: { _all: true },
    });
    return new Map(rows.map((r) => [r.driverId!, r._count._all]));
  }

  async create(user: AuthUser, dto: CreateTripDto, ctx: ClientContext): Promise<TripDto> {
    if (dto.scheduledAt) {
      const at = new Date(dto.scheduledAt).getTime();
      if (at < Date.now() - 5 * 60_000) throw new BadRequestException('Pick a time in the future');
      if (at > Date.now() + 30 * 86_400_000)
        throw new BadRequestException('Book at most 30 days ahead');
    }
    const open = await this.prisma.trip.count({
      where: { customerId: user.id, status: { in: OPEN_TRIP_STATUSES } },
    });
    if (open >= 3)
      throw new BadRequestException('You already have 3 open requests. Cancel one first.');

    const discount = await this.auth.firstRideDiscount(user.id);
    // Never trust prices from the client: recompute the quote here.
    const quote = await this.fares.quote({
      vehicleType: dto.vehicleType,
      tripType: dto.tripType,
      pickup: { lat: dto.pickupLat, lng: dto.pickupLng },
      drop: { lat: dto.dropLat, lng: dto.dropLng },
      waitHours: dto.waitHours,
      discount,
    });

    const data: Prisma.TripUncheckedCreateInput = {
      code: tripCode(),
      type: dto.tripType,
      vehicleType: dto.vehicleType,
      pricingMode: quote.pricingMode,
      status: quote.pricingMode === 'BIDDING' ? 'BIDDING' : 'REQUESTED',
      customerId: user.id,
      fareId: quote.fareId,
      pickupAddress: dto.pickupAddress.trim(),
      pickupLat: dto.pickupLat,
      pickupLng: dto.pickupLng,
      dropAddress: dto.dropAddress.trim(),
      dropLat: dto.dropLat,
      dropLng: dto.dropLng,
      distanceKm: quote.distanceKm,
      fromArea: quote.fromArea,
      toArea: quote.toArea,
      scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : null,
      waitHours: dto.tripType === 'ROUND_TRIP' ? (dto.waitHours ?? 0) : null,
      note: dto.note?.trim() || null,
      source: dto.source?.trim() || null,
      estimatedFare: quote.fare,
      minBid: quote.pricingMode === 'BIDDING' ? quote.range.min : null,
      maxBid: quote.pricingMode === 'BIDDING' ? quote.range.max : null,
      discount,
      paymentMethod: 'CASH',
    };

    let trip;
    for (let attempt = 0; ; attempt++) {
      try {
        trip = await this.prisma.trip.create({ data, include: tripInclude });
        break;
      } catch (error) {
        // Retry on the (rare) trip code collision.
        if (attempt < 3 && (error as { code?: string }).code === 'P2002') {
          data.code = tripCode();
          continue;
        }
        throw error;
      }
    }

    const dto_ = toTrip(trip, { bids: [] });
    this.realtime.emitRequest(trip.vehicleType, 'request:new', { id: trip.id });
    void this.tracking.metaEvent('Lead', user, ctx, {
      value: quote.fare,
      contentName: `${trip.vehicleType}:${trip.pricingMode}`,
    });
    return dto_;
  }

  async listMine(userId: string): Promise<TripDto[]> {
    const trips = await this.prisma.trip.findMany({
      where: { customerId: userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: tripInclude,
    });
    return trips.map((t) => toTrip(t));
  }

  async getMine(userId: string, id: string): Promise<TripDto> {
    const trip = await this.prisma.trip.findUnique({
      where: { id },
      include: { ...tripInclude, bids: { include: bidInclude, orderBy: { amount: 'asc' } } },
    });
    if (!trip || trip.customerId !== userId) throw new NotFoundException('Trip not found');
    const visible = trip.bids.filter((b) => b.status === 'PENDING' || b.status === 'ACCEPTED');
    const counts = await this.completedCounts(visible.map((b) => b.bidderId));
    return toTrip(trip, { bids: visible.map((b) => toBid(b, counts.get(b.bidderId) ?? 0)) });
  }

  async cancel(userId: string, id: string, reason?: string): Promise<TripDto> {
    const trip = await this.prisma.trip.findUnique({ where: { id } });
    if (!trip || trip.customerId !== userId) throw new NotFoundException('Trip not found');
    if (!canCustomerCancel(trip.status))
      throw new BadRequestException('This trip can no longer be cancelled');

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.bid.updateMany({
        where: { tripId: id, status: 'PENDING' },
        data: { status: 'REJECTED' },
      });
      return tx.trip.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancelReason: reason || 'Cancelled by customer',
        },
        include: tripInclude,
      });
    });
    const dto = toTrip(updated);
    this.realtime.emitTripUpdate(id, 'trip:update', dto);
    this.realtime.emitRequest(updated.vehicleType, 'request:gone', { id });
    if (updated.driver) {
      void this.sms.send(
        updated.driver.phone,
        `RentBook: trip ${updated.code} was cancelled by the customer.`,
      );
    }
    return dto;
  }

  /** Customer picks a bid: the trip is assigned to that bidder at the bid amount. */
  async acceptBid(userId: string, tripId: string, bidId: string): Promise<TripDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findUnique({ where: { id: tripId } });
      if (!trip || trip.customerId !== userId) throw new NotFoundException('Trip not found');
      if (trip.status !== 'BIDDING') throw new BadRequestException('Bids are closed for this trip');
      const bid = await tx.bid.findUnique({ where: { id: bidId } });
      if (!bid || bid.tripId !== tripId || bid.status !== 'PENDING') {
        throw new BadRequestException('This bid is no longer available');
      }
      const wallet = await tx.wallet.findUnique({ where: { userId: bid.bidderId } });
      if (wallet?.isBlocked)
        throw new ForbiddenException('This driver cannot take trips right now. Pick another bid.');

      const claimed = await tx.trip.updateMany({
        where: { id: tripId, status: 'BIDDING' },
        data: {
          status: 'ACCEPTED',
          driverId: bid.bidderId,
          vehicleId: bid.vehicleId,
          finalFare: bid.amount,
          acceptedAt: new Date(),
        },
      });
      if (claimed.count !== 1) throw new BadRequestException('Bids are closed for this trip');
      await tx.bid.update({ where: { id: bidId }, data: { status: 'ACCEPTED' } });
      await tx.bid.updateMany({
        where: { tripId, id: { not: bidId }, status: 'PENDING' },
        data: { status: 'REJECTED' },
      });
      return tx.trip.findUniqueOrThrow({ where: { id: tripId }, include: tripInclude });
    });

    const dto = toTrip(updated);
    this.realtime.emitTripUpdate(tripId, 'trip:update', dto);
    this.realtime.emitRequest(updated.vehicleType, 'request:gone', { id: tripId });
    if (updated.driver) {
      void this.sms.send(
        updated.driver.phone,
        `RentBook: your bid ${formatTaka(updated.finalFare ?? 0, 'en')} for trip ${updated.code} was accepted. Customer: ${localBdPhone(updated.customer.phone)}`,
      );
    }
    return dto;
  }
}
