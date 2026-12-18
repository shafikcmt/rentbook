# RentBook

On-demand transport booking for Bangladesh: **bike, car, microbus, pickup and truck**.
Fixed fares for short trips, fair bidding for long routes, waiting charge for up-down car rent, and a driver wallet that handles cash commission.

| Website                                 | Admin                                | Partner                                  | Customer app                                       |
| --------------------------------------- | ------------------------------------ | ---------------------------------------- | -------------------------------------------------- |
| ![Website](docs/screenshots/web-bn.png) | ![Admin](docs/screenshots/admin.png) | ![Partner](docs/screenshots/partner.png) | ![Customer app](docs/screenshots/customer-app.png) |

## Stack

- **Monorepo:** Turborepo + pnpm workspaces
- **API:** NestJS, Prisma, PostgreSQL + PostGIS, Redis, Socket.io
- **Web (site, admin, partner):** Next.js, Tailwind CSS v4, shadcn/ui, next-intl
- **Mobile (customer, driver):** Expo (React Native) with expo-router
- **Languages:** বাংলা (default) and English

## Getting started

Requirements: Node.js 22.12+, pnpm 10 (`corepack enable`), Docker.

```bash
pnpm install
cp .env.example .env
pnpm db:up                                   # Postgres+PostGIS and Redis
pnpm db:migrate                              # create tables
pnpm --filter @rentbook/api prisma:seed      # roles, default fares, super admin
pnpm dev                                     # start everything
```

| App           | URL                          |
| ------------- | ---------------------------- |
| Website       | http://localhost:3000        |
| Admin panel   | http://localhost:3001        |
| Partner panel | http://localhost:3002        |
| API           | http://localhost:4000/health |

Dev login: the seed creates a super admin with phone `01700000000`. With `SMS_PROVIDER=console` the OTP is shown on screen. Run `pnpm --filter @rentbook/api smoke` for an end-to-end API check.
| Mobile apps | `pnpm --filter @rentbook/customer-app dev` then scan the QR code with Expo Go |

## Project layout

```
apps/      api · web · admin · partner · customer-app · driver-app
packages/  config · types · i18n · ui
docs/      ROADMAP.md · DEPLOY.md
deploy/    production Docker Compose + Caddy
```

See [CLAUDE.md](CLAUDE.md) for architecture, business rules and coding conventions, [docs/ROADMAP.md](docs/ROADMAP.md) for the phased plan, and [docs/DEPLOY.md](docs/DEPLOY.md) to go live.
