import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ACTIVE_TRIP_STATUSES,
  availableForPayout,
  canRequestPayout,
  formatTaka as fmt,
  MIN_PAYOUT,
  normalizeBdPhone,
  type EarningsReportDto,
  type PayoutDto,
  calculateCommission,
  calculateWaitingCharge,
  canDriverMoveTo,
  formatTaka,
  haversineKm,
  isInBangladesh,
  isHeldForPreferred,
  isWalletOverLimit,
  localBdPhone,
  type PartnerProfileDto,
  type RequestFeedInfoDto,
  type TripDto,
} from '@rentbook/types';
import { AuthService } from '../auth/auth.service';
import type { AuthUser } from '../common/auth.guard';
import { bidInclude, toBid, toTrip, toVehicle, tripInclude } from '../common/serializers';
import { FaresService } from '../fares/fares.service';
import type { RoleName } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { SmsService } from '../sms/sms.service';
import { TrackingService } from '../tracking/tracking.service';
import type { ClientContext } from '../tracking/tracking.service';
import { PushService } from '../push/push.service';
import { RatingsService } from '../ratings/ratings.service';
import { SettlementService } from '../wallet/settlement.service';
import { WalletService } from '../wallet/wallet.service';
import { ChatService } from '../chat/chat.service';
import { toTransaction } from '../common/serializers';
import { FraudService } from '../safety/fraud.service';
import type { ApplyDto, StatusDto, VehicleInputDto } from './partner.dto';

@Injectable()
export class PartnerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly wallet: WalletService,
    private readonly fares: FaresService,
    private readonly realtime: RealtimeGateway,
    private readonly sms: SmsService,
    private readonly tracking: TrackingService,
    private readonly push: PushService,
    private readonly ratings: RatingsService,
    private readonly settlement: SettlementService,
    private readonly chat: ChatService,
    private readonly fraud: FraudService,
    private readonly settings: SettingsService,
  ) {}

  async profile(userId: string): Promise<PartnerProfileDto> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        ownedVehicles: { orderBy: { createdAt: 'asc' } },
        drivenVehicles: true,
        wallet: true,
        fleetOwner: { select: { id: true, name: true, phone: true } },
      },
    });
    const working = await this.workingVehicle(userId);
    // Fleet drivers work on the owner's wallet: show its dues and block state.
    const payeeId = working?.ownerId ?? userId;
    const wallet =
      payeeId === userId
        ? user.wallet
        : await this.prisma.wallet.findUnique({ where: { userId: payeeId } });
    const vehicles = [
      ...user.ownedVehicles,
      ...user.drivenVehicles.filter((v) => v.ownerId !== userId),
    ];
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const today = await this.prisma.trip.aggregate({
      where: { driverId: userId, status: 'COMPLETED', completedAt: { gte: startOfDay } },
      _count: { _all: true },
      _sum: { finalFare: true, waitingCharge: true, commission: true },
    });
    return {
      me: await this.auth.me(userId),
      nidNumber: user.nidNumber,
      licenseNumber: user.licenseNumber,
      nidPhotoUrl: user.nidPhotoUrl,
      licensePhotoUrl: user.licensePhotoUrl,
      rejectReason: user.rejectReason,
      vehicles: vehicles.map(toVehicle),
      wallet: !wallet
        ? null
        : payeeId === userId
          ? {
              balance: wallet.balance,
              negativeLimit: wallet.negativeLimit,
              isBlocked: wallet.isBlocked,
              due: Math.max(0, -wallet.balance),
            }
          : // Fleet driver: only whether the owner's dues stop new trips, not the owner's money.
            {
              balance: 0,
              negativeLimit: wallet.negativeLimit,
              isBlocked:
                wallet.isBlocked || isWalletOverLimit(wallet.balance, wallet.negativeLimit),
              due: 0,
            },
      today: {
        trips: today._count._all,
        earnings:
          (today._sum.finalFare ?? 0) +
          (today._sum.waitingCharge ?? 0) -
          (today._sum.commission ?? 0),
      },
      online: !!working?.isOnline,
      fleetOwner: user.fleetOwner
        ? { name: user.fleetOwner.name, phone: user.fleetOwner.phone }
        : null,
    };
  }

  /** Sign up as owner/driver: papers + first vehicle. Waits for admin approval. */
  async apply(user: AuthUser, dto: ApplyDto, ctx: ClientContext) {
    const isPartner = user.roles.some((r) => r === 'OWNER' || r === 'DRIVER');
    if (isPartner && user.status === 'ACTIVE')
      throw new BadRequestException('You are already approved');
    const needsLicence = dto.role === 'DRIVER' || dto.drivesSelf;
    if (needsLicence && (!dto.licenseNumber || !dto.licensePhotoUrl)) {
      throw new BadRequestException('Driving licence number and photo are required');
    }
    const regNo = dto.vehicle.registrationNumber.trim().toUpperCase();
    const taken = await this.prisma.vehicle.findUnique({ where: { registrationNumber: regNo } });
    if (taken && taken.ownerId !== user.id)
      throw new BadRequestException('This vehicle is already registered');

    const roleNames: RoleName[] =
      dto.role === 'OWNER' ? (dto.drivesSelf ? ['OWNER', 'DRIVER'] : ['OWNER']) : ['DRIVER'];
    const roles = await this.prisma.role.findMany({ where: { name: { in: roleNames } } });

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          name: dto.name.trim(),
          nidNumber: dto.nidNumber,
          nidPhotoUrl: dto.nidPhotoUrl,
          licenseNumber: needsLicence ? dto.licenseNumber : null,
          licensePhotoUrl: needsLicence ? dto.licensePhotoUrl : null,
          status: 'PENDING_VERIFICATION',
          rejectReason: null,
        },
      });
      for (const role of roles) {
        await tx.userRole.upsert({
          where: { userId_roleId: { userId: user.id, roleId: role.id } },
          update: {},
          create: { userId: user.id, roleId: role.id },
        });
      }
      const vehicleData = this.vehicleData(dto.vehicle, regNo);
      if (taken) {
        await tx.vehicle.update({
          where: { id: taken.id },
          data: { ...vehicleData, status: 'PENDING_APPROVAL', rejectReason: null },
        });
      } else {
        await tx.vehicle.create({
          data: { ...vehicleData, ownerId: user.id, driverId: needsLicence ? user.id : null },
        });
      }
      await this.wallet.ensure(user.id, tx);
    });

    void this.tracking.metaEvent('CompleteRegistration', { ...user, name: dto.name }, ctx, {
      contentName: `partner:${dto.vehicle.type}`,
    });
    return this.profile(user.id);
  }

  private vehicleData(v: VehicleInputDto, regNo: string) {
    return {
      type: v.type,
      registrationNumber: regNo,
      brand: v.brand?.trim() || null,
      model: v.model?.trim() || null,
      color: v.color?.trim() || null,
      seats: v.seats ?? null,
      capacityKg: v.capacityKg ?? null,
      photoUrls: v.photoUrls,
      paperUrls: v.paperUrls,
    };
  }

  async addVehicle(userId: string, v: VehicleInputDto) {
    const regNo = v.registrationNumber.trim().toUpperCase();
    if (await this.prisma.vehicle.findUnique({ where: { registrationNumber: regNo } })) {
      throw new BadRequestException('This vehicle is already registered');
    }
    const drives = await this.prisma.userRole.count({
      where: { userId, role: { name: 'DRIVER' } },
    });
    await this.prisma.vehicle.create({
      data: { ...this.vehicleData(v, regNo), ownerId: userId, driverId: drives ? userId : null },
    });
    return this.profile(userId);
  }

  /** The vehicle this partner works with right now (approved, driven by them or owned and free). */
  async workingVehicle(userId: string) {
    // My own vehicles count unless the owner (me) gave them to a fleet driver.
    const vehicles = await this.prisma.vehicle.findMany({
      where: {
        status: 'ACTIVE',
        OR: [{ driverId: userId }, { ownerId: userId, driverId: null }],
      },
      orderBy: [{ isOnline: 'desc' }, { updatedAt: 'desc' }],
    });
    return vehicles.find((v) => v.driverId === userId) ?? vehicles[0] ?? null;
  }

  private async assertApproved(user: AuthUser) {
    if (user.status !== 'ACTIVE') throw new ForbiddenException('NOT_APPROVED');
    const vehicle = await this.workingVehicle(user.id);
    if (!vehicle) throw new ForbiddenException('NO_ACTIVE_VEHICLE');
    return vehicle;
  }

  async setOnline(user: AuthUser, online: boolean, lat?: number, lng?: number) {
    const vehicle = await this.assertApproved(user);
    if (online) await this.wallet.assertCanTakeTrips(vehicle.ownerId);
    await this.prisma.vehicle.update({ where: { id: vehicle.id }, data: { isOnline: online } });
    if (lat !== undefined && lng !== undefined) await this.saveLocation(vehicle.id, lat, lng);
    return { online, vehicleId: vehicle.id };
  }

  /**
   * A position in another country (VPN, network guess) is dropped: it would hide every booking.
   * An area the driver typed (`manual`) has no `locationAt`: it is good enough to match nearby
   * bookings, but customers, share links and fraud checks only use a real, timed position.
   */
  private async saveLocation(vehicleId: string, lat: number, lng: number, manual = false) {
    if (!isInBangladesh({ lat, lng })) return false;
    await this.prisma.$executeRaw`
      UPDATE "Vehicle"
      SET location = ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography,
          lat = ${lat}, lng = ${lng}, "locationAt" = CASE WHEN ${manual}::boolean THEN NULL ELSE NOW() END
      WHERE id = ${vehicleId}`;
    return true;
  }

  /**
   * The driver app/panel sends its position every few seconds while online.
   * Customers following an active trip see it move on the map (`trip:location`).
   */
  async updateLocation(user: AuthUser, lat: number, lng: number, manual = false) {
    const vehicle = await this.workingVehicle(user.id);
    if (!vehicle) return { ok: false };
    const active = await this.prisma.trip.findMany({
      where: { driverId: user.id, status: { in: ACTIVE_TRIP_STATUSES } },
      select: { id: true },
    });
    // During a trip the customer follows the car, so only the device's own position counts.
    if (manual && active.length) return { ok: false };
    if (!(await this.saveLocation(vehicle.id, lat, lng, manual))) return { ok: false };
    const at = new Date().toISOString();
    for (const t of active) this.realtime.emitTripUpdate(t.id, 'trip:location', { lat, lng, at });
    return { ok: true };
  }

  /**
   * Open requests for my vehicle type, nearest first when my location is known.
   * Admin → Settings decides how far a driver sees fixed-fare and bidding bookings.
   * Bidding trips outside the fixed-fare distance are marked `far`.
   */
  async openRequests(user: AuthUser): Promise<TripDto[]> {
    const vehicle = await this.assertApproved(user);
    const located = await this.prisma.$queryRaw<Array<{ has: boolean }>>`
      SELECT location IS NOT NULL AS has FROM "Vehicle" WHERE id = ${vehicle.id}`;

    const radius = await this.requestRadius();
    let ids: string[] | null = null;
    let away = new Map<string, number>();
    if (located[0]?.has) {
      const rows = await this.prisma.$queryRaw<Array<{ id: string; distanceM: number }>>`
        SELECT t.id,
          ST_Distance(v.location, ST_SetSRID(ST_MakePoint(t."pickupLng", t."pickupLat"), 4326)::geography) AS "distanceM"
        FROM "Trip" t, "Vehicle" v
        WHERE v.id = ${vehicle.id}
          AND t."vehicleType" = ${vehicle.type}::"VehicleType"
          AND t.status IN ('REQUESTED', 'BIDDING')
          AND ST_DWithin(
            v.location,
            ST_SetSRID(ST_MakePoint(t."pickupLng", t."pickupLat"), 4326)::geography,
            CASE WHEN t."pricingMode" = 'BIDDING' THEN ${radius.bidding * 1000}::float8 ELSE ${radius.fixed * 1000}::float8 END
          )
        ORDER BY ST_Distance(v.location, ST_SetSRID(ST_MakePoint(t."pickupLng", t."pickupLat"), 4326)::geography)
        LIMIT 50`;
      ids = rows.map((r) => r.id);
      away = new Map(rows.map((r) => [r.id, Math.round(Number(r.distanceM) / 100) / 10]));
    }

    const trips = await this.prisma.trip.findMany({
      where: {
        vehicleType: vehicle.type,
        status: { in: ['REQUESTED', 'BIDDING'] },
        customerId: { not: user.id },
        ...(ids ? { id: { in: ids } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { ...tripInclude, bids: { where: { bidderId: user.id }, include: bidInclude } },
    });
    const order = ids ? new Map(ids.map((id, i) => [id, i])) : null;
    if (order) trips.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    // Requests where the customer picked me come first; ones held for another driver stay hidden.
    const visible = trips
      .filter((t) => !isHeldForPreferred(t, user.id))
      .sort(
        (a, b) => Number(b.preferredDriverId === user.id) - Number(a.preferredDriverId === user.id),
      );
    return visible.map((t) =>
      toTrip(t, {
        hidePhones: true,
        myBid: t.bids[0] ? toBid(t.bids[0]) : null,
        awayKm: away.get(t.id) ?? null,
        requestedYou: t.preferredDriverId === user.id,
        far: (away.get(t.id) ?? 0) > radius.fixed,
      }),
    );
  }

  private async requestRadius() {
    const [fixed, bidding] = await Promise.all([
      this.settings.getInt('driver_fixed_km'),
      this.settings.getInt('driver_bid_km'),
    ]);
    return { fixed, bidding };
  }

  /** Tells the driver what the request list is based on, so an empty list explains itself. */
  async requestInfo(user: AuthUser): Promise<RequestFeedInfoDto> {
    const vehicle = await this.assertApproved(user);
    const open = {
      status: { in: ['REQUESTED' as const, 'BIDDING' as const] },
      customerId: { not: user.id },
    };
    const radius = await this.requestRadius();
    const [otherTypes, sameType] = await Promise.all([
      this.prisma.trip.count({ where: { ...open, vehicleType: { not: vehicle.type } } }),
      this.prisma.trip.findMany({
        where: { ...open, vehicleType: vehicle.type },
        select: { pickupLat: true, pickupLng: true, pricingMode: true },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
    ]);
    const { lat, lng, locationAt } = vehicle;
    const here = lat != null && lng != null ? { lat, lng } : null;
    return {
      vehicleType: vehicle.type,
      registrationNumber: vehicle.registrationNumber,
      location: here ? { ...here, at: locationAt?.toISOString() ?? null } : null,
      fixedKm: radius.fixed,
      biddingKm: radius.bidding,
      tooFar: here
        ? sameType.filter(
            (t) =>
              haversineKm(here, { lat: t.pickupLat, lng: t.pickupLng }) >
              (t.pricingMode === 'BIDDING' ? radius.bidding : radius.fixed),
          ).length
        : 0,
      otherTypes,
    };
  }

  /** Trips this driver sent a bid on, newest bid first. */
  async myBids(userId: string): Promise<TripDto[]> {
    const bids = await this.prisma.bid.findMany({
      where: { bidderId: userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { ...bidInclude, trip: { include: tripInclude } },
    });
    return bids.map((b) => {
      const mine = b.trip.driverId === userId;
      // Someone else's trip: no phones and not who won it.
      const trip = mine ? b.trip : { ...b.trip, driver: null, vehicle: null };
      return toTrip(trip, { hidePhones: !mine, myBid: toBid(b) });
    });
  }

  private async assertFree(userId: string) {
    const active = await this.prisma.trip.count({
      where: { driverId: userId, status: { in: ACTIVE_TRIP_STATUSES }, scheduledAt: null },
    });
    if (active) throw new BadRequestException('Finish your current trip first');
  }

  /** Accept a fixed-fare request. First driver wins. */
  async accept(user: AuthUser, tripId: string): Promise<TripDto> {
    const vehicle = await this.assertApproved(user);
    await this.wallet.assertCanTakeTrips(vehicle.ownerId);
    const trip = await this.prisma.trip.findUnique({ where: { id: tripId } });
    if (!trip || trip.vehicleType !== vehicle.type) throw new NotFoundException('Trip not found');
    if (trip.pricingMode !== 'FIXED') throw new BadRequestException('This trip takes bids');
    if (isHeldForPreferred(trip, user.id))
      throw new BadRequestException('Another driver already took this trip');
    if (!trip.scheduledAt) await this.assertFree(user.id);

    const claimed = await this.prisma.trip.updateMany({
      where: { id: tripId, status: 'REQUESTED' },
      data: {
        status: 'ACCEPTED',
        driverId: user.id,
        vehicleId: vehicle.id,
        finalFare: trip.estimatedFare,
        acceptedAt: new Date(),
      },
    });
    if (claimed.count !== 1) throw new BadRequestException('Another driver already took this trip');
    return this.afterAssigned(tripId);
  }

  private async afterAssigned(tripId: string): Promise<TripDto> {
    const trip = await this.prisma.trip.findUniqueOrThrow({
      where: { id: tripId },
      include: tripInclude,
    });
    const dto = toTrip(trip);
    this.realtime.emitTripUpdate(tripId, 'trip:update', dto);
    this.realtime.emitRequest(trip.vehicleType, 'request:gone', { id: tripId });
    if (trip.driver && trip.vehicle) {
      void this.push.toUsers(
        [trip.customerId],
        {
          title: `${trip.driver.name} আসছেন`,
          body: `${trip.vehicle.registrationNumber} · ${formatTaka(trip.finalFare ?? 0)}`,
          data: { tripId: trip.id },
        },
        'customer',
      );
      void this.sms.send(
        trip.customer.phone,
        `RentBook ${trip.code}: driver ${trip.driver.name} (${localBdPhone(trip.driver.phone)}), ${trip.vehicle.registrationNumber}. Fare ${formatTaka(trip.finalFare ?? 0, 'en')}.`,
        'TRIP',
      );
    }
    return dto;
  }

  /** Place or update a bid. Always inside the trip's admin-capped range. */
  async bid(user: AuthUser, tripId: string, amount: number, message?: string) {
    const vehicle = await this.assertApproved(user);
    await this.wallet.assertCanTakeTrips(vehicle.ownerId);
    const trip = await this.prisma.trip.findUnique({ where: { id: tripId } });
    if (!trip || trip.vehicleType !== vehicle.type) throw new NotFoundException('Trip not found');
    if (trip.status !== 'BIDDING') throw new BadRequestException('Bids are closed for this trip');
    if (trip.customerId === user.id)
      throw new BadRequestException('You cannot bid on your own trip');
    this.fares.assertBidAllowed(amount, { min: trip.minBid ?? 0, max: trip.maxBid ?? 0 });

    const bid = await this.prisma.bid.upsert({
      where: { tripId_bidderId: { tripId, bidderId: user.id } },
      update: {
        amount,
        message: message?.trim() || null,
        vehicleId: vehicle.id,
        status: 'PENDING',
      },
      create: {
        tripId,
        bidderId: user.id,
        vehicleId: vehicle.id,
        amount,
        message: message?.trim() || null,
      },
      include: bidInclude,
    });
    const counts = await this.prisma.trip.count({
      where: { driverId: user.id, status: 'COMPLETED' },
    });
    const dto = toBid(bid, counts);
    this.realtime.emitTripUpdate(tripId, 'trip:bid', dto);
    void this.push.toUsers(
      [trip.customerId],
      {
        title: 'নতুন দর এসেছে',
        body: `${bid.bidder.name}: ${formatTaka(amount)} · ${trip.code}`,
        data: { tripId },
      },
      'customer',
    );
    return dto;
  }

  async withdrawBid(userId: string, tripId: string) {
    await this.prisma.bid.updateMany({
      where: { tripId, bidderId: userId, status: 'PENDING' },
      data: { status: 'WITHDRAWN' },
    });
    this.realtime.emitTripUpdate(tripId, 'trip:bid', { withdrawn: true });
    return { ok: true };
  }

  async myTrips(userId: string): Promise<TripDto[]> {
    const trips = await this.prisma.trip.findMany({
      where: { driverId: userId },
      orderBy: [{ updatedAt: 'desc' }],
      take: 50,
      include: tripInclude,
    });
    return trips.map((t) => toTrip(t));
  }

  private async myTrip(userId: string, tripId: string) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: { fare: true },
    });
    if (!trip || trip.driverId !== userId) throw new NotFoundException('Trip not found');
    return trip;
  }

  async getTrip(userId: string, tripId: string): Promise<TripDto> {
    await this.myTrip(userId, tripId);
    const trip = await this.prisma.trip.findUniqueOrThrow({
      where: { id: tripId },
      include: tripInclude,
    });
    return toTrip(trip, {
      myRating: await this.ratings.mine(tripId, userId),
      unreadMessages: await this.chat.unread(userId, tripId),
    });
  }

  /** Driver rates the customer after the trip. */
  async rateCustomer(userId: string, tripId: string, stars: number, comment?: string) {
    return this.ratings.rate(tripId, userId, 'driver', stars, comment);
  }

  /** Driver moves the trip forward: arriving → started → (waiting) → completed. */
  async updateStatus(userId: string, tripId: string, dto: StatusDto): Promise<TripDto> {
    const trip = await this.myTrip(userId, tripId);
    if (!canDriverMoveTo(trip.status, dto.status, trip.type)) {
      throw new BadRequestException('This step is not allowed now');
    }

    if (dto.status === 'COMPLETED')
      return this.complete(trip.id, dto.waitedMinutes ?? trip.waitedMinutes);

    const now = new Date();
    const updated = await this.prisma.trip.update({
      where: { id: tripId },
      data: {
        status: dto.status,
        ...(dto.status === 'IN_PROGRESS' && !trip.startedAt ? { startedAt: now } : {}),
        ...(dto.status === 'DRIVER_ARRIVING' ? { arrivedAt: now } : {}),
      },
      include: tripInclude,
    });
    const out = toTrip(updated);
    this.realtime.emitTripUpdate(tripId, 'trip:update', out);
    if (dto.status === 'IN_PROGRESS' && !trip.startedAt) void this.fraud.onStart(updated);
    const note: Partial<Record<string, string>> = {
      DRIVER_ARRIVING: 'ড্রাইভার পিকআপে পৌঁছেছেন',
      IN_PROGRESS: 'ট্রিপ শুরু হয়েছে',
    };
    const title = note[dto.status];
    if (title) {
      void this.push.toUsers(
        [updated.customerId],
        { title, body: `${updated.code} · ${updated.dropAddress}`, data: { tripId } },
        'customer',
      );
    }
    return out;
  }

  /**
   * Complete the trip.
   * Cash: settled now (driver keeps the cash, commission debited from the wallet).
   * Online: stays UNPAID until the customer pays with bKash; then the wallet is credited.
   */
  private async complete(tripId: string, waitedMinutes: number): Promise<TripDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findUniqueOrThrow({
        where: { id: tripId },
        include: { fare: true },
      });
      const fare = trip.fare;
      const waitingCharge =
        trip.type === 'ROUND_TRIP' && fare
          ? calculateWaitingCharge({
              waitedMinutes,
              perHour: fare.waitingPerHour,
              freeMinutes: fare.freeWaitMinutes,
            })
          : 0;
      const commissionPct = fare ? Number(fare.commissionPct) : 0;
      const isCash = trip.paymentMethod === 'CASH' || trip.paymentMethod === 'WALLET';
      const isInvoice = trip.paymentMethod === 'INVOICE';
      const total = (trip.finalFare ?? trip.estimatedFare ?? 0) + waitingCharge;
      const commission = calculateCommission(total, commissionPct);

      const done = await tx.trip.updateMany({
        where: { id: tripId, status: { in: ['IN_PROGRESS', 'WAITING'] } },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          waitedMinutes,
          waitingCharge,
          commission,
          paymentStatus: isCash ? 'PAID' : 'UNPAID',
        },
      });
      if (done.count !== 1) throw new BadRequestException('Trip already completed');
      if (isCash) {
        await this.settlement.settle(tx, { ...trip, waitingCharge }, commissionPct, 'CASH');
      } else if (isInvoice) {
        // The company pays RentBook monthly; the driver is paid into the wallet right away.
        await this.settlement.settle(
          tx,
          { ...trip, waitingCharge },
          commissionPct,
          'ONLINE',
          undefined,
          'invoice',
        );
      }
      return tx.trip.findUniqueOrThrow({ where: { id: tripId }, include: tripInclude });
    });

    void this.fraud.onComplete(updated);
    const dto = toTrip(updated);
    this.realtime.emitTripUpdate(tripId, 'trip:update', dto);
    const total = (updated.finalFare ?? 0) + updated.waitingCharge;
    const pays = total - Math.min(updated.discount, total);
    if (updated.paymentMethod === 'INVOICE') {
      void this.sms.send(
        updated.customer.phone,
        `RentBook receipt ${updated.code}: ${formatTaka(pays, 'en')} added to ${updated.business?.name ?? 'your business'} monthly bill. Thank you!`,
        'TRIP',
      );
      void this.push.toUsers(
        [updated.customerId],
        {
          title: 'ট্রিপ শেষ হয়েছে',
          body: `${updated.code} · ${formatTaka(pays)} মাসিক বিলে যোগ হয়েছে`,
          data: { tripId },
        },
        'customer',
      );
      return dto;
    }
    const isCash = updated.paymentMethod !== 'ONLINE';
    void this.sms.send(
      updated.customer.phone,
      `RentBook receipt ${updated.code}: fare ${formatTaka(updated.finalFare ?? 0, 'en')}` +
        (updated.waitingCharge ? ` + waiting ${formatTaka(updated.waitingCharge, 'en')}` : '') +
        (updated.discount
          ? ` - discount ${formatTaka(Math.min(updated.discount, total), 'en')}`
          : '') +
        (isCash
          ? `. Paid cash ${formatTaka(pays, 'en')}. Thank you!`
          : `. Please pay ${formatTaka(pays, 'en')} online (bKash, Nagad or card) in the app. Thank you!`),
      'TRIP',
    );
    void this.push.toUsers(
      [updated.customerId],
      {
        title: isCash ? 'ট্রিপ শেষ হয়েছে' : 'ট্রিপ শেষ, অনলাইনে পে করুন',
        body: `${updated.code} · ${formatTaka(pays)}`,
        data: { tripId },
      },
      'customer',
    );
    if (isCash) {
      void this.tracking.metaEvent(
        'Purchase',
        { id: updated.customer.id, phone: updated.customer.phone, name: updated.customer.name },
        { eventId: `purchase-${updated.id}` },
        { value: pays, contentName: updated.vehicleType },
      );
    }
    return dto;
  }

  /**
   * Online trip, but the customer paid cash in hand instead: the driver confirms,
   * and the trip is settled like a cash trip.
   */
  async cashReceived(userId: string, tripId: string): Promise<TripDto> {
    await this.myTrip(userId, tripId);
    const updated = await this.prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findUniqueOrThrow({
        where: { id: tripId },
        include: { fare: true },
      });
      const switched = await tx.trip.updateMany({
        where: {
          id: tripId,
          status: 'COMPLETED',
          paymentMethod: 'ONLINE',
          paymentStatus: 'UNPAID',
        },
        data: { paymentMethod: 'CASH', paymentStatus: 'PAID' },
      });
      if (switched.count !== 1) throw new BadRequestException('This trip is already paid');
      await this.settlement.settle(
        tx,
        trip,
        trip.fare ? Number(trip.fare.commissionPct) : 0,
        'CASH',
      );
      return tx.trip.findUniqueOrThrow({ where: { id: tripId }, include: tripInclude });
    });
    const dto = toTrip(updated);
    this.realtime.emitTripUpdate(tripId, 'trip:update', dto);
    const total = (updated.finalFare ?? 0) + updated.waitingCharge;
    void this.tracking.metaEvent(
      'Purchase',
      { id: updated.customer.id, phone: updated.customer.phone, name: updated.customer.name },
      { eventId: `purchase-${updated.id}` },
      { value: total - Math.min(updated.discount, total), contentName: updated.vehicleType },
    );
    return dto;
  }

  /** Driver can't make it: put the trip back for others (only before starting). */
  async release(userId: string, tripId: string): Promise<{ ok: true }> {
    const trip = await this.myTrip(userId, tripId);
    if (trip.status !== 'ACCEPTED' && trip.status !== 'DRIVER_ARRIVING') {
      throw new BadRequestException('You can only release a trip before it starts');
    }
    const backTo = trip.pricingMode === 'BIDDING' ? 'BIDDING' : 'REQUESTED';
    const updated = await this.prisma.$transaction(async (tx) => {
      if (trip.pricingMode === 'BIDDING') {
        await tx.bid.updateMany({
          where: { tripId, bidderId: userId },
          data: { status: 'WITHDRAWN' },
        });
      }
      return tx.trip.update({
        where: { id: tripId },
        data: {
          status: backTo,
          driverId: null,
          vehicleId: null,
          acceptedAt: null,
          arrivedAt: null,
          finalFare: trip.pricingMode === 'BIDDING' ? null : trip.finalFare,
        },
        include: tripInclude,
      });
    });
    this.realtime.emitTripUpdate(tripId, 'trip:update', toTrip(updated));
    this.realtime.emitRequest(updated.vehicleType, 'request:new', { id: tripId });
    void this.fraud.onRelease(userId);
    void this.sms.send(
      updated.customer.phone,
      `RentBook ${updated.code}: the driver could not come. We are finding you another driver.`,
      'TRIP',
    );
    void this.push.toUsers(
      [updated.customerId],
      {
        title: 'ড্রাইভার আসতে পারছেন না',
        body: `${updated.code}: আমরা আরেকজন ড্রাইভার খুঁজছি`,
        data: { tripId },
      },
      'customer',
    );
    return { ok: true };
  }

  // ---------------------------------------------------------------- payouts

  private async pendingPayouts(walletId: string) {
    const agg = await this.prisma.transaction.aggregate({
      where: { walletId, type: 'WITHDRAWAL', status: 'PENDING' },
      _sum: { amount: true },
    });
    return Math.abs(agg._sum.amount ?? 0);
  }

  async payouts(userId: string): Promise<PayoutDto[]> {
    const wallet = await this.wallet.ensure(userId);
    const rows = await this.prisma.transaction.findMany({
      where: { walletId: wallet.id, type: 'WITHDRAWAL' },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    return rows.map((t) => ({
      id: t.id,
      amount: Math.abs(t.amount),
      method: t.method,
      account: t.account,
      status: t.status,
      reference: t.reference,
      note: t.note,
      createdAt: t.createdAt.toISOString(),
    }));
  }

  /**
   * Driver asks to withdraw earnings (online and business trips) to bKash/Nagad.
   * The money stays in the wallet until an admin sends it and marks it paid.
   */
  async requestPayout(userId: string, amount: number, method: 'bkash' | 'nagad', account: string) {
    const phone = normalizeBdPhone(account);
    if (!phone) throw new BadRequestException('Enter a valid mobile number');
    const wallet = await this.wallet.ensure(userId);
    const pending = await this.pendingPayouts(wallet.id);
    if (!canRequestPayout(amount, wallet.balance, pending)) {
      throw new BadRequestException(
        amount < MIN_PAYOUT
          ? `Minimum payout is ${fmt(MIN_PAYOUT, 'en')}`
          : `You can withdraw up to ${fmt(availableForPayout(wallet.balance, pending), 'en')}`,
      );
    }
    const tx = await this.prisma.transaction.create({
      data: {
        walletId: wallet.id,
        type: 'WITHDRAWAL',
        status: 'PENDING',
        amount: -amount,
        method,
        account: localBdPhone(phone),
        note: 'Payout request',
      },
      include: { trip: { select: { code: true } } },
    });
    return toTransaction(tx);
  }

  async cancelPayout(userId: string, id: string) {
    const wallet = await this.wallet.ensure(userId);
    const res = await this.prisma.transaction.updateMany({
      where: { id, walletId: wallet.id, type: 'WITHDRAWAL', status: 'PENDING' },
      data: { status: 'FAILED', note: 'Cancelled by driver' },
    });
    if (!res.count) throw new BadRequestException('This payout can no longer be cancelled');
    return { ok: true };
  }

  // ---------------------------------------------------------------- reports

  /** Earnings report for today, the last 7 days or the last 30 days (Bangladesh time). */
  async report(
    userId: string,
    period: 'today' | 'week' | 'month' = 'week',
  ): Promise<EarningsReportDto> {
    const DAY = 86_400_000;
    const BD = 6 * 3_600_000;
    const bdToday = Math.floor((Date.now() + BD) / DAY) * DAY - BD; // start of today in Dhaka
    const days = period === 'today' ? 1 : period === 'week' ? 7 : 30;
    const from = new Date(bdToday - (days - 1) * DAY);
    const to = new Date();
    const trips = await this.prisma.trip.findMany({
      where: { driverId: userId, status: 'COMPLETED', completedAt: { gte: from, lte: to } },
      orderBy: { completedAt: 'desc' },
      select: {
        code: true,
        completedAt: true,
        pickupAddress: true,
        dropAddress: true,
        finalFare: true,
        estimatedFare: true,
        waitingCharge: true,
        discount: true,
        commission: true,
        paymentMethod: true,
      },
    });
    const byDay = new Map<string, { trips: number; net: number }>();
    for (let i = 0; i < days; i++) {
      const d = new Date(from.getTime() + i * DAY + BD).toISOString().slice(0, 10);
      byDay.set(d, { trips: 0, net: 0 });
    }
    let gross = 0;
    let commission = 0;
    let cashTrips = 0;
    const rows = trips.map((t) => {
      const fare = (t.finalFare ?? t.estimatedFare ?? 0) + t.waitingCharge;
      gross += fare;
      commission += t.commission;
      if (t.paymentMethod === 'CASH') cashTrips++;
      const day = new Date(t.completedAt!.getTime() + BD).toISOString().slice(0, 10);
      const bucket = byDay.get(day);
      if (bucket) {
        bucket.trips++;
        bucket.net += fare - t.commission;
      }
      return {
        code: t.code,
        completedAt: t.completedAt!.toISOString(),
        route: `${t.pickupAddress} → ${t.dropAddress}`,
        fare,
        commission: t.commission,
        net: fare - t.commission,
        paymentMethod: t.paymentMethod,
      };
    });
    return {
      period,
      from: from.toISOString(),
      to: to.toISOString(),
      trips: trips.length,
      gross,
      commission,
      net: gross - commission,
      cashTrips,
      onlineTrips: trips.length - cashTrips,
      days: [...byDay.entries()].map(([date, v]) => ({ date, ...v })),
      rows,
    };
  }
}
