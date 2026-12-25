import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  canBookOnInvoice,
  canCustomerCancel,
  etaMinutes,
  FIRST_WAVE_SECONDS,
  formatTaka,
  localBdPhone,
  matchingWaves,
  OPEN_TRIP_STATUSES,
  PREFERRED_DRIVER_SECONDS,
  type NearbyDto,
  type NearbyVehicleDto,
  type TripDto,
  type VehicleType,
} from '@rentbook/types';
import { ChatService } from '../chat/chat.service';
import { unpaidInvoiceTotal } from '../common/invoice';
import { FraudService } from '../safety/fraud.service';
import type { Prisma } from '../generated/prisma/client';
import { AuthService } from '../auth/auth.service';
import type { AuthUser } from '../common/auth.guard';
import { tripCode } from '../common/codes';
import { bidInclude, toBid, toTrip, tripInclude } from '../common/serializers';
import { FaresService } from '../fares/fares.service';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { SmsService } from '../sms/sms.service';
import { PushService } from '../push/push.service';
import { RatingsService } from '../ratings/ratings.service';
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
    private readonly push: PushService,
    private readonly ratings: RatingsService,
    private readonly chat: ChatService,
    private readonly fraud: FraudService,
    private readonly settings: SettingsService,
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
    if (await this.fraud.bookingPaused(user.id)) throw new BadRequestException('TOO_MANY_CANCELS');

    // Business monthly bill: only for members of an approved business under its limit.
    let businessId: string | null = null;
    if (dto.paymentMethod === 'INVOICE') {
      const me = await this.prisma.user.findUniqueOrThrow({
        where: { id: user.id },
        include: { business: true },
      });
      const b = me.business;
      if (!b || b.status !== 'ACTIVE') throw new BadRequestException('NO_BUSINESS_ACCOUNT');
      if (!canBookOnInvoice(await unpaidInvoiceTotal(this.prisma, b.id), b.creditLimit))
        throw new BadRequestException('BUSINESS_LIMIT_REACHED');
      businessId = b.id;
    }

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
      paymentMethod: dto.paymentMethod ?? 'CASH',
      businessId,
      // A vehicle that went offline or busy meanwhile is simply ignored: everyone nearby gets it.
      preferredDriverId: dto.preferredVehicleId
        ? await this.preferredDriver(dto.preferredVehicleId, dto.vehicleType, {
            lat: dto.pickupLat,
            lng: dto.pickupLng,
          })
        : null,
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
    void this.notifyNearbyDrivers(trip);
    void this.tracking.metaEvent('Lead', user, ctx, {
      value: quote.fare,
      contentName: `${trip.vehicleType}:${trip.pricingMode}`,
    });
    return dto_;
  }

  /** Online, approved vehicles of a type near a point, nearest first (PostGIS). */
  private async nearbyDrivers(vehicleType: string, lat: number, lng: number, radiusM: number) {
    return this.prisma.$queryRaw<
      Array<{ userId: string; vehicleId: string; distanceM: number; rating: number | null }>
    >`
      SELECT * FROM (
      SELECT DISTINCT ON (COALESCE(v."driverId", v."ownerId"))
        COALESCE(v."driverId", v."ownerId") AS "userId",
        v.id AS "vehicleId",
        ST_Distance(v.location, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography) AS "distanceM",
        CASE WHEN u."ratingCount" > 0 THEN u."ratingAvg" ELSE NULL END AS rating
      FROM "Vehicle" v
      JOIN "User" u ON u.id = COALESCE(v."driverId", v."ownerId")
      LEFT JOIN "Wallet" w ON w."userId" = u.id
      WHERE v."isOnline" = true
        AND v.status = 'ACTIVE'
        AND u.status = 'ACTIVE'
        AND COALESCE(w."isBlocked", false) = false
        AND v.type = ${vehicleType}::"VehicleType"
        AND v.location IS NOT NULL
        AND ST_DWithin(
          v.location,
          ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography,
          ${radiusM}::float8
        )
        AND NOT EXISTS (
          SELECT 1 FROM "Trip" t
          WHERE t."driverId" = u.id
            AND t.status IN ('ACCEPTED', 'DRIVER_ARRIVING', 'IN_PROGRESS', 'WAITING')
            AND t."scheduledAt" IS NULL
        )
      ORDER BY COALESCE(v."driverId", v."ownerId"), "distanceM"
      ) near
      ORDER BY "distanceM"
      LIMIT 200`;
  }

  /**
   * "4 cars nearby · arrives in ~6 min" on the booking form, plus the nearest few vehicles
   * the customer can tap to call. Positions are rounded to ~100 m and only first names shown.
   */
  async nearby(vehicleType: VehicleType, lat: number, lng: number): Promise<NearbyDto> {
    const rows = await this.nearbyDrivers(vehicleType, lat, lng, 15_000);
    if (!rows.length) return { count: 0, nearestKm: null, etaMinutes: null, vehicles: [] };
    const nearestKm = Math.min(...rows.map((r) => Number(r.distanceM))) / 1000;
    const nearest = [...rows]
      .sort((a, b) => Number(a.distanceM) - Number(b.distanceM))
      .slice(0, 10);
    const details = await this.prisma.vehicle.findMany({
      where: { id: { in: nearest.map((r) => r.vehicleId) } },
      select: {
        id: true,
        type: true,
        brand: true,
        model: true,
        color: true,
        lat: true,
        lng: true,
        driver: { select: { name: true, ratingAvg: true, ratingCount: true } },
        owner: { select: { name: true, ratingAvg: true, ratingCount: true } },
      },
    });
    const byId = new Map(details.map((v) => [v.id, v]));
    const round = (n: number) => Math.round(n * 1000) / 1000;
    const vehicles: NearbyVehicleDto[] = [];
    for (const r of nearest) {
      const v = byId.get(r.vehicleId);
      if (!v || v.lat == null || v.lng == null) continue;
      const person = v.driver ?? v.owner;
      const km = Number(r.distanceM) / 1000;
      vehicles.push({
        id: v.id,
        type: v.type,
        brand: v.brand,
        model: v.model,
        color: v.color,
        driverName: person.name?.trim().split(/\s+/)[0] ?? null,
        rating: person.ratingCount > 0 ? Math.round(person.ratingAvg * 10) / 10 : null,
        trips: person.ratingCount,
        lat: round(v.lat),
        lng: round(v.lng),
        distanceKm: Math.round(km * 10) / 10,
        etaMinutes: etaMinutes(km * 1.3),
      });
    }
    return {
      count: rows.length,
      nearestKm: Math.round(nearestKm * 10) / 10,
      etaMinutes: etaMinutes(nearestKm * 1.3),
      vehicles,
    };
  }

  /** Driver of a vehicle the customer tapped, if it is still free and near the pickup. */
  private async preferredDriver(
    vehicleId: string,
    vehicleType: string,
    pickup: { lat: number; lng: number },
  ): Promise<string | null> {
    const rows = await this.nearbyDrivers(vehicleType, pickup.lat, pickup.lng, 30_000);
    return rows.find((r) => r.vehicleId === vehicleId)?.userId ?? null;
  }

  /**
   * Smart matching. Fixed-fare trips go to the nearest few free drivers first
   * (best rated wins near-ties); if nobody accepts within ~45 s everyone nearby gets it.
   * Bidding trips go to everyone in range at once so customers get several bids.
   */
  private async notifyNearbyDrivers(trip: {
    id: string;
    vehicleType: string;
    pricingMode: string;
    pickupLat: number;
    pickupLng: number;
    pickupAddress: string;
    dropAddress: string;
    estimatedFare: number | null;
    preferredDriverId: string | null;
  }) {
    // The same distance as the driver's own request list.
    const radiusM =
      (await this.settings.getInt(
        trip.pricingMode === 'BIDDING' ? 'driver_bid_km' : 'driver_fixed_km',
      )) * 1000;
    let rows = (
      await this.nearbyDrivers(trip.vehicleType, trip.pickupLat, trip.pickupLng, radiusM)
    ).map((r) => ({ ...r, distanceM: Number(r.distanceM) }));
    const message = (km?: number) => ({
      title: trip.pricingMode === 'BIDDING' ? 'নতুন রিকোয়েস্ট: দর দিন' : 'নতুন রিকোয়েস্ট',
      body:
        (km !== undefined ? `${km.toFixed(1)} কিমি দূরে · ` : '') +
        `${trip.pickupAddress} → ${trip.dropAddress}` +
        (trip.pricingMode === 'FIXED' && trip.estimatedFare
          ? ` · ${formatTaka(trip.estimatedFare)}`
          : ''),
      data: { requestId: trip.id },
    });

    // The customer picked a vehicle: its driver hears first, with the pickup address.
    const preferred = trip.preferredDriverId;
    if (preferred) {
      const mine = rows.find((r) => r.userId === preferred);
      const base = message(mine ? mine.distanceM / 1000 : undefined);
      void this.push.toUsers([preferred], { ...base, title: 'গ্রাহক আপনার গাড়ি ডেকেছেন' }, 'driver');
      rows = rows.filter((r) => r.userId !== preferred);
      if (trip.pricingMode === 'FIXED') {
        // Everyone else gets it only if the picked driver does not accept in time.
        setTimeout(() => {
          void (async () => {
            const still = await this.prisma.trip.findUnique({
              where: { id: trip.id },
              select: { status: true },
            });
            if (still?.status !== 'REQUESTED') return;
            this.realtime.emitRequest(trip.vehicleType, 'request:new', { id: trip.id });
            await this.push.toUsers(
              rows.map((r) => r.userId),
              message(),
              'driver',
            );
          })().catch(() => undefined);
        }, PREFERRED_DRIVER_SECONDS * 1000).unref();
        return;
      }
    }
    if (trip.pricingMode === 'BIDDING') {
      await this.push.toUsers(
        rows.map((r) => r.userId),
        message(),
        'driver',
      );
      return;
    }
    const { first, rest } = matchingWaves(rows);
    for (const d of first) {
      void this.push.toUsers([d.userId], message(d.distanceM / 1000), 'driver');
    }
    if (!rest.length) return;
    setTimeout(() => {
      void (async () => {
        const still = await this.prisma.trip.findUnique({
          where: { id: trip.id },
          select: { status: true },
        });
        if (still?.status !== 'REQUESTED') return;
        await this.push.toUsers(
          rest.map((r) => r.userId),
          message(),
          'driver',
        );
      })().catch(() => undefined);
    }, FIRST_WAVE_SECONDS * 1000).unref();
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
    return toTrip(trip, {
      bids: visible.map((b) => toBid(b, counts.get(b.bidderId) ?? 0)),
      withLocation: true,
      myRating: trip.status === 'COMPLETED' ? await this.ratings.mine(id, userId) : null,
      unreadMessages: trip.driverId ? await this.chat.unread(userId, id) : 0,
      typicalFare:
        trip.pricingMode === 'BIDDING'
          ? await this.fares.typicalFare(trip.vehicleType, trip.fromArea, trip.toArea)
          : null,
    });
  }

  /** Customer rates the driver after the trip. */
  rateDriver(userId: string, tripId: string, stars: number, comment?: string) {
    return this.ratings.rate(tripId, userId, 'customer', stars, comment);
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
    void this.fraud.onCustomerCancel(userId);
    if (updated.driver) {
      void this.sms.send(
        updated.driver.phone,
        `RentBook: trip ${updated.code} was cancelled by the customer.`,
        'TRIP',
      );
      void this.push.toUsers(
        [updated.driver.id],
        {
          title: 'ট্রিপ বাতিল',
          body: `${updated.code}: কাস্টমার বাতিল করেছেন`,
          data: { tripId: id },
        },
        'driver',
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
      void this.push.toUsers(
        [updated.driver.id],
        {
          title: 'আপনার দর গ্রহণ হয়েছে',
          body: `${updated.code} · ${formatTaka(updated.finalFare ?? 0)}`,
          data: { tripId },
        },
        'driver',
      );
      void this.sms.send(
        updated.driver.phone,
        `RentBook: your bid ${formatTaka(updated.finalFare ?? 0, 'en')} for trip ${updated.code} was accepted. Customer: ${localBdPhone(updated.customer.phone)}`,
        'TRIP',
      );
    }
    return dto;
  }
}
