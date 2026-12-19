import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ACTIVE_TRIP_STATUSES,
  localBdPhone,
  normalizeBdPhone,
  type FleetDto,
  type FleetStatDto,
} from '@rentbook/types';
import { AuthService } from '../auth/auth.service';
import type { AuthUser } from '../common/auth.guard';
import { toTrip, toVehicle, tripInclude } from '../common/serializers';
import { PrismaService } from '../prisma/prisma.service';
import { SmsService } from '../sms/sms.service';
import type { FleetDriverInputDto } from './partner.dto';

const DAY = 86_400_000;
const BD = 6 * 3_600_000;

type Row = {
  driverId: string | null;
  vehicleId: string | null;
  completedAt: Date | null;
  finalFare: number | null;
  estimatedFare: number | null;
  waitingCharge: number;
  commission: number;
};

const empty = (): FleetStatDto => ({ trips: 0, earnings: 0 });

/**
 * Fleet owners (e.g. 5 trucks, 5 drivers): invite drivers by mobile number, choose who drives
 * which vehicle, and see trips and earnings per vehicle and per driver.
 * Commission and online earnings of fleet trips go through the owner's wallet (SettlementService).
 */
@Injectable()
export class FleetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly sms: SmsService,
  ) {}

  private assertOwner(user: AuthUser) {
    if (!user.roles.includes('OWNER'))
      throw new ForbiddenException('Only vehicle owners have a fleet');
    if (user.status !== 'ACTIVE') throw new ForbiddenException('NOT_APPROVED');
  }

  async fleet(user: AuthUser): Promise<FleetDto> {
    if (!user.roles.includes('OWNER'))
      throw new ForbiddenException('Only vehicle owners have a fleet');
    const [me, drivers, vehicles] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: user.id } }),
      this.prisma.user.findMany({
        where: { fleetOwnerId: user.id },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.vehicle.findMany({
        where: { ownerId: user.id },
        orderBy: { createdAt: 'asc' },
        include: { driver: { select: { id: true, name: true, phone: true } } },
      }),
    ]);

    const bdToday = Math.floor((Date.now() + BD) / DAY) * DAY - BD; // start of today in Dhaka
    const monthFrom = new Date(bdToday - 29 * DAY);
    const rows: Row[] = await this.prisma.trip.findMany({
      where: {
        status: 'COMPLETED',
        completedAt: { gte: monthFrom },
        vehicle: { ownerId: user.id },
      },
      select: {
        driverId: true,
        vehicleId: true,
        completedAt: true,
        finalFare: true,
        estimatedFare: true,
        waitingCharge: true,
        commission: true,
      },
    });

    const byVehicle = new Map<string, { today: FleetStatDto; month: FleetStatDto }>();
    const byDriver = new Map<string, { today: FleetStatDto; month: FleetStatDto }>();
    const total = { today: empty(), month: empty() };
    const add = (
      map: Map<string, { today: FleetStatDto; month: FleetStatDto }>,
      key: string | null,
      net: number,
      isToday: boolean,
    ) => {
      if (!key) return;
      const s = map.get(key) ?? { today: empty(), month: empty() };
      s.month.trips++;
      s.month.earnings += net;
      if (isToday) {
        s.today.trips++;
        s.today.earnings += net;
      }
      map.set(key, s);
    };
    for (const r of rows) {
      const net = (r.finalFare ?? r.estimatedFare ?? 0) + r.waitingCharge - r.commission;
      const isToday = (r.completedAt?.getTime() ?? 0) >= bdToday;
      add(byVehicle, r.vehicleId, net, isToday);
      add(byDriver, r.driverId, net, isToday);
      total.month.trips++;
      total.month.earnings += net;
      if (isToday) {
        total.today.trips++;
        total.today.earnings += net;
      }
    }

    const vehicleOf = (driverId: string) => vehicles.find((v) => v.driverId === driverId) ?? null;
    const people = [
      ...(user.roles.includes('DRIVER') ? [{ ...me, isMe: true }] : []),
      ...drivers.map((d) => ({ ...d, isMe: false })),
    ];

    const recent = await this.prisma.trip.findMany({
      where: { vehicle: { ownerId: user.id } },
      orderBy: { updatedAt: 'desc' },
      take: 20,
      include: tripInclude,
    });

    return {
      drivers: people.map((d) => {
        const v = vehicleOf(d.id);
        const s = byDriver.get(d.id);
        return {
          id: d.id,
          name: d.name,
          phone: d.phone,
          status: d.status,
          isMe: d.isMe,
          vehicle: v ? { id: v.id, type: v.type, registrationNumber: v.registrationNumber } : null,
          isOnline: !!v?.isOnline,
          today: s?.today ?? empty(),
          month: s?.month ?? empty(),
        };
      }),
      vehicles: vehicles.map((v) => {
        const s = byVehicle.get(v.id);
        return {
          vehicle: toVehicle(v),
          driver: v.driver,
          today: s?.today ?? empty(),
          month: s?.month ?? empty(),
        };
      }),
      today: total.today,
      month: total.month,
      recentTrips: recent.map((t) => toTrip(t)),
    };
  }

  /** Add a driver to my fleet by mobile number. An admin checks the licence before they drive. */
  async invite(user: AuthUser, dto: FleetDriverInputDto) {
    this.assertOwner(user);
    const phone = normalizeBdPhone(dto.phone);
    if (!phone) throw new BadRequestException('Enter a valid Bangladeshi mobile number');
    const owner = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    if (phone === owner.phone) throw new BadRequestException('This is your own number');

    const { user: driver, isNew } = await this.auth.findOrCreateByPhone(phone, dto.name);
    const roles = driver.roles.map((r) => r.role.name);
    if (roles.includes('SUPER_ADMIN') || roles.includes('ADMIN'))
      throw new BadRequestException('This number cannot be added as a driver');
    if (driver.status === 'BLOCKED') throw new BadRequestException('This number is blocked');
    if (driver.fleetOwnerId === user.id)
      throw new BadRequestException('This driver is already in your fleet');
    if (driver.fleetOwnerId) throw new BadRequestException('This driver works with another owner');
    if (await this.prisma.vehicle.count({ where: { ownerId: driver.id } }))
      throw new BadRequestException('This number already has its own vehicle on RentBook');

    // A driver who was already checked keeps working; anyone new waits for the admin.
    const verified =
      roles.includes('DRIVER') && driver.status === 'ACTIVE' && !!driver.licenseNumber;
    const driverRole = await this.prisma.role.findUniqueOrThrow({ where: { name: 'DRIVER' } });
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: driver.id },
        data: {
          name: driver.name || dto.name.trim(),
          fleetOwnerId: user.id,
          licenseNumber: dto.licenseNumber.trim(),
          ...(dto.licensePhotoUrl ? { licensePhotoUrl: dto.licensePhotoUrl } : {}),
          ...(dto.nidNumber ? { nidNumber: dto.nidNumber } : {}),
          ...(verified ? {} : { status: 'PENDING_VERIFICATION', rejectReason: null }),
        },
      }),
      this.prisma.userRole.upsert({
        where: { userId_roleId: { userId: driver.id, roleId: driverRole.id } },
        update: {},
        create: { userId: driver.id, roleId: driverRole.id },
      }),
    ]);
    void this.sms.send(
      phone,
      `RentBook: ${owner.name || localBdPhone(owner.phone)} added you as a driver. ` +
        `Install the RentBook Driver app and log in with this number${isNew ? '' : ' (same account)'}.`,
      'INVITE',
    );
    return this.fleet(user);
  }

  /** Take a driver out of my fleet. Their vehicle becomes free again. */
  async remove(user: AuthUser, driverId: string) {
    this.assertOwner(user);
    const driver = await this.prisma.user.findUnique({ where: { id: driverId } });
    if (!driver || driver.fleetOwnerId !== user.id) throw new NotFoundException('Driver not found');
    await this.assertNoActiveTrip({ driverId });
    await this.prisma.$transaction([
      this.prisma.vehicle.updateMany({
        where: { ownerId: user.id, driverId },
        data: { driverId: null, isOnline: false },
      }),
      this.prisma.user.update({ where: { id: driverId }, data: { fleetOwnerId: null } }),
    ]);
    return this.fleet(user);
  }

  /**
   * Choose who drives a vehicle: one of my fleet drivers, myself, or nobody.
   * A fleet driver drives one vehicle at a time, so they leave their old one.
   */
  async assign(user: AuthUser, vehicleId: string, driverId: string | null) {
    this.assertOwner(user);
    const vehicle = await this.prisma.vehicle.findUnique({ where: { id: vehicleId } });
    if (!vehicle || vehicle.ownerId !== user.id) throw new NotFoundException('Vehicle not found');
    if (vehicle.driverId === driverId) return this.fleet(user);
    await this.assertNoActiveTrip({ vehicleId });

    if (driverId && driverId !== user.id) {
      const driver = await this.prisma.user.findUnique({ where: { id: driverId } });
      if (!driver || driver.fleetOwnerId !== user.id)
        throw new BadRequestException('This driver is not in your fleet');
      await this.assertNoActiveTrip({ driverId });
    }
    if (driverId === user.id && !user.roles.includes('DRIVER'))
      throw new BadRequestException('Add your driving licence first to drive yourself');

    await this.prisma.$transaction(async (tx) => {
      if (driverId && driverId !== user.id) {
        await tx.vehicle.updateMany({
          where: { ownerId: user.id, driverId, id: { not: vehicleId } },
          data: { driverId: null, isOnline: false },
        });
      }
      await tx.vehicle.update({ where: { id: vehicleId }, data: { driverId, isOnline: false } });
    });
    if (driverId && driverId !== user.id) {
      const driver = await this.prisma.user.findUniqueOrThrow({ where: { id: driverId } });
      void this.sms.send(
        driver.phone,
        `RentBook: you now drive ${vehicle.registrationNumber}. Open the Driver app and go online.`,
        'PARTNER',
      );
    }
    return this.fleet(user);
  }

  private async assertNoActiveTrip(where: { driverId?: string; vehicleId?: string }) {
    const active = await this.prisma.trip.count({
      where: { ...where, status: { in: ACTIVE_TRIP_STATUSES } },
    });
    if (active) throw new BadRequestException('Wait until the current trip is finished');
  }
}
