import { configure } from '@rentbook/mobile';

// EXPO_PUBLIC_* values are inlined at build time (see .env.example).
configure({
  app: 'customer',
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000',
  webUrl: process.env.EXPO_PUBLIC_WEB_URL ?? 'http://localhost:3000',
  partnerUrl: process.env.EXPO_PUBLIC_PARTNER_URL ?? 'http://localhost:3002',
});
