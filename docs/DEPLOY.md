# Deploying RentBook (Phase 1)

The simplest setup that is cheap and easy to run:

| Part                                | Where                                   | Approx. cost  |
| ----------------------------------- | --------------------------------------- | ------------- |
| API + Postgres/PostGIS + Redis      | One VPS (2 vCPU / 4 GB), Docker Compose | $10–20/month  |
| Website, admin panel, partner panel | Vercel (three projects from one repo)   | Free to start |
| Domain                              | e.g. `rentbook.com.bd` (+ subdomains)   | ~৳1,500/year  |

Suggested domains: `rentbook.com.bd` (website), `admin.rentbook.com.bd`, `partner.rentbook.com.bd`, `api.rentbook.com.bd`.

## 1. API server (VPS)

```bash
# On a fresh Ubuntu server with Docker installed
git clone https://github.com/shafikcmt/rentbook.git && cd rentbook
cp .env.example deploy/.env
nano deploy/.env        # fill in the values from the table below
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env up -d --build

# First time only: roles, default fares and your super admin
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env exec api npx prisma db seed
```

Point the DNS `A` record of `api.…` to the server. Caddy gets the HTTPS certificate automatically.
Migrations run on every start (`prisma migrate deploy`). Uploads (NID, licence, vehicle photos) live in the `uploads` volume: back it up together with the database.

Backups (daily cron):

```bash
docker compose -f deploy/docker-compose.prod.yml exec -T db pg_dump -U rentbook rentbook | gzip > backup-$(date +%F).sql.gz
```

## 2. Web apps (Vercel)

Create three Vercel projects from the same repo, each with **Root Directory** set to `apps/web`, `apps/admin` and `apps/partner`. Vercel detects Turborepo and pnpm by itself.

Environment variables for all three:

```
NEXT_PUBLIC_API_URL=https://api.rentbook.com.bd
NEXT_PUBLIC_SOCKET_URL=https://api.rentbook.com.bd
NEXT_PUBLIC_SITE_URL=https://rentbook.com.bd
NEXT_PUBLIC_WEB_URL=https://rentbook.com.bd
NEXT_PUBLIC_PARTNER_URL=https://partner.rentbook.com.bd
```

## 3. API environment (`deploy/.env`)

| Variable                                                                                                                               | What to put                                                                                           |
| -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `API_DOMAIN`                                                                                                                           | `api.rentbook.com.bd`                                                                                 |
| `POSTGRES_PASSWORD`                                                                                                                    | A long random password                                                                                |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`                                                                                              | Two different long random strings (`openssl rand -hex 32`)                                            |
| `API_PUBLIC_URL`                                                                                                                       | `https://api.rentbook.com.bd`                                                                         |
| `WEB_URL`                                                                                                                              | `https://rentbook.com.bd`                                                                             |
| `PARTNER_URL`                                                                                                                          | `https://partner.rentbook.com.bd`                                                                     |
| `CORS_ORIGINS`                                                                                                                         | The three website URLs, comma separated                                                               |
| `SUPER_ADMIN_PHONE`                                                                                                                    | Your phone number (used by the seed)                                                                  |
| `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_SENDER_ID`                                                                                         | `bulksmsbd` + your key and sender ID (or `http` + `SMS_HTTP_URL`)                                     |
| `BKASH_APP_KEY`, `BKASH_APP_SECRET`, `BKASH_USERNAME`, `BKASH_PASSWORD`, `BKASH_BASE_URL`                                              | From the bKash merchant (tokenized checkout) account; live base URL from bKash                        |
| `NAGAD_MERCHANT_ID`, `NAGAD_MERCHANT_NUMBER`, `NAGAD_PG_PUBLIC_KEY`, `NAGAD_MERCHANT_PRIVATE_KEY`, `NAGAD_BASE_URL`, `NAGAD_SERVER_IP` | From the Nagad merchant account (keys as PEM text with `\n`); the VPS IP must be whitelisted by Nagad |
| `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_BASE_URL`                                                              | SSLCommerz store for card payments; live URL `https://securepay.sslcommerz.com`                       |
| `BARIKOI_API_KEY` (optional)                                                                                                           | Address autocomplete for Bangladesh                                                                   |
| `GOOGLE_MAPS_API_KEY` (optional)                                                                                                       | Exact road distance (Distance Matrix API)                                                             |
| `EXPO_ACCESS_TOKEN` (optional)                                                                                                         | Expo push access token (expo.dev → Access tokens) if push security is enabled                         |

> ⚠️ Never go live with `SMS_PROVIDER=console`: it shows the OTP on screen and is for testing only.

## 4. Ads & analytics

Everything is set from **Admin → Settings** (no redeploy needed): GTM container ID, GA4, Google Ads ID + lead label, Meta Pixel ID, Conversions API token (+ test event code), Microsoft Clarity, TikTok pixel, search-console verification codes, support and WhatsApp numbers.

Events sent from the website (as GTM `dataLayer` events, and to Meta Pixel + Conversions API with the same `event_id`, so Meta counts each one once):

| Moment                          | GA4 / dataLayer  | Meta                   |
| ------------------------------- | ---------------- | ---------------------- |
| Vehicle or district page viewed | `view_item`      | `ViewContent`          |
| Fare shown                      | `begin_checkout` | `InitiateCheckout`     |
| Booking placed                  | `generate_lead`  | `Lead`                 |
| New account                     | `sign_up`        | `CompleteRegistration` |
| Phone given, Call / WhatsApp    | `contact`        | `Contact`              |
| Trip completed                  | `purchase`       | `Purchase` (server)    |

Tracking scripts load only on the public website, never in the admin or partner panels.

## 5. Go-live checklist

- [ ] Real SMS provider set, OTP arrives on a real phone
- [ ] Super admin phone seeded, log in to the admin panel
- [ ] Fares checked in Admin → Fares
- [ ] bKash live credentials, test one due payment from the partner panel
- [ ] Nagad and SSLCommerz live credentials (or leave empty to hide nothing: mock pages are for testing only), test one trip payment each
- [ ] Safety phone set in Admin → Settings (`safety_phone`), test the SOS button once
- [ ] Driver app: allow location "all the time" on a real phone and check the map keeps moving with the app closed
- [ ] Pixel/GTM IDs in Admin → Settings, test with Meta "Test events" and GTM preview
- [ ] Database + uploads backup cron

## 6. Mobile apps (Expo EAS)

1. Create a free Expo account, then in each app folder run `npx eas-cli init` once. It writes the project ID; put it in `app.json` → `extra.eas.projectId` (push notifications need it).
2. Set the app env in `eas.json` or the Expo dashboard: `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_WEB_URL`, `EXPO_PUBLIC_PARTNER_URL` (production URLs).
3. Android push: upload the FCM V1 service-account key in Expo → Credentials (one-time).
4. Build: `npx eas-cli build -p android --profile production` (AAB for Play Store) or `--profile preview` for an APK to share for testing.
5. Publish on Google Play (developer account, one-time USD 25). The customer app is `bd.rentbook.app`, the driver app `bd.rentbook.partner` (change in `app.json` before the first build if you want other IDs).
6. Map tiles: the free OpenStreetMap tiles are fine for testing. For production traffic set `NEXT_PUBLIC_MAP_TILE_URL` (web) to a tile provider such as Barikoi, MapTiler or Stadia.
