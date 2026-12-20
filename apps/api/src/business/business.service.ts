import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  billingMonth,
  monthRange,
  normalizeBdPhone,
  type BusinessDto,
  type BusinessStatementDto,
} from '@rentbook/types';
import { tripTotal, unpaidInvoiceTotal } from '../common/invoice';
import { toPerson, toTrip, tripInclude } from '../common/serializers';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SmsService } from '../sms/sms.service';

const businessInclude = {
  owner: { select: { id: true, name: true, phone: true, ratingAvg: true, ratingCount: true } },
  members: { select: { id: true, name: true, phone: true }, orderBy: { name: 'asc' } },
} satisfies Prisma.BusinessInclude;

type BusinessRow = Prisma.BusinessGetPayload<{ include: typeof businessInclude }>;

export interface BusinessInput {
  name: string;
  phone: string;
  address?: string;
  tradeLicense?: string;
}

/**
 * Business accounts: a company signs up, the admin approves it with a credit limit,
 * team members book trips on the monthly bill, the company pays once a month.
 */
@Injectable()
export class BusinessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sms: SmsService,
  ) {}

  private async toDto(b: BusinessRow): Promise<BusinessDto> {
    return {
      id: b.id,
      name: b.name,
      phone: b.phone,
      address: b.address,
      tradeLicense: b.tradeLicense,
      status: b.status,
      creditLimit: b.creditLimit,
      rejectReason: b.rejectReason,
      createdAt: b.createdAt.toISOString(),
      unpaid: await unpaidInvoiceTotal(this.prisma, b.id),
      owner: toPerson(b.owner),
      members: b.members.map((m) => ({ ...m, isOwner: m.id === b.ownerId })),
    };
  }

  private async mine(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { businessId: true },
    });
    if (!user.businessId) return null;
    return this.prisma.business.findUnique({
      where: { id: user.businessId },
      include: businessInclude,
    });
  }

  private async mineAsOwner(userId: string) {
    const b = await this.mine(userId);
    if (!b) throw new NotFoundException('No business account');
    if (b.ownerId !== userId) throw new ForbiddenException('Only the account owner can do this');
    return b;
  }

  async get(userId: string): Promise<BusinessDto | null> {
    const b = await this.mine(userId);
    return b ? this.toDto(b) : null;
  }

  /** Create (or fix and resubmit) the business account. The admin approves it. */
  async apply(userId: string, input: BusinessInput): Promise<BusinessDto> {
    const phone = normalizeBdPhone(input.phone);
    if (!phone) throw new BadRequestException('Enter a valid mobile number');
    const data = {
      name: input.name.trim(),
      phone,
      address: input.address?.trim() || null,
      tradeLicense: input.tradeLicense?.trim() || null,
    };
    const existing = await this.mine(userId);
    if (existing) {
      if (existing.ownerId !== userId)
        throw new BadRequestException('You are already in a business account');
      await this.prisma.business.update({
        where: { id: existing.id },
        data: {
          ...data,
          ...(existing.status === 'REJECTED' ? { status: 'PENDING', rejectReason: null } : {}),
        },
      });
    } else {
      await this.prisma.$transaction(async (tx) => {
        const b = await tx.business.create({ data: { ...data, ownerId: userId } });
        await tx.user.update({ where: { id: userId }, data: { businessId: b.id } });
      });
    }
    return (await this.get(userId))!;
  }

  /** Owner adds a team member by phone. New numbers get an account; their first login sends one OTP to set a password. */
  async addMember(userId: string, phoneInput: string, name: string): Promise<BusinessDto> {
    const b = await this.mineAsOwner(userId);
    const phone = normalizeBdPhone(phoneInput);
    if (!phone) throw new BadRequestException('Enter a valid mobile number');
    let member = await this.prisma.user.findUnique({ where: { phone } });
    if (member?.businessId && member.businessId !== b.id)
      throw new BadRequestException('This number is in another business account');
    if (!member) {
      const role = await this.prisma.role.findUniqueOrThrow({ where: { name: 'CUSTOMER' } });
      member = await this.prisma.user.create({
        data: {
          phone,
          name: name.trim(),
          status: 'ACTIVE',
          roles: { create: { roleId: role.id } },
        },
      });
    }
    await this.prisma.user.update({ where: { id: member.id }, data: { businessId: b.id } });
    void this.sms.send(
      phone,
      `RentBook: ${b.name} added you to their business account. Log in with this number to book trips on the company bill.`,
      'BUSINESS',
    );
    return (await this.get(userId))!;
  }

  async removeMember(userId: string, memberId: string): Promise<BusinessDto> {
    const b = await this.mineAsOwner(userId);
    if (memberId === b.ownerId) throw new BadRequestException('The owner cannot be removed');
    await this.prisma.user.updateMany({
      where: { id: memberId, businessId: b.id },
      data: { businessId: null },
    });
    return (await this.get(userId))!;
  }

  /** Monthly statement (bill) of a business. */
  async statement(businessId: string, month?: string): Promise<BusinessStatementDto> {
    const b = await this.prisma.business.findUnique({
      where: { id: businessId },
      include: businessInclude,
    });
    if (!b) throw new NotFoundException('Business not found');
    const m = month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : billingMonth(new Date());
    const { from, to } = monthRange(m);
    const trips = await this.prisma.trip.findMany({
      where: {
        businessId,
        paymentMethod: 'INVOICE',
        status: 'COMPLETED',
        completedAt: { gte: from, lt: to },
      },
      orderBy: { completedAt: 'asc' },
      include: tripInclude,
    });
    const total = trips.reduce((s, t) => s + tripTotal(t), 0);
    const paid = trips
      .filter((t) => t.paymentStatus === 'PAID')
      .reduce((s, t) => s + tripTotal(t), 0);
    return {
      business: await this.toDto(b),
      month: m,
      trips: trips.map((t) => toTrip(t)),
      total,
      paid,
      unpaid: total - paid,
    };
  }

  async myStatement(userId: string, month?: string) {
    const b = await this.mineAsOwner(userId);
    return this.statement(b.id, month);
  }

  // ------------------------------------------------------------------ admin

  async list(status?: string): Promise<BusinessDto[]> {
    const rows = await this.prisma.business.findMany({
      where: status === 'PENDING' || status === 'ACTIVE' || status === 'REJECTED' ? { status } : {},
      orderBy: { updatedAt: 'desc' },
      take: 200,
      include: businessInclude,
    });
    return Promise.all(rows.map((b) => this.toDto(b)));
  }

  private async byId(id: string) {
    const b = await this.prisma.business.findUnique({ where: { id }, include: businessInclude });
    if (!b) throw new NotFoundException('Business not found');
    return b;
  }

  async approve(id: string, creditLimit?: number) {
    const b = await this.byId(id);
    await this.prisma.business.update({
      where: { id },
      data: { status: 'ACTIVE', rejectReason: null, ...(creditLimit ? { creditLimit } : {}) },
    });
    void this.sms.send(
      b.owner.phone,
      `RentBook: ${b.name} business account is approved. Your team can now book on the monthly bill.`,
      'BUSINESS',
    );
    return this.toDto(await this.byId(id));
  }

  async reject(id: string, reason: string) {
    const b = await this.byId(id);
    await this.prisma.business.update({
      where: { id },
      data: { status: 'REJECTED', rejectReason: reason.trim() },
    });
    void this.sms.send(
      b.owner.phone,
      `RentBook: business account not approved: ${reason.trim()}`,
      'BUSINESS',
    );
    return this.toDto(await this.byId(id));
  }

  async setLimit(id: string, creditLimit: number) {
    await this.byId(id);
    await this.prisma.business.update({ where: { id }, data: { creditLimit } });
    return this.toDto(await this.byId(id));
  }

  /** The company paid the month's bill (bank / bKash transfer): mark its trips paid. */
  async markPaid(id: string, month: string) {
    await this.byId(id);
    const { from, to } = monthRange(month);
    const res = await this.prisma.trip.updateMany({
      where: {
        businessId: id,
        paymentMethod: 'INVOICE',
        paymentStatus: 'UNPAID',
        status: 'COMPLETED',
        completedAt: { gte: from, lt: to },
      },
      data: { paymentStatus: 'PAID' },
    });
    return { updated: res.count };
  }
}
