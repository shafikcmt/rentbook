# Work log

Every pull request so far, oldest first, all merged to `main`. The full description and test notes are on each PR: `https://github.com/shafikcmt/rentbook/pull/<number>`. Dates are Bangladesh time.

## Before the code: idea and rules (2026-12-17)

The owner wanted an app like Lalamove / Truck Lagbe / Uber for areas of Bangladesh those don't serve. Settled in chat:

- Hybrid pricing: fixed fare nearby, bidding on long routes such as Dhaka–Chattogram and Dhaka–Sylhet, which can become fixed later. Hourly waiting charge on up-down car rent.
- The super admin controls rates; owners bid only inside the admin's limits.
- Commission: online through the merchant account; cash as a negative wallet the driver pays off with bKash, blocked over a limit.
- One API behind the website, admin panel, owner/driver panel and two mobile apps, so one account works everywhere. All TypeScript, chosen over Laravel (which the owner knows) so web, app and server share code.
- The name **RentBook** was picked from a short list (rentbook, gariline, jatri-go, vharagari).

## PR 1: Foundation (2026-12-18)

- **Asked:** set up the empty repo with everything Claude needs, then "always user-friendly, smart, modern, easy features only, inspired by Uber but a bit different".
- **Built:** Turborepo monorepo, all six app shells, shared packages, Prisma schema, default fares, Docker for local DB, CI, CLAUDE.md, ROADMAP.
- **Why it matters:** the owner's design rules went into CLAUDE.md as permanent rules, and Phase 1 was shaped as an MVP good enough for Facebook-ad testing.

## PR 2: Phase 1 MVP (2026-12-18)

- **Asked:** "Non-stop work, no questions, complete full phase 1", plus GTM, GA4 and Clarity next to the Pixel so ads get full conversion data (idea from the owner's `heavenlymatch` repo).
- **Built:** customer booking site with landing pages per vehicle and for all 64 districts, partner panel (apply, requests, bids, trip steps, wallet), admin panel (approvals, fares, trips, wallets, leads, settings), tracking with a shared Pixel/CAPI `event_id`, bKash dues, end-to-end smoke test.
- **Decision:** finish all development first, add real keys later. Everything therefore has a test mode: OTP on screen, mock payment pages, district search without a map key.
- **Code:** `apps/api/src/{auth,trips,partner,wallet,payments,tracking,admin}`, `apps/{web,partner,admin}`.

## PR 3: Phase 2, mobile apps and online payment (2026-12-18)

- **Built:** customer and driver Expo apps on shared `packages/mobile`, live driver map, Expo push, bKash trip payment with automatic commission split, ratings both ways, support tickets, reminder one hour before scheduled trips.
- **Left:** Expo/EAS project ID, FCM key and Play Store account before release.

## PR 4: Phase 3, scale and trust (2026-12-19)

- **Asked:** finish Phase 3 first, then go live with everything together.
- **Built:** Nagad and card (SSLCommerz) behind one gateway interface, driver location with the app closed, trip chat, SOS and live share link, fraud flags, nearest-first matching (5 drivers, then everyone after 45 s), one-click fixed fare for popular routes, business accounts with a monthly bill, driver payouts (min ৳100), earnings report, receipts, admin analytics.
- **Code:** rules in `packages/types/src/scale.ts`; `apps/api/src/{chat,safety,business,insights}`.

## PR 5: Auto-deploy to the VPS (2026-12-19)

- **Asked:** go live on the VPS with an Actions runner so every push goes live, using `shafiqul.dev` subdomains because the RentBook domain was not available.
- **Built:** `deploy/Dockerfile`, `deploy/docker-compose.prod.yml` with `cloudflared`, `deploy.yml`, `docker.yml`, Bangla guide.
- **Why this shape:** copies the pattern of the owner's other projects on that server. No host ports, so nothing clashes. Names are one level deep because free Cloudflare SSL covers only `*.shafiqul.dev`.
- **After merge:** the owner created the tunnel, `.env` and runner with step-by-step help and the site went live the same morning. Tunnel service URLs must start with `http://` (for example `http://web:3000`).

## PR 6: Fleet owners and admin "add driver" (2026-12-19)

- **Asked:** can the admin add drivers, and how does an owner with several vehicles manage them? Claude recommended building both; the owner agreed.
- **Built:** admin adds an already-approved driver + vehicle; owners invite drivers, assign vehicles and see trips and earnings per vehicle and driver.
- **Rule:** money always settles on the vehicle **owner's** wallet. An owner over the dues limit blocks their fleet drivers.
- **Code:** `apps/api/src/partner/fleet.service.ts`, partner `/vehicles`, driver app fleet screen.

## PR 7: Send a login link to an added driver (2026-12-19)

- **Built:** a card with "send on WhatsApp" and "copy message" after adding a driver (admin, fleet owner, driver app). The link opens the partner login with the number filled in.

## PR 8: Edit and delete partners (2026-12-19)

- **Asked:** edit/delete is missing, and should the admin or the owner enter vehicle details?
- **Built:** vehicle optional when the admin adds someone (the owner adds vehicles, the admin approves); edit partner and vehicle; delete only without history, otherwise deactivate.
- **Bug fixed:** a shared link opened the sign-up form because another account was already logged in in that browser. It now logs that account out, and approved partners always skip `/apply`.

## PR 9: Partner sign-up wizard (2026-12-19)

- **Asked:** the one-page form doesn't look smart.
- **Built:** four steps (you, papers, vehicle, review) with errors under each field and the draft saved on the device. The driver app opens the same page.
- **Known:** the API still requires a vehicle even for "driver only", so that step stays for everyone.

## PR 10: SMS gateway and SMS cost report (2026-12-19)

- **Asked:** on-screen OTP is not secure or professional; use an existing BulkSMSBD account that another portal also uses, and show exactly what RentBook spends so it can be paid back. Gateway set from the admin panel.
- **Built:** Admin → SMS with gateway settings (encrypted key, test SMS), cost report by month and purpose, SMS log with OTP codes masked, and a recharge ledger (spent − recharged = still owed).
- **Code:** `apps/api/src/sms`, `packages/types/src/sms.ts` (part counting: Bangla 70/67, English 160/153 characters).

## PRs 11, 12, 13, 18: Login (2026-12-20 to 21)

- **PR 11. Asked:** an OTP at every login costs too much. **Built:** password login everywhere; OTP only for sign-up, first password setup and forgotten password (the API answers `HAS_PASSWORD` otherwise). Email login and Google/Facebook on the three web panels.
- **PR 12. Asked:** don't make me type the password again and again. **Built:** only a refused refresh token logs out (a server restart during a deploy used to log everyone out), 180-day sliding session, browser password saving, last number remembered.
- **PR 13. Asked:** no separate email/phone options; "by mail" had meant Gmail/Google/Facebook buttons. **Built:** one field, "mobile number or email".
- **PR 18. Asked:** why does login ask for a name? **Built:** the name is asked only in the new-account code step.
- **Code:** `apps/api/src/auth`, `packages/ui/src/client/{login-form,social-login}.tsx`, `packages/mobile/src/login.tsx`.

## PR 14: Live map of new bookings (2026-12-20)

- **Asked:** drivers and owners should see new bookings on a map with the address and the distance from themselves, like Lalamove.
- **Built:** pins with the fare (green) or "bid" (orange), own position as a blue dot, distance from the current GPS position, refresh every 8 s, map/list switch remembered on the device. The partner panel now shares GPS whenever online.
- **Code:** `packages/ui/src/client/requests-map.tsx`, `packages/mobile/src/map.tsx`, `awayKm` in `packages/types`.

## PR 15: Easy address search and "call this vehicle" (2026-12-20)

- **Asked:** make giving an address as easy as possible: Bangla typing, current location filled in, suggestions from one or two letters, wrong spelling forgiven, voice, nearby vehicles, and the address going straight to the chosen driver.
- **Built:** offline place list (64 districts + about 65 busy areas) in Bangla, English and Banglish, with typo matching; automatic pickup; recent and popular places; voice on the website; nearby vehicle cards. The chosen driver gets a fixed-fare request alone for 45 s, then everyone nearby gets it. Bidding trips are not held.
- **Code:** `packages/types/src/place-search.ts` (add new popular places here), `apps/api/src/places`, `Trip.preferredDriverId`.
- **Left:** a Barikoi key for street-level results; a real microphone in the app needs a dev build.

## PR 16: Demo data (2026-12-20)

- **Asked:** dummy customers, owners, drivers and vehicles with one easy password, for checking the panels. No super admin.
- **Built:** `apps/api/prisma/seed-demo.ts` (numbers and password are in that file) and the **Demo data** workflow, add or remove, for the live server. Ten sample trips in different states.

## PR 17: Deploy fix (2026-12-20)

- **Problem:** Deploy failed because the VPS timed out downloading pnpm, so PRs 13 to 16 were merged but not live, and Demo data failed on the old code.
- **Built:** a separate, cached pnpm download with retries in `deploy/Dockerfile`. Deploy and Demo data were then green.
- **Same evening:** the owner asked about full server space. Memory was fine; old Docker build cache was the cause. See "Traps already hit" in [HANDOVER.md](../HANDOVER.md).

## Handover documents (2026-12-22)

- **Asked:** the project is moving to another Claude account; put the whole history in GitHub so any Claude can continue.
- **Built:** [HANDOVER.md](../HANDOVER.md), this log, [CHAT-HISTORY.bn.md](CHAT-HISTORY.bn.md), and a pointer in CLAUDE.md. No code changed.

## PR 20: Addresses, maps, bids and hotline (2026-12-25)

- **Asked:** demo drivers see no bids; map locations are wrong; use Barikoi but keep the cost down with our own lists and show the calls used, like the SMS report; the driver's bid distance set by the admin; customer and driver see each other on the map and can call; a hotline for people who can't register or book alone.
- **Why bids were missing:** the driver's GPS was more than 150 km from the pickup, or the vehicle type was different, and the screen did not say so.
- **Why locations were wrong:** upazilas were not in the list, editing the text kept the old coordinates, the pin was drawn 24 px too low, and some district centres (Dhaka, Shariatpur, Lalmonirhat) were off by up to 19 km.
- **Built, addresses:** all upazilas, 26 more Dhaka areas, about 3,050 bazars and 727 post-office areas. Our own list answers first; Barikoi is asked only when it has no clear answer, at most 60 times per visitor per hour, and stops by itself at the monthly limit. Admin → Map & address: key (encrypted), limit, test button, calls used.
- **Built, booking map:** tap to set a place, drag to fine-tune, on the website and in the customer app.
- **Built, drivers:** Admin → Settings decides how far fixed-fare (30 km) and bidding (500 km) bookings show; far bids are a separate list; an empty list explains itself; "My bids" shows what happened to each bid.
- **Built, trips:** the driver has a map of the customer's pickup and themselves, both sides see distance and time, and the location is now also sent from the trip page and while the car stands still.
- **Built, hotline:** Admin → Settings → Hotline number shows a call card on partner sign-in, sign-up and waiting pages, the customer's trip page, the footer and both apps. Staff add the partner with Admin → Partners → add.
- **Data sources:** geoBoundaries and COD-AB (upazila positions), OpenStreetMap (bazars, ODbL), GeoNames (post offices), found through github.com/ifahimreza/bangladesh-geojson and github.com/rajuAhmed1705/bangladesh-address. Credits are in the data files; keep them. Unions were left out: no coordinates. Highway lines were left out: a road is not a pickup point.
- **Code:** `packages/types/src/{place-search,upazilas,trip,scale}.ts`, `apps/api/src/places`, `packages/ui/src/client/{pin-map,hotline}.tsx`, `packages/mobile/src/{map,hotline}.tsx`.
- **Not tested:** a real Barikoi key (a stand-in server was used) and real phones.

## PR 21: Log out and menus on every panel (2026-12-25)

- **Asked:** no log out in the super admin panel, probably because the sidebar got too long; check all panels.
- **Why:** the admin menu has 16 pages and the sidebar did not scroll, so "Log out" fell below the screen. On phones only the first few pages were reachable at all.
- **Built:** the sidebar list scrolls on its own and "Log out" stays in view; admin pages are grouped; on phones a menu sheet reaches every page and has a labelled log out. The partner application and waiting pages got a log out, and the customer site has a profile icon in the header.
- **Code:** `apps/{admin,partner}/src/components/app-shell.tsx` (keep the two files the same), `apps/web/src/components/account-link.tsx`. A new admin page only needs a line in a group in `admin-shell.tsx`.

## PR 22: Wrong number no longer traps anyone in the sign-up form (2026-12-25)

- **Asked:** after a wrong number, the sign-up form gives no way back to log in with another one, and the browser remembers it.
- **Built:** the partner application, waiting and error pages show which number is logged in, with "Use another number". It logs out and clears the remembered number, so the login form starts empty. The half-filled form stays saved for its own number.
- **Also fixed:** on an invite link (`?phone=`), logging in with a different number logged the person straight out again.
- **Code:** `SwitchAccount` in `apps/partner/src/components/partner-context.tsx`, `forgetLastLogin` in `packages/ui/src/client/login-form.tsx`, `NotReady` in `apps/driver-app/app/_layout.tsx`.

## PR 23: Wrong "you are here" position (2026-12-25)

- **Asked:** the driver map showed the owner in Nairobi, Kenya.
- **Why:** the browser gives the position. With a VPN, or on a computer without GPS, it guesses from the network, and RentBook trusted and saved whatever it got.
- **Built:** positions outside Bangladesh, or more than 5 km uncertain, are not shown or used, on the web and in both apps, and the screen says what to do. The API also refuses to save positions outside Bangladesh, and a migration clears the ones already saved. "Use my location" always asks the device again.
- **Code:** `packages/types/src/geo.ts` (limits), `apps/partner/src/components/live-location.ts`, `saveLocation` in `apps/api/src/partner/partner.service.ts`.

## PR 24: Type your area when there is no GPS (2026-12-25)

- **Asked:** Google Maps shows the same wrong country on the owner's computer; find a solution.
- **Built:** when the device gives no usable position, the partner panel asks "Where are you now?" and matches bookings from the typed area. The next real GPS position replaces it.
- **Rule:** a typed area has no `Vehicle.locationAt`. Customers, share links and fraud checks need that time, so they never treat it as a live position, and it is refused during a trip.
- **Code:** `apps/partner/src/components/area-picker.tsx`, `saveLocation` / `updateLocation` in `apps/api/src/partner/partner.service.ts`. Not in the driver app: phones have GPS.

## PR 25: Location is automatic only (2026-12-25)

- **Asked:** the phone shows the right place; typing an area (PR #24) is complicated, keep it easy and automatic.
- **Built:** removed the typed area from the panel and the API, shortened the location messages, and a migration clears typed areas.
- **Decision:** drivers never type their location. The device sends it, or a short message says what to do.

## PR 26: Mobile redesign for customers, drivers and owners (2026-12-25)

- **Asked:** make the phone view of the customer, driver and owner panels smarter, modern, animated and easy to manage.
- **Built (customer):** bottom tabs (Book, My trips, Help, Account); Help opens call / WhatsApp / write to us, replacing the floating buttons that covered "Save" on phones. A running trip shows on the home page. Trips are split into ongoing and past. The main button stays above the tabs while the form scrolls.
- **Built (driver / owner):** one big online switch, today's numbers in one row, five larger tabs (vehicles and support are under Menu), the next trip step always in reach, a radar while waiting for bookings.
- **Shared (`packages/ui`):** `BottomNav`, `RouteLine`, `ListSkeleton`, CSS motion (`stagger`, `animate-rise`, …). No animation library; motion is off when the phone asks for reduced motion.
- **Fixed on the way:** maps crashed in the console when closed during a zoom (`remove-map.ts`).
- **Not changed:** the two Expo apps and the admin panel's layout.
