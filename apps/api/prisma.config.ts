import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// Load the monorepo root .env first, then an optional app-level .env.
config({ path: '../../.env', quiet: true });
config({ quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Fallback keeps `prisma generate` working in CI where no database exists.
    url: process.env.DATABASE_URL ?? 'postgresql://rentbook:rentbook@localhost:5432/rentbook',
  },
});
