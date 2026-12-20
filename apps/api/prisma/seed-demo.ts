/**
 * Demo data for testing: customers, owners, fleet drivers, vehicles and a few trips.
 * Every demo account uses the same easy password (DEMO_PASSWORD, default 123456).
 *
 *   pnpm --filter @rentbook/api seed:demo            # add (safe to run again)
 *   pnpm --filter @rentbook/api seed:demo -- --remove # delete all demo data
 *
 * Run `prisma:seed` first (roles and fares). Demo numbers all start with 018xx so
 * they never clash with real users; the super admin is not touched.
 */
import { config } from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { calculateCommission, calculateFixedFare, suggestedBidRange } from '@rentbook/types';
import {
  PrismaClient,
  type RoleName,
  type TripStatus,
  type VehicleType,
} from '../src/generated/prisma/client';
import { hashPassword } from '../src/auth/password';

config({ path: '../../.env', quiet: true });

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const PASSWORD = process.env.DEMO_PASSWORD ?? '123456';
const bd = (local: string) => `+880${local.slice(-10)}`;

interface DemoUser {
  phone: string;
  name: string;
  roles: RoleName[];
  fleetOwner?: string; // phone of the owner this driver works for
  nid?: string;
  license?: string;
}

const users: DemoUser[] = [
  // Customers
  { phone: '01811000001', name: 'রহিম উদ্দিন (কাস্টমার)', roles: ['CUSTOMER'] },
  { phone: '01811000002', name: 'সুমাইয়া আক্তার (কাস্টমার)', roles: ['CUSTOMER'] },
  { phone: '01811000003', name: 'তানভীর হাসান (কাস্টমার)', roles: ['CUSTOMER'] },
  // Owners who drive their own vehicle
  {
    phone: '01822000001',
    name: 'করিম মিয়া (মালিক+ড্রাইভার, বাইক)',
    roles: ['OWNER', 'DRIVER'],
    nid: '1990123456789',
    license: 'DK0123456',
  },
  {
    phone: '01822000002',
    name: 'জসিম শেখ (মালিক+ড্রাইভার, কার)',
    roles: ['OWNER', 'DRIVER'],
    nid: '1988123456789',
    license: 'DK0234567',
  },
  // Fleet owner (does not drive)
  {
    phone: '01833000001',
    name: 'হাসান ট্রান্সপোর্ট (ফ্লিট মালিক)',
    roles: ['OWNER'],
    nid: '1980123456789',
  },
  // Drivers who drive the fleet owner's vehicles
  {
    phone: '01844000001',
    name: 'আলমগীর (ড্রাইভার, পিকআপ)',
    roles: ['DRIVER'],
    fleetOwner: '01833000001',
    nid: '1995123456789',
    license: 'DK0345678',
  },
  {
    phone: '01844000002',
    name: 'মিজান (ড্রাইভার, ট্রাক)',
    roles: ['DRIVER'],
    fleetOwner: '01833000001',
    nid: '1993123456789',
    license: 'DK0456789',
  },
  {
    phone: '01844000003',
    name: 'সোহেল (ড্রাইভার, মাইক্রোবাস)',
    roles: ['DRIVER'],
    fleetOwner: '01833000001',
    nid: '1992123456789',
    license: 'DK0567890',
  },
];

interface DemoVehicle {
  reg: string;
  type: VehicleType;
  owner: string;
  driver: string;
  brand: string;
  model: string;
  color: string;
  seats?: number;
  capacityKg?: number;
  at: [number, number]; // lat, lng (Dhaka)
}

const vehicles: DemoVehicle[] = [
  {
    reg: 'DHAKA METRO-HA 11-0001',
    type: 'BIKE',
    owner: '01822000001',
    driver: '01822000001',
    brand: 'Bajaj',
    model: 'Pulsar 150',
    color: 'Black',
    seats: 1,
    at: [23.7509, 90.3935], // Farmgate
  },
  {
    reg: 'DHAKA METRO-GA 11-0002',
    type: 'CAR',
    owner: '01822000002',
    driver: '01822000002',
    brand: 'Toyota',
    model: 'Axio',
    color: 'White',
    seats: 4,
    at: [23.7937, 90.4066], // Gulshan
  },
  {
    reg: 'DHAKA METRO-NA 11-0003',
    type: 'PICKUP',
    owner: '01833000001',
    driver: '01844000001',
    brand: 'Tata',
    model: 'Ace',
    color: 'Blue',
    capacityKg: 1000,
    at: [23.7104, 90.4074], // Old Dhaka
  },
  {
    reg: 'DHAKA METRO-TA 11-0004',
    type: 'TRUCK',
    owner: '01833000001',
    driver: '01844000002',
    brand: 'Ashok Leyland',
    model: 'Dost',
    color: 'Red',
    capacityKg: 5000,
    at: [23.7808, 90.3492], // Gabtoli
  },
  {
    reg: 'DHAKA METRO-CHA 11-0005',
    type: 'MICROBUS',
    owner: '01833000001',
    driver: '01844000003',
    brand: 'Toyota',
    model: 'Hiace',
    color: 'Silver',
    seats: 11,
    at: [23.8759, 90.3795], // Uttara
  },
];

interface Place {
  address: string;
  lat: number;
  lng: number;
  area: string;
}
const P: Record<string, Place> = {
  dhanmondi: { address: 'ধানমন্ডি ২৭, ঢাকা', lat: 23.7561, lng: 90.3754, area: 'Dhaka' },
  motijheel: { address: 'মতিঝিল, ঢাকা', lat: 23.7331, lng: 90.4172, area: 'Dhaka' },
  mirpur: { address: 'মিরপুর ১০, ঢাকা', lat: 23.8069, lng: 90.3687, area: 'Dhaka' },
  banani: { address: 'বনানী, ঢাকা', lat: 23.7937, lng: 90.4043, area: 'Dhaka' },
  savar: { address: 'সাভার বাজার, ঢাকা', lat: 23.8583, lng: 90.2667, area: 'Dhaka' },
  gazipur: { address: 'জয়দেবপুর, গাজীপুর', lat: 23.9999, lng: 90.4203, area: 'Gazipur' },
  ctg: { address: 'আগ্রাবাদ, চট্টগ্রাম', lat: 22.3245, lng: 91.8123, area: 'Chattogram' },
  sylhet: { address: 'জিন্দাবাজার, সিলেট', lat: 24.8949, lng: 91.8687, area: 'Sylhet' },
};

interface DemoTrip {
  code: string;
  customer: string;
  vehicle?: string; // registration; driver comes from the vehicle
  vehicleType: VehicleType;
  from: Place;
  to: Place;
  km: number;
  status: TripStatus;
  daysAgo: number;
  bidding?: boolean;
  roundTrip?: boolean;
  stars?: number;
  online?: boolean;
  note?: string;
}

const trips: DemoTrip[] = [
  // Finished trips (history, earnings, ratings)
  {
    code: 'RB-DEMO1',
    customer: '01811000001',
    vehicle: 'DHAKA METRO-HA 11-0001',
    vehicleType: 'BIKE',
    from: P.dhanmondi,
    to: P.motijheel,
    km: 6.2,
    status: 'COMPLETED',
    daysAgo: 3,
    stars: 5,
  },
  {
    code: 'RB-DEMO2',
    customer: '01811000002',
    vehicle: 'DHAKA METRO-GA 11-0002',
    vehicleType: 'CAR',
    from: P.banani,
    to: P.dhanmondi,
    km: 8.5,
    status: 'COMPLETED',
    daysAgo: 2,
    stars: 4,
    online: true,
  },
  {
    code: 'RB-DEMO3',
    customer: '01811000003',
    vehicle: 'DHAKA METRO-NA 11-0003',
    vehicleType: 'PICKUP',
    from: P.mirpur,
    to: P.savar,
    km: 18,
    status: 'COMPLETED',
    daysAgo: 1,
    stars: 5,
    note: 'বাসার ফার্নিচার',
  },
  {
    code: 'RB-DEMO4',
    customer: '01811000001',
    vehicle: 'DHAKA METRO-CHA 11-0005',
    vehicleType: 'MICROBUS',
    from: P.motijheel,
    to: P.gazipur,
    km: 35,
    status: 'COMPLETED',
    daysAgo: 5,
    stars: 4,
    roundTrip: true,
    note: 'পরিবার নিয়ে আপ-ডাউন',
  },
  {
    code: 'RB-DEMO5',
    customer: '01811000002',
    vehicleType: 'CAR',
    from: P.dhanmondi,
    to: P.banani,
    km: 9,
    status: 'CANCELLED',
    daysAgo: 4,
  },
  // Running trip (live tracking)
  {
    code: 'RB-DEMO6',
    customer: '01811000002',
    vehicle: 'DHAKA METRO-TA 11-0004',
    vehicleType: 'TRUCK',
    from: P.savar,
    to: P.motijheel,
    km: 30,
    status: 'IN_PROGRESS',
    daysAgo: 0,
    note: 'গার্মেন্টস মাল, ৪ টন',
  },
  // Open bookings drivers can see and take
  {
    code: 'RB-DEMO7',
    customer: '01811000001',
    vehicleType: 'BIKE',
    from: P.mirpur,
    to: P.banani,
    km: 5.5,
    status: 'REQUESTED',
    daysAgo: 0,
  },
  {
    code: 'RB-DEMO8',
    customer: '01811000003',
    vehicleType: 'PICKUP',
    from: P.dhanmondi,
    to: P.mirpur,
    km: 9,
    status: 'REQUESTED',
    daysAgo: 0,
    note: 'ফ্রিজ আর খাট',
  },
  // Long routes: bidding inside the admin min/max
  {
    code: 'RB-DEMO9',
    customer: '01811000003',
    vehicleType: 'TRUCK',
    from: P.motijheel,
    to: P.ctg,
    km: 250,
    status: 'BIDDING',
    daysAgo: 0,
    bidding: true,
    note: 'চট্টগ্রাম পোর্টে মাল',
  },
  {
    code: 'RB-DEMOA',
    customer: '01811000001',
    vehicleType: 'MICROBUS',
    from: P.banani,
    to: P.sylhet,
    km: 240,
    status: 'BIDDING',
    daysAgo: 0,
    bidding: true,
    note: 'সিলেট ট্যুর, ১০ জন',
  },
];

const DEMO_PHONES = users.map((u) => bd(u.phone));

async function remove() {
  const demoUsers = await prisma.user.findMany({
    where: { phone: { in: DEMO_PHONES } },
    select: { id: true },
  });
  const ids = demoUsers.map((u) => u.id);
  const tripWhere = { OR: [{ customerId: { in: ids } }, { driverId: { in: ids } }] };
  const tripIds = (await prisma.trip.findMany({ where: tripWhere, select: { id: true } })).map(
    (t) => t.id,
  );
  await prisma.$transaction([
    prisma.transaction.deleteMany({
      where: { OR: [{ tripId: { in: tripIds } }, { wallet: { userId: { in: ids } } }] },
    }),
    prisma.payment.deleteMany({
      where: { OR: [{ tripId: { in: tripIds } }, { userId: { in: ids } }] },
    }),
    prisma.trip.deleteMany({ where: { id: { in: tripIds } } }), // ratings, bids cascade
    prisma.bid.deleteMany({ where: { bidderId: { in: ids } } }),
    prisma.rating.deleteMany({ where: { OR: [{ fromId: { in: ids } }, { toId: { in: ids } }] } }),
    prisma.vehicle.deleteMany({ where: { ownerId: { in: ids } } }),
    prisma.user.updateMany({ where: { id: { in: ids } }, data: { fleetOwnerId: null } }),
    prisma.user.deleteMany({ where: { id: { in: ids } } }),
  ]);
  console.log(`Removed ${ids.length} demo accounts and ${tripIds.length} demo trips`);
}

async function add() {
  const roleIds = new Map((await prisma.role.findMany()).map((r) => [r.name, r.id]));
  if (roleIds.size === 0) throw new Error('No roles found. Run `prisma:seed` first.');
  const passwordHash = await hashPassword(PASSWORD);

  const ids = new Map<string, string>();
  // Owners before their drivers, so fleetOwnerId can point at them.
  for (const u of [...users].sort((a, b) => Number(!!a.fleetOwner) - Number(!!b.fleetOwner))) {
    const data = {
      name: u.name,
      status: 'ACTIVE' as const,
      passwordHash,
      nidNumber: u.nid ?? null,
      licenseNumber: u.license ?? null,
      fleetOwnerId: u.fleetOwner ? ids.get(u.fleetOwner)! : null,
    };
    const user = await prisma.user.upsert({
      where: { phone: bd(u.phone) },
      update: data,
      create: { phone: bd(u.phone), ...data },
    });
    ids.set(u.phone, user.id);
    for (const role of u.roles) {
      const roleId = roleIds.get(role)!;
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId } },
        update: {},
        create: { userId: user.id, roleId },
      });
    }
    if (!u.roles.includes('CUSTOMER') && !u.fleetOwner) {
      await prisma.wallet.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id },
      });
    }
  }

  const vehicleIds = new Map<string, { id: string; driverId: string; ownerId: string }>();
  for (const v of vehicles) {
    const data = {
      type: v.type,
      status: 'ACTIVE' as const,
      brand: v.brand,
      model: v.model,
      color: v.color,
      seats: v.seats ?? null,
      capacityKg: v.capacityKg ?? null,
      ownerId: ids.get(v.owner)!,
      driverId: ids.get(v.driver)!,
      isOnline: true,
      lat: v.at[0],
      lng: v.at[1],
      locationAt: new Date(),
    };
    const row = await prisma.vehicle.upsert({
      where: { registrationNumber: v.reg },
      update: data,
      create: { registrationNumber: v.reg, photoUrls: [], paperUrls: [], ...data },
    });
    await prisma.$executeRaw`
      UPDATE "Vehicle"
      SET location = ST_SetSRID(ST_MakePoint(${v.at[1]}, ${v.at[0]}), 4326)::geography
      WHERE id = ${row.id}`;
    vehicleIds.set(v.reg, { id: row.id, driverId: data.driverId, ownerId: data.ownerId });
  }

  let created = 0;
  for (const t of trips) {
    if (await prisma.trip.findUnique({ where: { code: t.code } })) continue;
    const fare = await prisma.fare.findFirst({
      where: { vehicleType: t.vehicleType, fromArea: null, pricingMode: 'FIXED' },
    });
    if (!fare) throw new Error(`No fare for ${t.vehicleType}. Run \`prisma:seed\` first.`);
    const tripType = t.roundTrip ? 'ROUND_TRIP' : 'ONE_WAY';
    const estimated = calculateFixedFare(fare, t.km, tripType);
    const range = t.bidding ? suggestedBidRange(fare, t.km, tripType) : null;
    const v = t.vehicle ? vehicleIds.get(t.vehicle)! : null;
    const at = new Date(Date.now() - t.daysAgo * 86_400_000 - 2 * 3_600_000);
    const later = (min: number) => new Date(at.getTime() + min * 60_000);
    const done = t.status === 'COMPLETED';
    const hasDriver = !!v && t.status !== 'CANCELLED';
    const commission = done ? calculateCommission(estimated, Number(fare.commissionPct)) : 0;

    const trip = await prisma.trip.create({
      data: {
        code: t.code,
        type: tripType,
        vehicleType: t.vehicleType,
        pricingMode: t.bidding ? 'BIDDING' : 'FIXED',
        status: t.status,
        customerId: ids.get(t.customer)!,
        driverId: hasDriver ? v.driverId : null,
        vehicleId: hasDriver ? v.id : null,
        fareId: fare.id,
        pickupAddress: t.from.address,
        pickupLat: t.from.lat,
        pickupLng: t.from.lng,
        dropAddress: t.to.address,
        dropLat: t.to.lat,
        dropLng: t.to.lng,
        distanceKm: t.km,
        fromArea: t.from.area,
        toArea: t.to.area,
        note: t.note ?? null,
        waitHours: t.roundTrip ? 3 : null,
        source: 'demo',
        estimatedFare: estimated,
        minBid: range?.min ?? null,
        maxBid: range?.max ?? null,
        finalFare: hasDriver ? estimated : null,
        commission,
        paymentMethod: t.online ? 'ONLINE' : 'CASH',
        paymentStatus: done ? 'PAID' : 'UNPAID',
        createdAt: at,
        acceptedAt: hasDriver ? later(2) : null,
        arrivedAt: hasDriver ? later(12) : null,
        startedAt: hasDriver ? later(15) : null,
        completedAt: done ? later(60) : null,
        cancelledAt: t.status === 'CANCELLED' ? later(5) : null,
        cancelReason: t.status === 'CANCELLED' ? 'প্ল্যান বদলেছে' : null,
      },
    });
    created++;

    if (done && v) {
      // Same money rule as settlement: the vehicle owner's wallet.
      const wallet = await prisma.wallet.upsert({
        where: { userId: v.ownerId },
        update: {},
        create: { userId: v.ownerId },
      });
      const moves = t.online
        ? [
            { type: 'TRIP_EARNING' as const, amount: estimated, method: 'bkash' },
            { type: 'COMMISSION' as const, amount: -commission, method: 'system' },
          ]
        : [{ type: 'COMMISSION' as const, amount: -commission, method: 'cash' }];
      let balance = wallet.balance;
      for (const m of moves) {
        balance += m.amount;
        await prisma.transaction.create({
          data: {
            walletId: wallet.id,
            tripId: trip.id,
            type: m.type,
            status: 'SUCCESS',
            amount: m.amount,
            balanceAfter: balance,
            method: m.method,
            createdAt: later(61),
          },
        });
      }
      await prisma.wallet.update({ where: { id: wallet.id }, data: { balance } });

      if (t.stars) {
        await prisma.rating.create({
          data: {
            tripId: trip.id,
            fromId: trip.customerId,
            toId: v.driverId,
            stars: t.stars,
            comment: 'ভালো সার্ভিস',
          },
        });
        const agg = await prisma.rating.aggregate({
          where: { toId: v.driverId },
          _avg: { stars: true },
          _count: true,
        });
        await prisma.user.update({
          where: { id: v.driverId },
          data: { ratingAvg: agg._avg.stars ?? 0, ratingCount: agg._count },
        });
      }
    }

    // Two bids on each long route, from owners/drivers with the right vehicle type.
    if (t.bidding && range) {
      const bidders = vehicles
        .filter((x) => x.type === t.vehicleType)
        .map((x) => vehicleIds.get(x.reg)!);
      const amounts = [range.max, Math.round((range.min + range.max) / 2 / 100) * 100];
      for (const [i, b] of bidders.entries()) {
        await prisma.bid.create({
          data: {
            tripId: trip.id,
            bidderId: b.driverId,
            vehicleId: b.id,
            amount: amounts[i % amounts.length],
            message: 'নতুন গাড়ি, অভিজ্ঞ ড্রাইভার',
          },
        });
      }
    }
  }

  console.log(
    `Demo data ready: ${users.length} accounts, ${vehicles.length} vehicles, ${created} new trips.`,
  );
  console.log(`Password for every demo account: ${PASSWORD}`);
  for (const u of users) console.log(`  ${u.phone}  ${u.roles.join('+').padEnd(12)} ${u.name}`);
}

(process.argv.includes('--remove') ? remove() : add())
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
