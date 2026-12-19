import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Paged, TicketDto, TicketStatus } from '@rentbook/types';
import { randomCode } from '../common/codes';
import { toPerson } from '../common/serializers';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../push/push.service';
import { SmsService } from '../sms/sms.service';

const ticketInclude = {
  user: { select: { id: true, name: true, phone: true, ratingAvg: true, ratingCount: true } },
  trip: { select: { code: true } },
  messages: {
    orderBy: { createdAt: 'asc' },
    include: { author: { select: { name: true } } },
  },
} satisfies Prisma.SupportTicketInclude;

type TicketRow = Prisma.SupportTicketGetPayload<{ include: typeof ticketInclude }>;

function toTicket(t: TicketRow, full: boolean): TicketDto {
  const last = t.messages[t.messages.length - 1];
  return {
    id: t.id,
    code: t.code,
    subject: t.subject,
    status: t.status,
    tripCode: t.trip?.code ?? null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    user: toPerson(t.user),
    lastMessage: last?.body.slice(0, 140),
    messages: full
      ? t.messages.map((m) => ({
          id: m.id,
          body: m.body,
          fromStaff: m.fromStaff,
          // Staff answer as "RentBook support", never with their own name.
          authorName: m.fromStaff ? 'RentBook' : m.author.name,
          createdAt: m.createdAt.toISOString(),
        }))
      : undefined,
  };
}

/** Simple support: a ticket is a short chat between a user and the RentBook team. */
@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
    private readonly sms: SmsService,
  ) {}

  async create(userId: string, subject: string, body: string, tripId?: string) {
    if (tripId) {
      const trip = await this.prisma.trip.findUnique({ where: { id: tripId } });
      if (!trip || (trip.customerId !== userId && trip.driverId !== userId))
        throw new NotFoundException('Trip not found');
    }
    const open = await this.prisma.supportTicket.count({
      where: { userId, status: { not: 'CLOSED' } },
    });
    if (open >= 5)
      throw new BadRequestException('You have 5 open tickets. Please wait for a reply.');

    for (let attempt = 0; ; attempt++) {
      try {
        const t = await this.prisma.supportTicket.create({
          data: {
            code: `T-${randomCode(5)}`,
            userId,
            tripId: tripId ?? null,
            subject: subject.trim(),
            messages: { create: { authorId: userId, body: body.trim() } },
          },
          include: ticketInclude,
        });
        return toTicket(t, true);
      } catch (error) {
        if (attempt < 3 && (error as { code?: string }).code === 'P2002') continue;
        throw error;
      }
    }
  }

  async listMine(userId: string): Promise<TicketDto[]> {
    const rows = await this.prisma.supportTicket.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: 50,
      include: ticketInclude,
    });
    return rows.map((t) => toTicket(t, false));
  }

  private async find(id: string) {
    const t = await this.prisma.supportTicket.findUnique({ where: { id }, include: ticketInclude });
    if (!t) throw new NotFoundException('Ticket not found');
    return t;
  }

  async getMine(userId: string, id: string): Promise<TicketDto> {
    const t = await this.find(id);
    if (t.userId !== userId) throw new NotFoundException('Ticket not found');
    return toTicket(t, true);
  }

  async replyAsUser(userId: string, id: string, body: string): Promise<TicketDto> {
    const t = await this.find(id);
    if (t.userId !== userId) throw new NotFoundException('Ticket not found');
    await this.prisma.supportTicket.update({
      where: { id },
      data: { status: 'OPEN', messages: { create: { authorId: userId, body: body.trim() } } },
    });
    return toTicket(await this.find(id), true);
  }

  // ---------- admin ----------

  async list(status: TicketStatus | undefined, page: number): Promise<Paged<TicketDto>> {
    const where: Prisma.SupportTicketWhereInput = status ? { status } : {};
    const size = 30;
    const [total, rows] = await Promise.all([
      this.prisma.supportTicket.count({ where }),
      this.prisma.supportTicket.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * size,
        take: size,
        include: ticketInclude,
      }),
    ]);
    return { items: rows.map((t) => toTicket(t, false)), total };
  }

  async get(id: string): Promise<TicketDto> {
    return toTicket(await this.find(id), true);
  }

  async replyAsStaff(staffId: string, id: string, body: string): Promise<TicketDto> {
    const t = await this.find(id);
    await this.prisma.supportTicket.update({
      where: { id },
      data: {
        status: 'ANSWERED',
        messages: { create: { authorId: staffId, fromStaff: true, body: body.trim() } },
      },
    });
    void this.push.toUsers([t.userId], {
      title: 'সাপোর্ট থেকে উত্তর এসেছে',
      body: body.trim().slice(0, 120),
      data: { ticketId: id },
    });
    void this.sms.send(
      t.user.phone,
      `RentBook support replied to ${t.code}. Open the app or website to read it.`,
      'OTHER',
    );
    return toTicket(await this.find(id), true);
  }

  async setStatus(id: string, status: TicketStatus): Promise<TicketDto> {
    await this.find(id);
    await this.prisma.supportTicket.update({ where: { id }, data: { status } });
    return toTicket(await this.find(id), true);
  }
}
