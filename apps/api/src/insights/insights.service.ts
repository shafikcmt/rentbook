import { BadRequestException, Injectable } from '@nestjs/common';
import {
  median,
  suggestFixedFare,
  type AdminAnalyticsDto,
  type RouteInsightDto,
  type VehicleType,
} from '@rentbook/types';
import { toFare } from '../common/serializers';
import { PrismaService } from '../prisma/prisma.service';

const DAY = 86_400_000;
const BD = 6 * 3_600_000;

/** Bangladesh calendar day of a date, "2026-12-20". */
const bdDay = (d: Date) => new Date(d.getTime() + BD).toISOString().slice(0, 10);

/** Admin analytics and the long-route → fixed-fare helper. */
@Injectable()
export class InsightsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Long routes that ran on bidding in the last 90 days, busiest first, with the median accepted bid.
   * Once a route has enough trips RentBook suggests a fixed fare the admin can turn on with one tap.
   */
  async routes(): Promise<RouteInsightDto[]> {
    const trips = await this.prisma.trip.findMany({
      where: {
        pricingMode: 'BIDDING',
        finalFare: { not: null },
        status: { not: 'CANCELLED' },
        fromArea: { not: null },
        toArea: { not: null },
        createdAt: { gte: new Date(Date.now() - 90 * DAY) },
      },
      select: {
        vehicleType: true,
        fromArea: true,
        toArea: true,
        finalFare: true,
        distanceKm: true,
      },
      take: 20_000,
    });
    const groups = new Map<
      string,
      { vehicleType: VehicleType; a: string; b: string; fares: number[]; km: number[] }
    >();
    for (const t of trips) {
      // Same route both ways: sort the two areas.
      const [a, b] = [t.fromArea!, t.toArea!].sort() as [string, string];
      if (a === b) continue;
      const key = `${t.vehicleType}|${a}|${b}`;
      const g = groups.get(key) ?? { vehicleType: t.vehicleType, a, b, fares: [], km: [] };
      g.fares.push(t.finalFare!);
      if (t.distanceKm) g.km.push(t.distanceKm);
      groups.set(key, g);
    }
    const routeFares = await this.prisma.fare.findMany({
      where: { fromArea: { not: null }, toArea: { not: null } },
    });
    const out: RouteInsightDto[] = [...groups.values()].map((g) => {
      const current = routeFares.find(
        (f) =>
          f.vehicleType === g.vehicleType &&
          ((f.fromArea === g.a && f.toArea === g.b) || (f.fromArea === g.b && f.toArea === g.a)),
      );
      return {
        vehicleType: g.vehicleType,
        fromArea: g.a,
        toArea: g.b,
        trips: g.fares.length,
        median: median(g.fares),
        min: Math.min(...g.fares),
        max: Math.max(...g.fares),
        avgKm: g.km.length ? Math.round(g.km.reduce((s, k) => s + k, 0) / g.km.length) : 0,
        suggested: suggestFixedFare(g.fares),
        current: current
          ? { id: current.id, pricingMode: current.pricingMode, baseFare: current.baseFare }
          : null,
      };
    });
    return out.sort((x, y) => y.trips - x.trips).slice(0, 100);
  }

  /**
   * Make a popular long route fixed-price: one flat fare (doubled for up-down),
   * keeping the general fare's commission and waiting charge.
   */
  async fixRoute(input: {
    vehicleType: VehicleType;
    fromArea: string;
    toArea: string;
    fare: number;
  }) {
    const general = await this.prisma.fare.findFirst({
      where: { vehicleType: input.vehicleType, fromArea: null, isActive: true },
      orderBy: { updatedAt: 'desc' },
    });
    if (!general) throw new BadRequestException('Set a general fare for this vehicle first');
    const data = {
      pricingMode: 'FIXED' as const,
      baseFare: input.fare,
      perKm: 0,
      minFare: input.fare,
      maxFare: input.fare,
      isActive: true,
    };
    const existing = await this.prisma.fare.findFirst({
      where: {
        vehicleType: input.vehicleType,
        OR: [
          { fromArea: input.fromArea, toArea: input.toArea },
          { fromArea: input.toArea, toArea: input.fromArea },
        ],
      },
    });
    const fare = existing
      ? await this.prisma.fare.update({ where: { id: existing.id }, data })
      : await this.prisma.fare.create({
          data: {
            ...data,
            vehicleType: input.vehicleType,
            fromArea: input.fromArea,
            toArea: input.toArea,
            waitingPerHour: general.waitingPerHour,
            freeWaitMinutes: general.freeWaitMinutes,
            commissionPct: general.commissionPct,
          },
        });
    return toFare(fare);
  }

  async analytics(daysBack = 30): Promise<AdminAnalyticsDto> {
    const days = Math.min(Math.max(daysBack, 7), 90);
    const todayStart = Math.floor((Date.now() + BD) / DAY) * DAY - BD;
    const from = new Date(todayStart - (days - 1) * DAY);
    const [trips, newCustomers, newPartners, rating] = await Promise.all([
      this.prisma.trip.findMany({
        where: { createdAt: { gte: from } },
        select: {
          createdAt: true,
          completedAt: true,
          status: true,
          vehicleType: true,
          fromArea: true,
          toArea: true,
          source: true,
          paymentMethod: true,
          finalFare: true,
          estimatedFare: true,
          waitingCharge: true,
          commission: true,
        },
        take: 100_000,
      }),
      this.prisma.user.count({
        where: { createdAt: { gte: from }, roles: { some: { role: { name: 'CUSTOMER' } } } },
      }),
      this.prisma.user.count({
        where: {
          createdAt: { gte: from },
          roles: { some: { role: { name: { in: ['OWNER', 'DRIVER'] } } } },
        },
      }),
      this.prisma.rating.aggregate({ where: { createdAt: { gte: from } }, _avg: { stars: true } }),
    ]);

    const byDay = new Map<string, AdminAnalyticsDto['days'][number]>();
    for (let i = 0; i < days; i++) {
      const date = bdDay(new Date(from.getTime() + i * DAY));
      byDay.set(date, { date, trips: 0, completed: 0, cancelled: 0, gmv: 0, commission: 0 });
    }
    const vehicle = new Map<VehicleType, { trips: number; gmv: number }>();
    const routes = new Map<string, number>();
    const sources = new Map<string, { trips: number; completed: number }>();
    const payments = new Map<string, { trips: number; gmv: number }>();
    const totals = { trips: 0, completed: 0, cancelled: 0, gmv: 0, commission: 0 };

    for (const t of trips) {
      const day = byDay.get(bdDay(t.createdAt));
      const done = t.status === 'COMPLETED';
      const gmv = done ? (t.finalFare ?? t.estimatedFare ?? 0) + t.waitingCharge : 0;
      totals.trips++;
      if (day) day.trips++;
      if (t.status === 'CANCELLED') {
        totals.cancelled++;
        if (day) day.cancelled++;
      }
      if (done) {
        totals.completed++;
        totals.gmv += gmv;
        totals.commission += t.commission;
        if (day) {
          day.completed++;
          day.gmv += gmv;
          day.commission += t.commission;
        }
      }
      const v = vehicle.get(t.vehicleType) ?? { trips: 0, gmv: 0 };
      v.trips++;
      v.gmv += gmv;
      vehicle.set(t.vehicleType, v);
      if (t.fromArea && t.toArea) {
        const key = [t.fromArea, t.toArea].sort().join('|');
        routes.set(key, (routes.get(key) ?? 0) + 1);
      }
      const src = (t.source || 'direct').split(':')[0]!.slice(0, 40);
      const s = sources.get(src) ?? { trips: 0, completed: 0 };
      s.trips++;
      if (done) s.completed++;
      sources.set(src, s);
      const p = payments.get(t.paymentMethod) ?? { trips: 0, gmv: 0 };
      p.trips++;
      p.gmv += gmv;
      payments.set(t.paymentMethod, p);
    }

    return {
      days: [...byDay.values()],
      totals: {
        ...totals,
        newCustomers,
        newPartners,
        avgRating: rating._avg.stars ? Math.round(rating._avg.stars * 100) / 100 : null,
      },
      byVehicle: [...vehicle.entries()]
        .map(([vehicleType, v]) => ({ vehicleType, ...v }))
        .sort((a, b) => b.trips - a.trips),
      topRoutes: [...routes.entries()]
        .map(([key, n]) => {
          const [fromArea, toArea] = key.split('|') as [string, string];
          return { fromArea, toArea, trips: n };
        })
        .sort((a, b) => b.trips - a.trips)
        .slice(0, 8),
      bySource: [...sources.entries()]
        .map(([source, v]) => ({ source, ...v }))
        .sort((a, b) => b.trips - a.trips)
        .slice(0, 8),
      byPayment: [...payments.entries()]
        .map(([method, v]) => ({
          method: method as AdminAnalyticsDto['byPayment'][number]['method'],
          ...v,
        }))
        .sort((a, b) => b.trips - a.trips),
    };
  }
}
