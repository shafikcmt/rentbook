import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ACTIVE_TRIP_STATUSES,
  OPEN_TRIP_STATUSES,
  formatTaka,
  localBdPhone,
  normalizeBdPhone,
  type AdminPartnerDto,
  type AdminStatsDto,
  type AdminWalletDto,
  type LeadDto,
  type Paged,
  type PayoutDto,
  type TripDto,
} from '@rentbook/types';
import type { AdminAddDriverDto, AdminEditPartnerDto, AdminEditVehicleDto } from './admin.dto';
import type {
  Prisma,
  RoleName,
  TripStatus,
  UserStatus,
  VehicleStatus,
} from '../generated/prisma/client';
import { toAdminPartner, toPerson, toTrip, toVehicle, tripInclude } from '../common/serializers';
import { AuthService } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { SmsService } from '../sms/sms.service';
import { WalletService } from '../wallet/wallet.service';

const partnerInclude = {
  roles: { include: { role: true } },
  ownedVehicles: { orderBy: { createdAt: 'asc' } },
  wallet: true,
  fleetOwner: { select: { name: true, phone: true } },
} satisfies Prisma.UserInclude;

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
    private readonly realtime: RealtimeGateway,
    private readonly sms: SmsService,
    private readonly auth: AuthService,
  ) {}

  async stats(): Promise<AdminStatsDto> {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const [
      activeTrips,
      openRequests,
      todayTrips,
      today,
      onlineDrivers,
      pendingPartners,
      pendingVehicles,
      dues,
      blockedWallets,
      newLeads,
      openTickets,
    ] = await Promise.all([
      this.prisma.trip.count({ where: { status: { in: ACTIVE_TRIP_STATUSES } } }),
      this.prisma.trip.count({ where: { status: { in: OPEN_TRIP_STATUSES } } }),
      this.prisma.trip.count({ where: { createdAt: { gte: startOfDay } } }),
      this.prisma.trip.aggregate({
        where: { status: 'COMPLETED', completedAt: { gte: startOfDay } },
        _count: { _all: true },
        _sum: { commission: true },
      }),
      this.prisma.vehicle.count({ where: { isOnline: true, status: 'ACTIVE' } }),
      this.prisma.user.count({
        where: {
          status: 'PENDING_VERIFICATION',
          roles: { some: { role: { name: { in: ['OWNER', 'DRIVER'] } } } },
        },
      }),
      this.prisma.vehicle.count({ where: { status: 'PENDING_APPROVAL' } }),
      this.prisma.wallet.aggregate({ where: { balance: { lt: 0 } }, _sum: { balance: true } }),
      this.prisma.wallet.count({ where: { isBlocked: true } }),
      this.prisma.lead.count({ where: { contacted: false } }),
      this.prisma.supportTicket.count({ where: { status: 'OPEN' } }),
    ]);
    const [openSos, openFlags, pendingPayouts, pendingBusinesses] = await Promise.all([
      this.prisma.sosAlert.count({ where: { status: 'OPEN' } }),
      this.prisma.fraudFlag.count({ where: { resolved: false } }),
      this.prisma.transaction.count({ where: { type: 'WITHDRAWAL', status: 'PENDING' } }),
      this.prisma.business.count({ where: { status: 'PENDING' } }),
    ]);
    return {
      activeTrips,
      openRequests,
      todayTrips,
      todayCompleted: today._count._all,
      todayCommission: today._sum.commission ?? 0,
      onlineDrivers,
      pendingPartners,
      pendingVehicles,
      totalDues: -(dues._sum.balance ?? 0),
      blockedWallets,
      newLeads,
      openTickets,
      openSos,
      openFlags,
      pendingPayouts,
      pendingBusinesses,
    };
  }

  // ---------------------------------------------------------------- payouts

  async payouts(status?: string): Promise<PayoutDto[]> {
    const rows = await this.prisma.transaction.findMany({
      where: {
        type: 'WITHDRAWAL',
        ...(status === 'PENDING' || status === 'SUCCESS' || status === 'FAILED' ? { status } : {}),
      },
      orderBy: { createdAt: status === 'PENDING' ? 'asc' : 'desc' },
      take: 200,
      include: {
        wallet: {
          include: {
            user: {
              select: { id: true, name: true, phone: true, ratingAvg: true, ratingCount: true },
            },
          },
        },
      },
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
      user: { ...toPerson(t.wallet.user), balance: t.wallet.balance },
    }));
  }

  /** Admin sent the money (bKash/Nagad): take it out of the wallet and record the trx id. */
  async payoutPaid(id: string, reference: string) {
    const pending = await this.prisma.transaction.findUnique({
      where: { id },
      include: { wallet: true },
    });
    if (!pending || pending.type !== 'WITHDRAWAL' || pending.status !== 'PENDING')
      throw new BadRequestException('This payout is not waiting');
    if (pending.wallet.balance < Math.abs(pending.amount))
      throw new BadRequestException('Wallet balance is now lower than this payout');
    await this.prisma.$transaction(async (tx) => {
      await this.wallet.apply(tx, pending.wallet.userId, {
        type: 'WITHDRAWAL',
        amount: pending.amount,
        reference: reference.trim(),
        pendingId: pending.id,
      });
    });
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: pending.wallet.userId } });
    void this.sms.send(
      user.phone,
      `RentBook: payout ${formatTaka(Math.abs(pending.amount), 'en')} sent to ${pending.method} ${pending.account}. Trx: ${reference.trim()}`,
      'PARTNER',
    );
    return { ok: true };
  }

  async payoutReject(id: string, reason: string) {
    const res = await this.prisma.transaction.updateMany({
      where: { id, type: 'WITHDRAWAL', status: 'PENDING' },
      data: { status: 'FAILED', note: reason.trim() },
    });
    if (!res.count) throw new BadRequestException('This payout is not waiting');
    return { ok: true };
  }

  /** Owners/drivers. status=PENDING shows people waiting for approval (or with a vehicle waiting). */
  async partners(filter: { status?: string; q?: string }) {
    const where: Prisma.UserWhereInput = {
      roles: { some: { role: { name: { in: ['OWNER', 'DRIVER'] } } } },
    };
    if (filter.status === 'PENDING') {
      where.OR = [
        { status: 'PENDING_VERIFICATION' },
        { ownedVehicles: { some: { status: 'PENDING_APPROVAL' } } },
      ];
    } else if (filter.status === 'ACTIVE' || filter.status === 'BLOCKED') {
      where.status = filter.status as UserStatus;
    }
    if (filter.q?.trim()) where.AND = [this.searchUser(filter.q)];
    const users = await this.prisma.user.findMany({
      where,
      include: partnerInclude,
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
    return users.map(toAdminPartner);
  }

  private searchUser(q: string): Prisma.UserWhereInput {
    const phone = normalizeBdPhone(q);
    return phone
      ? { phone }
      : {
          OR: [
            { name: { contains: q.trim(), mode: 'insensitive' } },
            { phone: { contains: q.trim() } },
          ],
        };
  }

  /**
   * Add a driver/owner from the admin panel (field sign-ups). The admin has seen the papers,
   * so the account (and the vehicle, if given) is approved now. On first login they get one OTP and set a password.
   */
  async addDriver(dto: AdminAddDriverDto) {
    const phone = normalizeBdPhone(dto.phone);
    if (!phone) throw new BadRequestException('Enter a valid Bangladeshi mobile number');
    const regNo = dto.vehicle?.registrationNumber.trim().toUpperCase();
    if (regNo && (await this.prisma.vehicle.findUnique({ where: { registrationNumber: regNo } })))
      throw new BadRequestException('This vehicle is already registered');

    const { user } = await this.auth.findOrCreateByPhone(phone, dto.name);
    const current = user.roles.map((r) => r.role.name);
    if (current.includes('SUPER_ADMIN') || current.includes('ADMIN'))
      throw new BadRequestException('This number belongs to an admin');
    if (user.fleetOwnerId) throw new BadRequestException('This driver works with a fleet owner');

    const roleNames: RoleName[] = dto.drivesSelf ? ['OWNER', 'DRIVER'] : ['OWNER'];
    const roles = await this.prisma.role.findMany({ where: { name: { in: roleNames } } });
    const v = dto.vehicle;
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          name: dto.name.trim(),
          status: 'ACTIVE',
          rejectReason: null,
          ...(dto.nidNumber ? { nidNumber: dto.nidNumber } : {}),
          ...(dto.licenseNumber?.trim() ? { licenseNumber: dto.licenseNumber.trim() } : {}),
        },
      });
      for (const role of roles) {
        await tx.userRole.upsert({
          where: { userId_roleId: { userId: user.id, roleId: role.id } },
          update: {},
          create: { userId: user.id, roleId: role.id },
        });
      }
      // Vehicle is optional: owners can add their own vehicles (and papers) from the partner site.
      if (v && regNo) {
        await tx.vehicle.create({
          data: {
            type: v.type,
            status: 'ACTIVE',
            registrationNumber: regNo,
            brand: v.brand?.trim() || null,
            model: v.model?.trim() || null,
            color: v.color?.trim() || null,
            seats: v.seats ?? null,
            capacityKg: v.capacityKg ?? null,
            photoUrls: v.photoUrls,
            paperUrls: v.paperUrls,
            ownerId: user.id,
            driverId: dto.drivesSelf ? user.id : null,
          },
        });
      }
      await this.wallet.ensure(user.id, tx);
    });
    void this.sms.send(
      phone,
      'RentBook: your driver account is ready. Install the RentBook Driver app, log in with this number and go online.',
      'PARTNER',
    );
    return this.partner(user.id);
  }

  /** Fix a partner's name, number or papers' numbers. */
  async updatePartner(userId: string, dto: AdminEditPartnerDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    let phone: string | undefined;
    if (dto.phone !== undefined) {
      const normalized = normalizeBdPhone(dto.phone);
      if (!normalized) throw new BadRequestException('Enter a valid Bangladeshi mobile number');
      if (normalized !== user.phone) {
        if (await this.prisma.user.findUnique({ where: { phone: normalized } }))
          throw new BadRequestException('Another account already uses this number');
        phone = normalized;
      }
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(phone ? { phone } : {}),
        ...(dto.nidNumber !== undefined ? { nidNumber: dto.nidNumber.trim() || null } : {}),
        ...(dto.licenseNumber !== undefined
          ? { licenseNumber: dto.licenseNumber.trim() || null }
          : {}),
      },
    });
    return this.partner(userId);
  }

  /**
   * Remove a partner. Someone with no trips or money records is deleted for good; anyone with
   * history is deactivated instead (blocked, vehicles off), so receipts and accounts stay right.
   */
  async removePartner(
    userId: string,
  ): Promise<{ result: 'deleted' | 'deactivated'; partner?: AdminPartnerDto }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { roles: { include: { role: true } } },
    });
    if (!user) throw new NotFoundException('User not found');
    if (user.roles.some((r) => r.role.name === 'SUPER_ADMIN' || r.role.name === 'ADMIN'))
      throw new BadRequestException('Admins cannot be removed here');
    const active = await this.prisma.trip.count({
      where: {
        OR: [{ driverId: userId }, { customerId: userId }],
        status: { in: [...ACTIVE_TRIP_STATUSES, ...OPEN_TRIP_STATUSES] },
      },
    });
    if (active) throw new BadRequestException('Wait until their current trip is finished');

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.user.updateMany({ where: { fleetOwnerId: userId }, data: { fleetOwnerId: null } });
        await tx.user.updateMany({ where: { referredById: userId }, data: { referredById: null } });
        await tx.vehicle.updateMany({ where: { driverId: userId }, data: { driverId: null } });
        await tx.vehicle.deleteMany({ where: { ownerId: userId } });
        await tx.user.delete({ where: { id: userId } });
      });
      return { result: 'deleted' };
    } catch (e) {
      // P2003: still referenced by trips, bids, payments, ratings… → keep the history.
      if ((e as { code?: string }).code !== 'P2003') throw e;
    }
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { status: 'BLOCKED', fleetOwnerId: null },
      }),
      this.prisma.user.updateMany({
        where: { fleetOwnerId: userId },
        data: { fleetOwnerId: null },
      }),
      this.prisma.vehicle.updateMany({
        where: { ownerId: userId },
        data: { status: 'INACTIVE', isOnline: false, driverId: null },
      }),
      this.prisma.vehicle.updateMany({
        where: { driverId: userId },
        data: { driverId: null, isOnline: false },
      }),
    ]);
    return { result: 'deactivated', partner: await this.partner(userId) };
  }

  /** Fix a vehicle's details. */
  async updateVehicle(vehicleId: string, dto: AdminEditVehicleDto) {
    const vehicle = await this.prisma.vehicle.findUnique({ where: { id: vehicleId } });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    let registrationNumber: string | undefined;
    if (dto.registrationNumber !== undefined) {
      registrationNumber = dto.registrationNumber.trim().toUpperCase();
      if (registrationNumber !== vehicle.registrationNumber) {
        const taken = await this.prisma.vehicle.findUnique({ where: { registrationNumber } });
        if (taken) throw new BadRequestException('This vehicle is already registered');
      }
    }
    const opt = (x: string | undefined) => (x === undefined ? undefined : x.trim() || null);
    await this.prisma.vehicle.update({
      where: { id: vehicleId },
      data: {
        ...(dto.type ? { type: dto.type } : {}),
        ...(registrationNumber ? { registrationNumber } : {}),
        brand: opt(dto.brand),
        model: opt(dto.model),
        color: opt(dto.color),
        ...(dto.seats !== undefined ? { seats: dto.seats } : {}),
        ...(dto.capacityKg !== undefined ? { capacityKg: dto.capacityKg } : {}),
      },
    });
    return this.partner(vehicle.ownerId);
  }

  /** Delete a vehicle with no trips or bids; one with history is set inactive instead. */
  async removeVehicle(vehicleId: string) {
    const vehicle = await this.prisma.vehicle.findUnique({ where: { id: vehicleId } });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    const [trips, bids] = await Promise.all([
      this.prisma.trip.count({ where: { vehicleId } }),
      this.prisma.bid.count({ where: { vehicleId } }),
    ]);
    if (trips || bids) {
      const active = await this.prisma.trip.count({
        where: { vehicleId, status: { in: ACTIVE_TRIP_STATUSES } },
      });
      if (active) throw new BadRequestException('Wait until the current trip is finished');
      await this.prisma.vehicle.update({
        where: { id: vehicleId },
        data: { status: 'INACTIVE', isOnline: false },
      });
    } else {
      await this.prisma.vehicle.delete({ where: { id: vehicleId } });
    }
    return this.partner(vehicle.ownerId);
  }

  /** Approve a partner and their waiting vehicles in one tap. */
  async approvePartner(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { status: 'ACTIVE', rejectReason: null },
      }),
      this.prisma.vehicle.updateMany({
        where: { ownerId: userId, status: 'PENDING_APPROVAL' },
        data: { status: 'ACTIVE', rejectReason: null },
      }),
    ]);
    await this.wallet.ensure(userId);
    void this.sms.send(
      user.phone,
      'RentBook: your account is approved. Go online to start getting trips.',
      'PARTNER',
    );
    return this.partner(userId);
  }

  async rejectPartner(userId: string, reason: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { status: 'PENDING_VERIFICATION', rejectReason: reason },
      }),
      this.prisma.vehicle.updateMany({
        where: { ownerId: userId, status: 'PENDING_APPROVAL' },
        data: { status: 'REJECTED', rejectReason: reason },
      }),
    ]);
    void this.sms.send(user.phone, `RentBook: please fix your papers: ${reason}`, 'PARTNER');
    return this.partner(userId);
  }

  async setUserStatus(userId: string, status: 'ACTIVE' | 'BLOCKED') {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { roles: { include: { role: true } } },
    });
    if (!user) throw new NotFoundException('User not found');
    if (user.roles.some((r) => r.role.name === 'SUPER_ADMIN'))
      throw new BadRequestException('Cannot block a super admin');
    await this.prisma.user.update({ where: { id: userId }, data: { status } });
    if (status === 'BLOCKED') {
      await this.prisma.vehicle.updateMany({
        where: { OR: [{ ownerId: userId }, { driverId: userId }] },
        data: { isOnline: false },
      });
    }
    return this.partner(userId);
  }

  private async partner(userId: string) {
    return toAdminPartner(
      await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, include: partnerInclude }),
    );
  }

  async setVehicleStatus(vehicleId: string, status: VehicleStatus, reason?: string) {
    const vehicle = await this.prisma.vehicle.update({
      where: { id: vehicleId },
      data: {
        status,
        rejectReason: status === 'REJECTED' ? (reason ?? null) : null,
        ...(status !== 'ACTIVE' ? { isOnline: false } : {}),
      },
    });
    return toVehicle(vehicle);
  }

  async trips(filter: { status?: string; q?: string; page?: number }): Promise<Paged<TripDto>> {
    const where: Prisma.TripWhereInput = {};
    if (filter.status === 'OPEN') where.status = { in: OPEN_TRIP_STATUSES };
    else if (filter.status === 'ACTIVE') where.status = { in: ACTIVE_TRIP_STATUSES };
    else if (filter.status) where.status = filter.status as TripStatus;
    const q = filter.q?.trim();
    if (q) {
      const phone = normalizeBdPhone(q);
      where.OR = phone
        ? [{ customer: { phone } }, { driver: { phone } }]
        : [
            { code: { contains: q.toUpperCase() } },
            { pickupAddress: { contains: q, mode: 'insensitive' } },
            { dropAddress: { contains: q, mode: 'insensitive' } },
          ];
    }
    const page = Math.max(1, filter.page ?? 1);
    const [items, total] = await Promise.all([
      this.prisma.trip.findMany({
        where,
        include: tripInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * 30,
        take: 30,
      }),
      this.prisma.trip.count({ where }),
    ]);
    return { items: items.map((t) => toTrip(t)), total };
  }

  async cancelTrip(tripId: string, reason?: string) {
    const trip = await this.prisma.trip.findUnique({ where: { id: tripId } });
    if (!trip) throw new NotFoundException('Trip not found');
    if (trip.status === 'COMPLETED' || trip.status === 'CANCELLED')
      throw new BadRequestException('Trip already closed');
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.bid.updateMany({
        where: { tripId, status: 'PENDING' },
        data: { status: 'REJECTED' },
      });
      return tx.trip.update({
        where: { id: tripId },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancelReason: reason || 'Cancelled by RentBook support',
        },
        include: tripInclude,
      });
    });
    const dto = toTrip(updated);
    this.realtime.emitTripUpdate(tripId, 'trip:update', dto);
    this.realtime.emitRequest(updated.vehicleType, 'request:gone', { id: tripId });
    void this.sms.send(
      updated.customer.phone,
      `RentBook: trip ${updated.code} was cancelled. ${reason ?? ''}`.trim(),
      'TRIP',
    );
    return dto;
  }

  /** Manually give a trip to a specific approved vehicle (e.g. after a phone booking). */
  async assignTrip(tripId: string, vehicleId: string) {
    const [trip, vehicle] = await Promise.all([
      this.prisma.trip.findUnique({ where: { id: tripId } }),
      this.prisma.vehicle.findUnique({ where: { id: vehicleId } }),
    ]);
    if (!trip) throw new NotFoundException('Trip not found');
    if (!vehicle || vehicle.status !== 'ACTIVE')
      throw new BadRequestException('Vehicle is not approved');
    if (vehicle.type !== trip.vehicleType)
      throw new BadRequestException('Vehicle type does not match');
    if (!['REQUESTED', 'BIDDING', 'ACCEPTED', 'DRIVER_ARRIVING'].includes(trip.status)) {
      throw new BadRequestException('Trip can no longer be reassigned');
    }
    const driverId = vehicle.driverId ?? vehicle.ownerId;
    const finalFare = trip.finalFare ?? trip.estimatedFare;
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.bid.updateMany({
        where: { tripId, status: 'PENDING' },
        data: { status: 'REJECTED' },
      });
      return tx.trip.update({
        where: { id: tripId },
        data: { status: 'ACCEPTED', driverId, vehicleId, finalFare, acceptedAt: new Date() },
        include: tripInclude,
      });
    });
    const dto = toTrip(updated);
    this.realtime.emitTripUpdate(tripId, 'trip:update', dto);
    this.realtime.emitRequest(updated.vehicleType, 'request:gone', { id: tripId });
    if (updated.driver) {
      void this.sms.send(
        updated.driver.phone,
        `RentBook: trip ${updated.code} assigned to you. ${updated.pickupAddress} to ${updated.dropAddress}. Customer ${localBdPhone(updated.customer.phone)}. Fare ${formatTaka(finalFare ?? 0, 'en')}.`,
        'TRIP',
      );
      void this.sms.send(
        updated.customer.phone,
        `RentBook ${updated.code}: driver ${updated.driver.name} (${localBdPhone(updated.driver.phone)}), ${vehicle.registrationNumber}.`,
        'TRIP',
      );
    }
    return dto;
  }

  /** Approved vehicles of a type, online first: for manual assignment. */
  async availableVehicles(type: string) {
    const vehicles = await this.prisma.vehicle.findMany({
      where: { status: 'ACTIVE', type: type as never },
      include: {
        owner: { select: { name: true, phone: true } },
        driver: { select: { name: true, phone: true } },
      },
      orderBy: [{ isOnline: 'desc' }, { updatedAt: 'desc' }],
      take: 100,
    });
    return vehicles.map((v) => ({
      ...toVehicle(v),
      person: v.driver ?? v.owner,
    }));
  }

  async wallets(filter: { filter?: string; q?: string }): Promise<AdminWalletDto[]> {
    const where: Prisma.WalletWhereInput = {};
    if (filter.filter === 'DUE') where.balance = { lt: 0 };
    if (filter.filter === 'BLOCKED') where.isBlocked = true;
    if (filter.q?.trim()) where.user = this.searchUser(filter.q);
    const wallets = await this.prisma.wallet.findMany({
      where,
      include: { user: { select: { name: true, phone: true } } },
      orderBy: [{ balance: 'asc' }],
      take: 200,
    });
    return wallets.map((w) => ({
      userId: w.userId,
      name: w.user.name,
      phone: w.user.phone,
      balance: w.balance,
      negativeLimit: w.negativeLimit,
      isBlocked: w.isBlocked,
      updatedAt: w.updatedAt.toISOString(),
    }));
  }

  async adjustWallet(userId: string, amount: number, note: string) {
    await this.prisma.$transaction((tx) =>
      this.wallet.apply(tx, userId, { type: 'ADJUSTMENT', amount, method: 'admin', note }),
    );
    return this.wallet.get(userId);
  }

  async updateWallet(userId: string, data: { isBlocked?: boolean; negativeLimit?: number }) {
    await this.wallet.ensure(userId);
    await this.prisma.wallet.update({ where: { userId }, data });
    return this.wallet.get(userId);
  }

  async leads(filter: { contacted?: string }): Promise<LeadDto[]> {
    const leads = await this.prisma.lead.findMany({
      where: filter.contacted === undefined ? {} : { contacted: filter.contacted === 'true' },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return leads.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() }));
  }

  async updateLead(id: string, contacted: boolean) {
    await this.prisma.lead.update({ where: { id }, data: { contacted } });
    return { ok: true };
  }
}
