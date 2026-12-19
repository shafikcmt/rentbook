import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CHAT_OPEN_STATUSES, type ChatDto, type ChatMessageDto } from '@rentbook/types';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../push/push.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

type MessageRow = {
  id: string;
  body: string;
  senderId: string;
  createdAt: Date;
  readAt: Date | null;
  sender: { name: string };
};

/**
 * In-app chat between the customer and the driver of a trip.
 * Open while the trip is active; stays readable afterwards (admins read it for disputes).
 */
@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly push: PushService,
  ) {}

  private async tripFor(userId: string, tripId: string) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      select: { id: true, code: true, status: true, customerId: true, driverId: true },
    });
    if (!trip) throw new NotFoundException('Trip not found');
    if (trip.customerId !== userId && trip.driverId !== userId)
      throw new ForbiddenException('Not your trip');
    return trip;
  }

  private toDto(
    m: MessageRow,
    viewerId: string | null,
    trip: { customerId: string },
  ): ChatMessageDto {
    return {
      id: m.id,
      body: m.body,
      mine: m.senderId === viewerId,
      senderName: m.sender.name,
      senderRole: m.senderId === trip.customerId ? 'customer' : 'driver',
      createdAt: m.createdAt.toISOString(),
      readAt: m.readAt ? m.readAt.toISOString() : null,
    };
  }

  private static canSend(status: string) {
    return (CHAT_OPEN_STATUSES as readonly string[]).includes(status);
  }

  /** Messages of the trip. Opening the chat marks the other side's messages as read. */
  async list(userId: string, tripId: string): Promise<ChatDto> {
    const trip = await this.tripFor(userId, tripId);
    await this.prisma.chatMessage.updateMany({
      where: { tripId, senderId: { not: userId }, readAt: null },
      data: { readAt: new Date() },
    });
    const rows = await this.prisma.chatMessage.findMany({
      where: { tripId },
      orderBy: { createdAt: 'asc' },
      take: 300,
      include: { sender: { select: { name: true } } },
    });
    return {
      messages: rows.map((m) => this.toDto(m, userId, trip)),
      canSend: ChatService.canSend(trip.status),
    };
  }

  async send(userId: string, tripId: string, body: string): Promise<ChatMessageDto> {
    const trip = await this.tripFor(userId, tripId);
    if (!ChatService.canSend(trip.status))
      throw new BadRequestException('Chat is closed for this trip');
    const text = body.trim();
    if (!text) throw new BadRequestException('Write a message');
    const row = await this.prisma.chatMessage.create({
      data: { tripId, senderId: userId, body: text },
      include: { sender: { select: { name: true } } },
    });
    const dto = this.toDto(row, null, trip);
    // Clients in the trip room add the message instantly; they tell "mine" apart by role.
    this.realtime.emitTripUpdate(tripId, 'trip:message', dto);
    const toCustomer = userId !== trip.customerId;
    const to = toCustomer ? trip.customerId : trip.driverId;
    if (to) {
      void this.push.toUsers(
        [to],
        {
          title: `${row.sender.name}: নতুন মেসেজ`,
          body: text.length > 120 ? `${text.slice(0, 117)}…` : text,
          data: { tripId, chat: '1' },
        },
        toCustomer ? 'customer' : 'driver',
      );
    }
    return { ...dto, mine: true };
  }

  /** Unread messages from the other side, for the badge on the trip screen. */
  unread(userId: string, tripId: string): Promise<number> {
    return this.prisma.chatMessage.count({
      where: { tripId, senderId: { not: userId }, readAt: null },
    });
  }

  /** Admin view of a trip's chat (read only). */
  async forAdmin(tripId: string): Promise<ChatDto> {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      select: { customerId: true },
    });
    if (!trip) throw new NotFoundException('Trip not found');
    const rows = await this.prisma.chatMessage.findMany({
      where: { tripId },
      orderBy: { createdAt: 'asc' },
      include: { sender: { select: { name: true } } },
    });
    return { messages: rows.map((m) => this.toDto(m, null, trip)), canSend: false };
  }
}
