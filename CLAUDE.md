# CLAUDE.md

Guidance for Claude Code (and humans) working in this repository.

**New here? Read [docs/HANDOVER.md](docs/HANDOVER.md) first**: current state, how the owner works (answer in simple Bangla), decisions already made, what is pending and known traps. Every PR so far is in [docs/history/WORK-LOG.md](docs/history/WORK-LOG.md) and the owner's requests are in [docs/history/CHAT-HISTORY.bn.md](docs/history/CHAT-HISTORY.bn.md). When you finish a task, update those files in the same PR. The repo is public: no secrets, real phone numbers or client details.

## What RentBook is

RentBook is an on-demand transport booking platform for Bangladesh: **bike, car, microbus, pickup and truck**.
Think Lalamove / Truck Lagbe / Uber, built for the districts and towns where those apps don't operate.

One account works everywhere: the same user logs in on the website and in the mobile apps.

| Surface                     | App                                 | Who uses it                         |
| --------------------------- | ----------------------------------- | ----------------------------------- |
| Marketing + booking website | `apps/web` (Next.js, port 3000)     | Customers, SEO, Facebook-ad traffic |
| Super admin panel           | `apps/admin` (Next.js, port 3001)   | Super admin / admins                |
| Owner / driver panel        | `apps/partner` (Next.js, port 3002) | Vehicle owners and drivers          |
| Customer mobile app         | `apps/customer-app` (Expo)          | Customers                           |
| Driver mobile app           | `apps/driver-app` (Expo)            | Drivers / owners                    |
| Backend API                 | `apps/api` (NestJS, port 4000)      | Every app above                     |

## Product & design rules (permanent, from the owner)

These come straight from the project owner. Follow them in every screen and feature.

1. **User-friendly first.** Every portal (customer, super admin, owner/driver) must be very easy to use, smart and modern.
2. **Easy functionality only.** Prefer the simplest flow that works. No hard or complex features. If a feature needs a manual to explain, simplify it.
3. **Easy tracking and management.** Customers, admins and owners/drivers must see their trips, money and status at a glance.
4. **Follow industry rules.** Keep the systematic rules that Uber, Lalamove and Truck Lagbe already use (verification, ratings, cancellation, live tracking, receipts), but **add a few features that make RentBook different** (see "Differentiators" in `docs/ROADMAP.md`).
5. **Bangla first.** Bangla (`bn`) is the default language; English (`en`) is the second. Every user-facing string goes through i18n (`packages/i18n`), never hard-coded.
6. **Mobile first.** Most users are on Android phones with slow networks. Keep pages light, big touch targets (≥ 44px), clear contrast.
7. **Ship in phases.** Phase 1 is a usable MVP good enough to start Facebook-ad testing. Don't build Phase 2+ features early.

## Business rules

- **Fares are controlled by the admin.** Admin sets base fare, per-km, min fare, max fare, waiting charge and commission per vehicle type (and optionally per route) in the `Fare` table.
- **Short trips: fixed fare.** Fare = base + per-km × distance, never below `minFare`.
- **Long routes (e.g. Dhaka–Chattogram, Dhaka–Sylhet): bidding.** Owners/drivers bid, but **only within the admin min/max** (`isBidWithinRange` in `packages/types`). Customers pick a bid. Later these routes can move to fixed fares.
- **Car rent up-down (round) trips: waiting charge per started hour** after the free waiting minutes (`calculateWaitingCharge`).
- **Commission, online payment:** collected through the merchant account; the driver's share is credited to their wallet minus commission.
- **Commission, cash payment:** the commission is debited from the driver's wallet, so the wallet can go **negative**. The driver pays dues with bKash. When `balance < -negativeLimit` the account is **blocked** from new trips until paid (`isWalletOverLimit`).
- **How far drivers see bookings** is set by the admin: `driver_fixed_km` and `driver_bid_km` in `Setting`. Never hard-code it.
- **Money is always an integer in poisha** (1 BDT = 100 poisha). Never use floats for money. Format with `formatTaka`.

## Architecture

```
rentbook/
├── apps/
│   ├── api/            NestJS 12 + Prisma 7 + PostgreSQL/PostGIS + Redis + Socket.io
│   ├── web/            Next.js 16 marketing + booking site (next-intl, Tailwind 4, shadcn/ui)
│   ├── admin/          Next.js 16 super admin panel
│   ├── partner/        Next.js 16 owner/driver panel
│   ├── customer-app/   Expo SDK 58 (expo-router) customer app
│   └── driver-app/     Expo SDK 58 (expo-router) driver app
├── packages/
│   ├── config/         Shared tsconfig bases + ESLint flat configs
│   ├── types/          Shared enums + pure business rules (fare, bid range, wallet limit)
│   ├── i18n/           bn/en messages shared by web and mobile
│   ├── mobile/         Shared Expo code: API client, auth, i18n hook, UI kit, map, push, support
│   └── ui/             Shared React components (shadcn/ui style) + Tailwind design tokens
├── docs/               HANDOVER (start here), ROADMAP, DEPLOY, history/ (work log + chat)
├── docker-compose.yml  Postgres+PostGIS and Redis for local dev
└── turbo.json          Turborepo pipeline
```

- **API** (`apps/api`): REST under `/api/v1`, `GET /health` for checks. Real-time trip updates, bids and driver locations go through the Socket.io gateway (`src/realtime`), one room per trip (`trip:<id>`). Redis is for sockets, caching, OTP and rate limits. Prisma client is generated to `src/generated/prisma` (git-ignored) with the `pg` driver adapter.
- **Geo**: `Vehicle.location` is a PostGIS `geography(Point, 4326)` column. Use `$queryRaw` with `ST_DWithin` / `ST_Distance` for "nearby vehicles". Trip pickup/drop keep plain lat/lng floats.
- **Web apps**: App Router, every route under `src/app/[locale]/`. Locale routing via `next-intl` (`src/proxy.ts`, Next 16's replacement for middleware). Shared components come from `@rentbook/ui`; styles import `@rentbook/ui/styles.css`.
- **Mobile apps**: expo-router. Shared code lives in `packages/mobile` (`@rentbook/mobile`, TS source): `api()` with token refresh, `AuthProvider`, `I18nProvider`/`useI18n()` (bn default), `useApi` polling hooks, UI kit (`Button`, `Card`, `Sheet`, …) mirroring the web tokens, `TripMap` (Leaflet in a WebView), push registration and `SupportCenter`. Each app's `src/setup.ts` calls `configure()` from `EXPO_PUBLIC_*` env. Install native packages with the versions in `expo/bundledNativeModules.json`.
- **Address search** (`apps/api/src/places`): the shared offline list (`packages/types/src/{place-search,upazilas}.ts`) plus server-only bazars and post offices answer first; `BarikoiService` is called only when they have no clear match, counts every call in `MapApiUsage` and stops at the monthly limit (Admin → Map & address). A place marked `approx` asks the customer to move the pin. Keep the source credits in the data files.
- **Phase 2 API modules**: `push` (Expo push tokens), `ratings`, `support`, `reminders` (scheduled-trip reminders), `wallet/settlement.service.ts` (cash vs online commission). Online trip payment is `POST /trips/:id/pay`; the bKash callback lands in `payments`.
- **Phase 3 API modules**: `chat` (trip chat, socket event `trip:message`), `safety` (SOS, emergency contact, share links at public `GET /share/:token`, fraud flags in `fraud.service.ts`), `business` (company accounts, `INVOICE` payment method, monthly statements), `insights` (route fare suggestions, admin analytics). Payment gateways live in `payments/` behind one `PaymentGatewayClient` interface (`bkash`, `nagad`, `card` = SSLCommerz); each falls back to a mock page when its keys are empty. Matching, payout, fraud and billing rules are pure functions in `packages/types/src/scale.ts`.
- **SMS** (`src/sms`): the gateway (BulkSMSBD-style API URL, sender ID, phone format, encrypted API key, rate per part) is set in Admin → SMS, with `.env` as fallback and `console` test mode last. Every SMS goes through `SmsService.send(phone, text, purpose)` and is saved in `SmsLog` with parts and cost (`smsParts`/`smsCost` in `packages/types/src/sms.ts`). `SmsRecharge` records money put back into the shared SMS account, so the admin sees what is still owed.
- **Fleet owners** (`partner/fleet.service.ts`, `GET /partner/fleet`): an owner invites drivers by mobile (`User.fleetOwnerId`), picks who drives each vehicle (`Vehicle.driverId`) and sees trips/earnings per vehicle and driver. Settlement always pays and charges the **vehicle owner's** wallet, so fleet commission hits the owner. Admins can add an already-approved driver + vehicle from the panel (`POST /admin/partners`) for field sign-ups; the driver logs in later with OTP.
- **Driver background location**: `apps/driver-app/src/location.ts` defines an `expo-task-manager` task; with "allow all the time" it runs as a foreground service while the driver is online, otherwise it falls back to updates while the app is open.
- **Deploy**: one VPS, Docker Compose (`deploy/docker-compose.prod.yml`, `deploy/Dockerfile`) published by a Cloudflare Tunnel (`cloudflared` service, no host ports). Every push to `main` deploys via `.github/workflows/deploy.yml` on the self-hosted runner (label `rentbook`) after CI passes. Server settings: `/home/deploy/rentbook/.env`. Domains: `rentbook.shafiqul.dev`, `rentbook-admin.`, `rentbook-partner.`, `rentbook-api.shafiqul.dev`. See `docs/DEPLOY.md`.
- **Shared packages**: `types` and `i18n` are compiled with `tsc` to `dist/` (Turbo builds them first via `^build`). `ui` is consumed as TypeScript source (`transpilePackages`).

## Commands

```bash
pnpm install                 # install everything (Node >= 22.12, pnpm 10)
cp .env.example .env         # then fill in values
pnpm db:up                   # start Postgres+PostGIS and Redis (Docker)
pnpm db:migrate              # prisma migrate dev
pnpm --filter @rentbook/api prisma:seed   # roles, default fares, super admin
pnpm --filter @rentbook/api seed:demo     # test customers/owners/drivers/vehicles/trips, password 123456 (-- --remove to delete)

pnpm dev                     # run every app in watch mode
pnpm --filter @rentbook/web dev           # run one app
pnpm --filter @rentbook/customer-app dev  # Expo dev server (scan QR with Expo Go)

pnpm build                   # build all
pnpm lint                    # ESLint all
pnpm typecheck               # TypeScript all
pnpm format                  # Prettier
```

## Coding rules

- TypeScript everywhere, `strict` on. No `any` unless there's a comment explaining why.
- Put business rules that more than one app needs in `packages/types` as **pure functions**, then call them from the API and UIs. The API is the source of truth; UIs only preview.
- Keep Prisma enums in sync with `packages/types/src/enums.ts`.
- Every user-facing string goes in `packages/i18n/src/locales/{en,bn}.ts` (en defines the shape, bn must match).
- Validate API input with `class-validator` DTOs. Never trust amounts sent by clients: recompute fares server-side.
- UI: use `@rentbook/ui` components and the design tokens (`bg-primary`, `text-muted-foreground`, …). No random hex colors in web apps. Phone screens use `BottomNav`, `RouteLine`, `ListSkeleton` and the CSS motion in `packages/ui/src/styles.css` (`stagger`, `animate-rise`); don't add an animation library.
- Prefer small modules: one Nest module per domain (`auth`, `users`, `vehicles`, `fares`, `trips`, `bids`, `wallet`, `payments`).
- Commits: short imperative subject (`Add bid placement endpoint`). Open a PR for every change; CI must be green.
- Don't commit `.env`, generated Prisma client, `.next`, `dist`, `ios/` or `android/` folders.
