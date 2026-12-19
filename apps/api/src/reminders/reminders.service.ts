import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { localBdPhone, REMINDER_MINUTES } from '@rentbook/types';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../push/push.service';
import { SmsService } from '../sms/sms.service';

/**
 * Scheduled bookings: one hour before pickup, remind the customer and the driver
 * (push + SMS). Runs every minute inside the API; `reminderSentAt` makes it run once per trip,
 * even with more than one API instance (the update is conditional).
 */
@Injectable()
export class RemindersService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(RemindersService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
    private readonly sms: SmsService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.run(), 60_000);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async run(now = new Date()) {
    try {
      const soon = new Date(now.getTime() + REMINDER_MINUTES * 60_000);
      const trips = await this.prisma.trip.findMany({
        where: {
          scheduledAt: { gt: now, lte: soon },
          reminderSentAt: null,
          status: { in: ['REQUESTED', 'BIDDING', 'ACCEPTED'] },
        },
        include: { customer: true, driver: true, vehicle: true },
        take: 100,
      });
      for (const t of trips) {
        const claimed = await this.prisma.trip.updateMany({
          where: { id: t.id, reminderSentAt: null },
          data: { reminderSentAt: now },
        });
        if (claimed.count !== 1) continue;
        const time = t.scheduledAt!.toLocaleTimeString('en-BD', {
          hour: 'numeric',
          minute: '2-digit',
          timeZone: 'Asia/Dhaka',
        });
        if (t.driver) {
          void this.push.toUsers(
            [t.customerId],
            {
              title: 'আপনার ট্রিপ ১ ঘণ্টার মধ্যে',
              body: `${time} · ${t.pickupAddress} · ড্রাইভার ${t.driver.name}`,
              data: { tripId: t.id },
            },
            'customer',
          );
          void this.sms.send(
            t.customer.phone,
            `RentBook ${t.code}: pickup at ${time}. Driver ${t.driver.name} ${localBdPhone(t.driver.phone)}.`,
            'REMINDER',
          );
          void this.push.toUsers(
            [t.driver.id],
            {
              title: 'ট্রিপ ১ ঘণ্টার মধ্যে',
              body: `${time} · ${t.pickupAddress}`,
              data: { tripId: t.id },
            },
            'driver',
          );
          void this.sms.send(
            t.driver.phone,
            `RentBook ${t.code}: pickup at ${time}, ${t.pickupAddress}. Customer ${localBdPhone(t.customer.phone)}.`,
            'REMINDER',
          );
        } else {
          // Nobody took it yet: tell the customer we are still looking (and admins see it in Trips).
          void this.push.toUsers(
            [t.customerId],
            {
              title: 'এখনো ড্রাইভার খোঁজা হচ্ছে',
              body: `${time} · ${t.code}. দরকার হলে আমাদের কল করুন।`,
              data: { tripId: t.id },
            },
            'customer',
          );
        }
      }
      return trips.length;
    } catch (error) {
      this.log.warn(`Reminder run failed: ${(error as Error).message}`);
      return 0;
    }
  }
}
