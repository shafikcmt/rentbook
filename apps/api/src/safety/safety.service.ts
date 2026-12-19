import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ACTIVE_TRIP_STATUSES,
  EMERGENCY_NUMBER,
  localBdPhone,
  normalizeBdPhone,
  SHARE_LINK_HOURS_AFTER_END,
  type AdminSosDto,
  type FraudFlagDto,
  type ShareLinkDto,
  type SharedTripDto,
  type SosResultDto,
} from '@rentbook/types';
import { randomBytes } from 'node:crypto';
import { toPerson } from '../common/serializers';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { SettingsService } from '../settings/settings.service';
import { SmsService } from '../sms/sms.service';

const personSelect = {
  id: true,
  name: true,
  phone: true,
  ratingAvg: true,
  ratingCount: true,
} as const;

/** SOS button, live trip sharing and the trusted emergency contact. */
@Injectable()
export class SafetyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sms: SmsService,
    private readonly settings: SettingsService,
    private readonly realtime: RealtimeGateway,
    private readonly config: ConfigService,
  ) {}

  private get webUrl() {
    return this.config.get<string>('WEB_URL', 'http://localhost:3000').replace(/\/$/, '');
  }

  // ---------------------------------------------------------------- contact

  async setContact(userId: string, name: string, phone: string) {
    if (!name.trim() && !phone.trim()) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { emergencyName: null, emergencyPhone: null },
      });
      return { emergencyContact: null };
    }
    const normal = normalizeBdPhone(phone);
    if (!normal) throw new BadRequestException('Enter a valid mobile number');
    const me = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (me.phone === normal) throw new BadRequestException('Use someone else’s number');
    await this.prisma.user.update({
      where: { id: userId },
      data: { emergencyName: name.trim(), emergencyPhone: normal },
    });
    return { emergencyContact: { name: name.trim(), phone: normal } };
  }

  // ---------------------------------------------------------------- share

  private async ensureShareToken(tripId: string): Promise<string> {
    const trip = await this.prisma.trip.findUniqueOrThrow({
      where: { id: tripId },
      select: { shareToken: true },
    });
    if (trip.shareToken) return trip.shareToken;
    const token = randomBytes(12).toString('base64url');
    await this.prisma.trip.update({ where: { id: tripId }, data: { shareToken: token } });
    return token;
  }

  private shareUrl(token: string) {
    return `${this.webUrl}/bn/share/${token}`;
  }

  /** Customer (or driver) turns on the live link to send to family. */
  async share(userId: string, tripId: string): Promise<ShareLinkDto> {
    const trip = await this.prisma.trip.findUnique({ where: { id: tripId } });
    if (!trip || (trip.customerId !== userId && trip.driverId !== userId))
      throw new NotFoundException('Trip not found');
    if (trip.status === 'CANCELLED') throw new BadRequestException('This trip was cancelled');
    const token = await this.ensureShareToken(tripId);
    return { token, url: this.shareUrl(token) };
  }

  async stopSharing(userId: string, tripId: string) {
    const trip = await this.prisma.trip.findUnique({ where: { id: tripId } });
    if (!trip || (trip.customerId !== userId && trip.driverId !== userId))
      throw new NotFoundException('Trip not found');
    await this.prisma.trip.update({ where: { id: tripId }, data: { shareToken: null } });
    return { ok: true };
  }

  /** Public page data. No phone numbers; the live map stops an hour after the trip ends. */
  async shared(token: string): Promise<SharedTripDto> {
    const t = await this.prisma.trip.findUnique({
      where: { shareToken: token },
      include: {
        customer: { select: { name: true } },
        driver: { select: personSelect },
        vehicle: true,
      },
    });
    if (!t) throw new NotFoundException('This link is not active');
    const endedAt = t.completedAt ?? t.cancelledAt;
    const ended =
      !!endedAt && Date.now() - endedAt.getTime() > SHARE_LINK_HOURS_AFTER_END * 3_600_000;
    const v = t.vehicle;
    const live =
      !ended &&
      v?.lat != null &&
      v.lng != null &&
      v.locationAt &&
      ACTIVE_TRIP_STATUSES.includes(t.status)
        ? { lat: v.lat, lng: v.lng, at: v.locationAt.toISOString() }
        : null;
    return {
      code: t.code,
      status: t.status,
      vehicleType: t.vehicleType,
      pickupAddress: t.pickupAddress,
      pickupLat: t.pickupLat,
      pickupLng: t.pickupLng,
      dropAddress: t.dropAddress,
      dropLat: t.dropLat,
      dropLng: t.dropLng,
      customerName: t.customer.name.split(' ')[0] ?? t.customer.name,
      driverName: t.driver?.name ?? null,
      driverRating: t.driver?.ratingCount ? t.driver.ratingAvg : null,
      vehicle: v
        ? {
            registrationNumber: v.registrationNumber,
            brand: v.brand,
            model: v.model,
            color: v.color,
          }
        : null,
      driverLocation: live,
      startedAt: t.startedAt?.toISOString() ?? null,
      completedAt: t.completedAt?.toISOString() ?? null,
      ended,
    };
  }

  // ---------------------------------------------------------------- SOS

  async sos(userId: string, tripId: string, lat?: number, lng?: number): Promise<SosResultDto> {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: { customer: true, driver: true, vehicle: true },
    });
    if (!trip) throw new NotFoundException('Trip not found');
    const role =
      trip.customerId === userId ? 'customer' : trip.driverId === userId ? 'driver' : null;
    if (!role) throw new ForbiddenException('Not your trip');
    const recent =
      ACTIVE_TRIP_STATUSES.includes(trip.status) ||
      (trip.completedAt && Date.now() - trip.completedAt.getTime() < 3_600_000);
    if (!recent) throw new BadRequestException('SOS works during a trip');

    const user = role === 'customer' ? trip.customer : trip.driver!;
    const point =
      lat !== undefined && lng !== undefined
        ? { lat, lng }
        : trip.vehicle?.lat != null && trip.vehicle.lng != null
          ? { lat: trip.vehicle.lat, lng: trip.vehicle.lng }
          : null;
    const alert = await this.prisma.sosAlert.create({
      data: { tripId, userId, role, lat: point?.lat, lng: point?.lng },
    });

    const map = point ? ` https://maps.google.com/?q=${point.lat},${point.lng}` : '';
    const token = await this.ensureShareToken(tripId);
    const link = this.shareUrl(token);

    // On-call team first.
    const onCall =
      (await this.settings.get('safety_phone')) || (await this.settings.get('support_phone'));
    if (onCall) {
      void this.sms.send(
        onCall,
        `RentBook SOS ${trip.code}: ${user.name} (${role}, ${localBdPhone(user.phone)}) needs help.${map} ${link}`,
        'SAFETY',
      );
    }
    // Then the user's trusted contact.
    let contactNotified = false;
    if (user.emergencyPhone) {
      contactNotified = true;
      void this.sms.send(
        user.emergencyPhone,
        `RentBook: ${user.name} pressed SOS on trip ${trip.code}. Live trip: ${link}${map}. Call ${EMERGENCY_NUMBER} if needed.`,
        'SAFETY',
      );
    }
    this.realtime.emitTripUpdate(tripId, 'trip:sos', { id: alert.id, role });
    return { id: alert.id, emergencyNumber: EMERGENCY_NUMBER, contactNotified };
  }

  async listSos(status?: string): Promise<AdminSosDto[]> {
    const rows = await this.prisma.sosAlert.findMany({
      where: status === 'OPEN' || status === 'RESOLVED' ? { status } : {},
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        user: { select: personSelect },
        trip: {
          include: { customer: { select: personSelect }, driver: { select: personSelect } },
        },
      },
    });
    return rows.map((a) => {
      const other = a.role === 'customer' ? a.trip.driver : a.trip.customer;
      return {
        id: a.id,
        status: a.status,
        role: a.role === 'driver' ? 'driver' : 'customer',
        lat: a.lat,
        lng: a.lng,
        note: a.note,
        createdAt: a.createdAt.toISOString(),
        resolvedAt: a.resolvedAt?.toISOString() ?? null,
        user: toPerson(a.user),
        trip: {
          id: a.trip.id,
          code: a.trip.code,
          status: a.trip.status,
          pickupAddress: a.trip.pickupAddress,
          dropAddress: a.trip.dropAddress,
        },
        otherParty: other ? toPerson(other) : null,
      };
    });
  }

  async resolveSos(id: string, note?: string) {
    await this.prisma.sosAlert.update({
      where: { id },
      data: { status: 'RESOLVED', resolvedAt: new Date(), note: note?.trim() || null },
    });
    return { ok: true };
  }

  // ---------------------------------------------------------------- fraud flags (admin)

  async listFlags(resolved?: string): Promise<FraudFlagDto[]> {
    const rows = await this.prisma.fraudFlag.findMany({
      where: { resolved: resolved === '1' },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        user: { select: { ...personSelect, status: true } },
        trip: { select: { code: true } },
      },
    });
    return rows.map((f) => ({
      id: f.id,
      kind: f.kind,
      detail: f.detail,
      resolved: f.resolved,
      createdAt: f.createdAt.toISOString(),
      user: { ...toPerson(f.user), status: f.user.status },
      tripCode: f.trip?.code ?? null,
    }));
  }

  async resolveFlag(id: string) {
    await this.prisma.fraudFlag.update({ where: { id }, data: { resolved: true } });
    return { ok: true };
  }
}
