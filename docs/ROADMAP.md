# RentBook roadmap

Goal: launch a simple, friendly booking service fast, test demand with Facebook ads, then grow feature by feature.
Every phase follows the design rules in [CLAUDE.md](../CLAUDE.md): easy, modern, Bangla first, nothing complicated.

## Phase 0: Foundation ✅

- Turborepo monorepo with API, website, admin panel, partner panel, customer app and driver app
- Shared packages: design system (`ui`), business rules (`types`), translations (`i18n`), configs
- Prisma schema: users & roles, vehicles, fares, trips, bids, wallets, transactions (PostGIS ready)
- Default fare seed, Docker for Postgres/Redis, GitHub Actions CI

## Phase 1: MVP for Facebook-ad testing ✅

Built: everything below, plus GTM / GA4 / Google Ads / Clarity / TikTok tags and SEO verification set from Admin → Settings. Deploy steps and the credentials list are in [DEPLOY.md](DEPLOY.md). SMS, bKash and maps run in built-in test mode until their keys are added.

The smallest product a real customer and a real driver can use end to end. Launch the **website first** (ads land there), mobile apps follow as soon as the web flow works.

**Customer (website, mobile web first)**

1. Phone + OTP login (one account for web and app). No passwords.
2. Booking form: pickup, drop, vehicle type, now or scheduled, one-way or up-down.
3. Instant fare for short trips (admin fare table). Long routes show "get bids".
4. Pick a bid for long routes (shows driver name, rating, vehicle, price).
5. My trips: status timeline, driver phone (call button), cancel before pickup.
6. Pay cash (Phase 1). Receipt on screen + SMS.

**Owner / driver (partner panel, mobile-friendly)**

1. Sign up with phone OTP, upload NID, licence and vehicle papers/photos.
2. Wait for admin approval, then go online.
3. See nearby open requests, accept fixed-fare trips, bid on long routes (only inside the admin min/max).
4. Update trip status: arriving → started → waiting → completed.
5. Wallet: see commission dues, pay with bKash, auto-block when over the limit.

**Super admin**

1. Dashboard: today's trips, online drivers, commission, pending approvals.
2. Approve or reject drivers and vehicles.
3. Fare table editor: base, per-km, min, max, waiting/hour, commission per vehicle type and per route.
4. Trips list with filters and manual assign/cancel.
5. Wallets: dues, block/unblock, manual adjustment.

**Growth & tracking for ads**

- Landing pages per vehicle type and per district (SEO + ad targeting), Bangla first.
- Facebook Pixel + Conversions API events: `ViewContent`, `Lead` (booking form filled), `Purchase` (trip completed).
- "Call / WhatsApp us" fallback button for people who don't finish the form.
- Simple referral code for first-ride discount.

**Tech tasks**

- Auth module (OTP via SMS gateway, JWT access + refresh, role guards)
- Trips, bids, vehicles, wallet, transactions modules + DTO validation
- Socket.io events for trip status and new bids
- Google Maps / Barikoi address autocomplete + distance
- Deploy: everything on one VPS with Docker Compose + nginx, auto-deployed on every push to `main` by a self-hosted GitHub Actions runner ([DEPLOY.md](DEPLOY.md)). Sentry moves to Phase 2.

**Done when:** a customer from a Facebook ad can book, a verified driver can accept or bid, the trip completes with cash, the commission hits the driver wallet, and the admin sees it all.

## Phase 2: Mobile apps & online payment ✅

- ✅ Customer and driver Expo apps (`apps/customer-app`, `apps/driver-app`) sharing `packages/mobile`: OTP login, booking, trips, bids, live trip, wallet, support, bn/en
- ✅ Live driver location on a map (web, partner panel and apps), sent every ~10 s while online
- ✅ Push notifications (Expo push): new nearby requests, bids, trip status, payment, reminders
- ✅ bKash online payment for trips through the merchant account; driver wallet gets fare − commission automatically; "cash received" fallback
- ✅ Ratings both ways (1–5 stars + comment), shown on cards and in admin
- ✅ Simple support tickets (customer/driver ↔ admin inbox)
- ✅ Scheduled bookings with a push + SMS reminder 1 hour before
- ⏳ Needs accounts before publishing: Expo/EAS project ID, Google Play developer account (see [DEPLOY.md](DEPLOY.md#6-mobile-apps-expo-eas))
- ✅ Done in Phase 3: Nagad / card, background location when the app is closed, in-app chat

## Phase 3: Scale & trust ✅

- ✅ Nagad and card (SSLCommerz) next to bKash for trip payments and driver dues; every gateway has a test (mock) page until keys are set
- ✅ Driver location keeps going when the app is closed (Android foreground service / iOS background mode), stops when the driver goes offline
- ✅ In-app customer ↔ driver chat with quick replies, unread counts and push; admin can read a trip's chat
- ✅ Smart matching: nearest vehicles first (PostGIS), first wave of 5 drivers then everyone after 45 s; "X vehicles nearby · arrives in ~Y min" before booking; driver sees how far the pickup is
- ✅ Surge-free fair pricing: same fare at rush hour and in rain; bids marked good / fair / above usual against the typical price on that route
- ✅ Admin → Routes: popular bidding routes with the median accepted bid, one click turns a route into a fixed fare
- ✅ Business accounts: company applies, admin approves and sets a bill limit, team members book on a monthly bill, monthly statement + mark paid
- ✅ Driver payouts to bKash / Nagad (min ৳100), admin payout queue; earnings report (today / 7 / 30 days) with CSV download; printable trip receipts
- ✅ Admin analytics: trips, revenue, commission, new users, cancellations per day, by vehicle and payment method
- ✅ Fraud checks: start / complete far from the pin, impossible speed, many cancels or releases → flags for admin; too many customer cancels pause booking for a day
- ✅ Safety: SOS button (call 999 or alert the RentBook team + emergency contact by SMS), live trip sharing link for family (`/share/<token>`), admin safety inbox
- ⏳ Needs accounts before going live: Nagad merchant + keys, SSLCommerz store, see [DEPLOY.md](DEPLOY.md#3-api-environment-deployenv)

## Differentiators (what makes RentBook different)

Kept simple on purpose, each one is a small feature:

1. **Capped bidding:** customers get the choice of bidding, but prices always stay inside the admin min/max. No haggling shock.
2. **Transparent waiting charge** for up-down car rent, shown before booking.
3. **Built for districts and towns** that big apps skip, with Bangla-first screens and a call/WhatsApp fallback.
4. **One app for people and goods:** bike to truck in the same flow.
5. **Fair driver wallet:** cash trips allowed, dues paid with bKash, clear limit, no surprise deductions.
