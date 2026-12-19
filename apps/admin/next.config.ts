import path from 'node:path';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  // Self-contained server bundle for the Docker image (deploy/Dockerfile).
  // `next build` runs inside the app folder, so the monorepo root is two levels up.
  output: 'standalone',
  outputFileTracingRoot: path.resolve(process.cwd(), '../..'),
  transpilePackages: ['@rentbook/ui'],
  images: { unoptimized: true },
};

export default withNextIntl(nextConfig);
