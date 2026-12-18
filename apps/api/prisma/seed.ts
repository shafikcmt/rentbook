/**
 * Seed roles, default fares and a super admin.
 * Run: pnpm --filter @rentbook/api prisma:seed
 * Fares are starting values only; the super admin changes them from the admin panel.
 */
import { config } from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, RoleName, VehicleType } from '../src/generated/prisma/client';

config({ path: '../../.env', quiet: true });

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const tk = (taka: number) => taka * 100; // BDT -> poisha

async function main() {
  for (const name of Object.values(RoleName)) {
    await prisma.role.upsert({ where: { name }, update: {}, create: { name } });
  }

  const fares: Array<{
    vehicleType: VehicleType;
    baseFare: number;
    perKm: number;
    minFare: number;
    maxFare: number;
    waitingPerHour: number;
    commissionPct: number;
  }> = [
    {
      vehicleType: 'BIKE',
      baseFare: tk(30),
      perKm: tk(15),
      minFare: tk(50),
      maxFare: tk(1500),
      waitingPerHour: tk(60),
      commissionPct: 10,
    },
    {
      vehicleType: 'CAR',
      baseFare: tk(80),
      perKm: tk(35),
      minFare: tk(200),
      maxFare: tk(12000),
      waitingPerHour: tk(200),
      commissionPct: 12,
    },
    {
      vehicleType: 'MICROBUS',
      baseFare: tk(120),
      perKm: tk(45),
      minFare: tk(400),
      maxFare: tk(15000),
      waitingPerHour: tk(250),
      commissionPct: 12,
    },
    {
      vehicleType: 'PICKUP',
      baseFare: tk(250),
      perKm: tk(50),
      minFare: tk(600),
      maxFare: tk(20000),
      waitingPerHour: tk(250),
      commissionPct: 12,
    },
    {
      vehicleType: 'TRUCK',
      baseFare: tk(600),
      perKm: tk(80),
      minFare: tk(1500),
      maxFare: tk(40000),
      waitingPerHour: tk(400),
      commissionPct: 12,
    },
  ];

  for (const fare of fares) {
    const exists = await prisma.fare.findFirst({
      where: { vehicleType: fare.vehicleType, fromArea: null, pricingMode: 'FIXED' },
    });
    if (!exists) await prisma.fare.create({ data: { ...fare, freeWaitMinutes: 30 } });
  }

  const superAdminRole = await prisma.role.findUniqueOrThrow({ where: { name: 'SUPER_ADMIN' } });
  // Set SUPER_ADMIN_PHONE (e.g. 01712345678) to your own number before seeding production.
  const local = (process.env.SUPER_ADMIN_PHONE ?? '01700000000').replace(/\D/g, '').slice(-10);
  const adminPhone = `+880${local}`;
  await prisma.user.upsert({
    where: { phone: adminPhone },
    update: {},
    create: {
      phone: adminPhone,
      name: 'Super Admin',
      status: 'ACTIVE',
      roles: { create: { roleId: superAdminRole.id } },
    },
  });

  console.log('Seed complete');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
