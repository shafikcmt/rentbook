import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ACTIVE_TRIP_STATUSES,
  calculateCommission,
  calculateWaitingCharge,
  canDriverMoveTo,
  formatTaka,
  localBdPhone,
  type PartnerProfileDto,
  type TripDto,
} from '@rentbook/types';
import { AuthService } from '../auth/auth.service';
import type { AuthUser } from '../common/auth.guard';
import { bidInclude, toBid, toTrip, toVehicle, tripInclude } from '../common/serializers';
import { FaresService } from '../fares/fares.service';
import type { RoleName } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { SmsService } from '../sms/sms.service';
import { TrackingService } from '../tracking/tracking.service';
import type { ClientContext } from '../tracking/tracking.service';
import { PushService } from '../push/push.service';
import { RatingsService } from '../ratings/ratings.service';
import { SettlementService } from '../wallet/settlement.service';
import { WalletService } from '../wallet/wallet.service';
import type { ApplyDto, StatusDto, VehicleInputDto } from './partner.dto';

const NEARBY_KM_FIXED = 30;
const NEARBY_KM_BIDDING = 150;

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
  ) {}

  async profile(userId: string): Promise<PartnerProfileDto> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        ownedVehicles: { orderBy: { createdAt: 'asc' } },
        drivenVehicles: true,
        wallet: true,
      },
    });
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
      wallet: user.wallet
        ? {
            balance: user.wallet.balance,
            negativeLimit: user.wallet.negativeLimit,
            isBlocked: user.wallet.isBlocked,
            due: Math.max(0, -user.wallet.balance),
          }
        : null,
      today: {
        trips: today._count._all,
        earnings:
          (today._sum.finalFare ?? 0) +
          (today._sum.waitingCharge ?? 0) -
          (today._sum.commission ?? 0),
      },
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

  /** The vehicle this partner works with right now (approved, driven by them or owned). */
  private async workingVehicle(userId: string) {
    const vehicles = await this.prisma.vehicle.findMany({
      where: { status: 'ACTIVE', OR: [{ driverId: userId }, { ownerId: userId }] },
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
    if (online) await this.wallet.assertCanTakeTrips(user.id);
    await this.prisma.vehicle.update({ where: { id: vehicle.id }, data: { isOnline: online } });
    if (lat !== undefined && lng !== undefined) await this.saveLocation(vehicle.id, lat, lng);
    return { online, vehicleId: vehicle.id };
  }

  private async saveLocation(vehicleId: string, lat: number, lng: number) {
    await this.prisma.$executeRaw`
      UPDATE "Vehicle"
      SET location = ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography,
          lat = ${lat}, lng = ${lng}, "locationAt" = NOW()
      WHERE id = ${vehicleId}`;
  }

  /**
   * The driver app/panel sends its position every few seconds while online.
   * Customers following an active trip see it move on the map (`trip:location`).
   */
  async updateLocation(user: AuthUser, lat: number, lng: number) {
    const vehicle = await this.workingVehicle(user.id);
    if (!vehicle) return { ok: false };
    await this.saveLocation(vehicle.id, lat, lng);
    const active = await this.prisma.trip.findMany({
      where: { driverId: user.id, status: { in: ACTIVE_TRIP_STATUSES } },
      select: { id: true },
    });
    const at = new Date().toISOString();
    for (const t of active) this.realtime.emitTripUpdate(t.id, 'trip:location', { lat, lng, at });
    return { ok: true };
  }

  /** Open requests for my vehicle type, nearest first when my location is known. */
  async openRequests(user: AuthUser): Promise<TripDto[]> {
    const vehicle = await this.assertApproved(user);
    const located = await this.prisma.$queryRaw<Array<{ has: boolean }>>`
      SELECT location IS NOT NULL AS has FROM "Vehicle" WHERE id = ${vehicle.id}`;

    let ids: string[] | null = null;
    if (located[0]?.has) {
      const rows = await this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT t.id
        FROM "Trip" t, "Vehicle" v
        WHERE v.id = ${vehicle.id}
          AND t."vehicleType" = ${vehicle.type}::"VehicleType"
          AND t.status IN ('REQUESTED', 'BIDDING')
          AND ST_DWithin(
            v.location,
            ST_SetSRID(ST_MakePoint(t."pickupLng", t."pickupLat"), 4326)::geography,
            CASE WHEN t."pricingMode" = 'BIDDING' THEN ${NEARBY_KM_BIDDING * 1000}::float8 ELSE ${NEARBY_KM_FIXED * 1000}::float8 END
          )
        ORDER BY ST_Distance(v.location, ST_SetSRID(ST_MakePoint(t."pickupLng", t."pickupLat"), 4326)::geography)
        LIMIT 50`;
      ids = rows.map((r) => r.id);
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
    return trips.map((t) =>
      toTrip(t, { hidePhones: true, myBid: t.bids[0] ? toBid(t.bids[0]) : null }),
    );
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
    await this.wallet.assertCanTakeTrips(user.id);
    const trip = await this.prisma.trip.findUnique({ where: { id: tripId } });
    if (!trip || trip.vehicleType !== vehicle.type) throw new NotFoundException('Trip not found');
    if (trip.pricingMode !== 'FIXED') throw new BadRequestException('This trip takes bids');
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
      );
    }
    return dto;
  }

  /** Place or update a bid. Always inside the trip's admin-capped range. */
  async bid(user: AuthUser, tripId: string, amount: number, message?: string) {
    const vehicle = await this.assertApproved(user);
    await this.wallet.assertCanTakeTrips(user.id);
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
    return toTrip(trip, { myRating: await this.ratings.mine(tripId, userId) });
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
      const isCash = trip.paymentMethod !== 'ONLINE';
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
      }
      return tx.trip.findUniqueOrThrow({ where: { id: tripId }, include: tripInclude });
    });

    const dto = toTrip(updated);
    this.realtime.emitTripUpdate(tripId, 'trip:update', dto);
    const total = (updated.finalFare ?? 0) + updated.waitingCharge;
    const pays = total - Math.min(updated.discount, total);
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
          : `. Please pay ${formatTaka(pays, 'en')} with bKash in the app. Thank you!`),
    );
    void this.push.toUsers(
      [updated.customerId],
      {
        title: isCash ? 'ট্রিপ শেষ হয়েছে' : 'ট্রিপ শেষ, bKash-এ পে করুন',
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
    void this.sms.send(
      updated.customer.phone,
      `RentBook ${updated.code}: the driver could not come. We are finding you another driver.`,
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
}
