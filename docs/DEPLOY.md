# Deploying RentBook

Everything runs on one Ubuntu VPS as its own Docker Compose project (`rentbook`), published through a **Cloudflare Tunnel**, the same way as the server's other projects. **Every push to `main` deploys itself** once CI is green. Step-by-step in Bangla: [`DEPLOY-VPS.bn.md`](./DEPLOY-VPS.bn.md).

| Part                    | URL                                     | Tunnel target         |
| ----------------------- | --------------------------------------- | --------------------- |
| Booking website         | `https://rentbook.shafiqul.dev`         | `http://web:3000`     |
| Super admin panel       | `https://rentbook-admin.shafiqul.dev`   | `http://admin:3000`   |
| Owner / driver panel    | `https://rentbook-partner.shafiqul.dev` | `http://partner:3000` |
| API + Socket.io         | `https://rentbook-api.shafiqul.dev`     | `http://api:4000`     |
| Postgres/PostGIS, Redis | internal only                           | `db`, `redis`         |

The hostnames are one level under `shafiqul.dev` on purpose: Cloudflare's free certificate covers `*.shafiqul.dev` but not deeper names like `admin.rentbook.shafiqul.dev`.

## 1. How a deploy works

1. A push to `main` runs **CI** (`.github/workflows/ci.yml`) on GitHub's machines.
2. When CI passes, **Deploy** (`.github/workflows/deploy.yml`) runs on the self-hosted runner in `/home/deploy/actions-runner-rentbook` (label `rentbook`).
3. It runs `docker compose -p rentbook -f deploy/docker-compose.prod.yml --env-file /home/deploy/rentbook/.env up -d --build`. `deploy/Dockerfile` builds all four apps; the API applies migrations on start.
4. A health check calls each container from inside; if one fails, the job prints its logs and turns red.

Run it by hand any time from **Actions → Deploy → Run workflow**. Pull requests that touch `deploy/` also build the images on GitHub (`.github/workflows/docker.yml`).

Files:

- `deploy/Dockerfile`: one build stage, targets `api`, `web`, `admin`, `partner` (Next.js `standalone` output).
- `deploy/docker-compose.prod.yml`: the stack plus `cloudflared`. No host ports are bound, so nothing clashes with the server's nginx on 80/443.
- `deploy/env.production.example`: template for `/home/deploy/rentbook/.env` (never committed), including `CLOUDFLARE_TUNNEL_TOKEN`. Empty payment/SMS keys keep the mock providers.

`NEXT_PUBLIC_*` values are baked into the web bundles at build time from `API_PUBLIC_URL`, `WEB_URL` and `PARTNER_URL`, so changing a domain needs a redeploy.

## 2. Useful commands on the server

```bash
cd /home/deploy/actions-runner-rentbook/_work/rentbook/rentbook
alias rb='ENV_FILE=/home/deploy/rentbook/.env docker compose -p rentbook -f deploy/docker-compose.prod.yml --env-file /home/deploy/rentbook/.env'
rb ps                      # status
rb logs -f api             # API logs
rb exec api npx prisma db seed   # first time only: roles, default fares, super admin
rb exec api npx tsx prisma/seed-demo.ts            # test accounts (password 123456); add --remove to delete
rb up -d                   # after editing .env (URL changes need Actions → Deploy → Run workflow)
```

Backups (daily cron, keep 14 days):

```bash
0 3 * * * docker exec rentbook-db-1 pg_dump -U rentbook rentbook | gzip > /home/deploy/rentbook/backups/db-$(date +\%F).sql.gz && find /home/deploy/rentbook/backups -mtime +14 -delete
```

Uploads (NID, licence, vehicle photos) are in the `rentbook_uploads` Docker volume: back it up too.

## 3. Server environment (`/home/deploy/rentbook/.env`)

| Variable                                                                                                                               | What to put                                                                                           |
| -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `POSTGRES_PASSWORD`                                                                                                                    | A long random password                                                                                |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`                                                                                              | Two different long random strings (`openssl rand -hex 32`)                                            |
| `API_PUBLIC_URL`                                                                                                                       | `https://rentbook-api.shafiqul.dev`                                                                   |
| `WEB_URL`                                                                                                                              | `https://rentbook.shafiqul.dev`                                                                       |
| `PARTNER_URL`                                                                                                                          | `https://rentbook-partner.shafiqul.dev`                                                               |
| `CORS_ORIGINS`                                                                                                                         | The three website URLs, comma separated                                                               |
| `SUPER_ADMIN_PHONE`                                                                                                                    | Your phone number (used by the seed)                                                                  |
| `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_SENDER_ID`                                                                                         | `bulksmsbd` + your key and sender ID (or `http` + `SMS_HTTP_URL`)                                     |
| `BKASH_APP_KEY`, `BKASH_APP_SECRET`, `BKASH_USERNAME`, `BKASH_PASSWORD`, `BKASH_BASE_URL`                                              | From the bKash merchant (tokenized checkout) account; live base URL from bKash                        |
| `NAGAD_MERCHANT_ID`, `NAGAD_MERCHANT_NUMBER`, `NAGAD_PG_PUBLIC_KEY`, `NAGAD_MERCHANT_PRIVATE_KEY`, `NAGAD_BASE_URL`, `NAGAD_SERVER_IP` | From the Nagad merchant account (keys as PEM text with `\n`); the VPS IP must be whitelisted by Nagad |
| `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_BASE_URL`                                                              | SSLCommerz store for card payments; live URL `https://securepay.sslcommerz.com`                       |
| `BARIKOI_API_KEY` (optional)                                                                                                           | Address autocomplete for Bangladesh                                                                   |
| `GOOGLE_MAPS_API_KEY` (optional)                                                                                                       | Exact road distance (Distance Matrix API)                                                             |
| `EXPO_ACCESS_TOKEN` (optional)                                                                                                         | Expo push access token (expo.dev → Access tokens) if push security is enabled                         |

> ⚠️ Never go live in SMS test mode: it shows the OTP on screen. Easiest setup: **Admin → SMS → Gateway**, enter the BulkSMSBD API key and sender ID, switch it on and send a test SMS. Add the VPS IP in BulkSMSBD's API/IP whitelist if the test shows error 1032. Set `SETTINGS_SECRET` once before saving the key (it encrypts it).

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
