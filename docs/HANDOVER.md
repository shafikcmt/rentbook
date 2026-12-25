# RentBook handover: start here

> **বাংলায়:** এই প্রজেক্ট আগে অন্য একটা Claude অ্যাকাউন্টে চলছিল। এই ফাইলে আছে এখন কী অবস্থায় আছে, কী সিদ্ধান্ত হয়েছে, কী বাকি, আর নতুন অ্যাকাউন্টে কীভাবে শুরু করবেন। পুরো কথাবার্তা আছে [history/CHAT-HISTORY.bn.md](history/CHAT-HISTORY.bn.md)-তে।

For any Claude (or person) who opens this repo without the old project's chat or memory. State as of **2026-12-25**, `main` at PR #23.

| Read                                                     | For                                                                      |
| -------------------------------------------------------- | ------------------------------------------------------------------------ |
| [CLAUDE.md](../CLAUDE.md)                                | Permanent product rules, business rules, architecture, commands          |
| This file                                                | Current state, how the owner works, what is pending, known traps         |
| [history/WORK-LOG.md](history/WORK-LOG.md)               | Every PR: what was asked, what was built, why, and where the code is     |
| [history/CHAT-HISTORY.bn.md](history/CHAT-HISTORY.bn.md) | The owner's own messages in order, with a summary of each answer         |
| [ROADMAP.md](ROADMAP.md) / [DEPLOY.md](DEPLOY.md)        | Phase plan / server, keys, go-live checklist ([বাংলা](DEPLOY-VPS.bn.md)) |

This repo is **public**. Never commit passwords, keys, tokens, real phone numbers or client details, here or in the history files.

## 1. Where things stand

- Phases 0 to 3 of the roadmap are built and merged. PRs #1 to #23 are all merged; none is open.
- The site has been live on the owner's VPS since 2026-12-19: website, admin, partner and API under `shafiqul.dev` subdomains (list in [DEPLOY.md](DEPLOY.md)). The last deploy (PR #18, 2026-12-20) was green.
- Every merge to `main` goes live by itself: CI, then the Deploy workflow on the self-hosted runner.
- PR #20 (addresses, maps, bids, hotline) was merged on the owner's yes on 2026-12-25. The phone apps need a new build to get it.
- The mobile apps are coded but not published. They have only been run in web preview and bundled, never confirmed on a real phone.
- Demo accounts and trips were added to the live server on 2026-12-20 for the owner's testing. Remove them before ads start (section 4).
- The next goal is unchanged: get ready for real users and start **Facebook-ad testing**.

## 2. Working with the owner

- Writes in Bangla, sometimes Bangla in English letters ("same kore daw"), often by voice, so expect odd words. **Answer in simple Bangla.**
- "same", "do same", "make same" means: yes, go ahead as you just proposed.
- Often asks "what do you recommend?". Give one recommendation with short reasons, then build it after a yes.
- Prefers finished work over questions. Pick the technology yourself.
- Wants step-by-step guides with exact clicks and copy-paste commands for anything they must do on the server, GitHub or Cloudflare. Often answers with screenshots.
- Usual flow: branch, PR, CI green, merge to `main`. Because a merge goes live, get the owner's yes for each PR; "merge and push same" is that yes. After merging, check that the Deploy run is green before saying it is live.
- Uses more than one Claude account and also Claude Code directly, so **anything worth keeping must be in this repo**.

## 3. Decisions already made

Don't reopen these unless the owner does. Reasons are in the work log.

- **Fares:** the admin controls rates. Short trips are fixed fare; long routes are bids inside the admin's min/max and can become fixed later. Up-down trips have an hourly waiting charge. No surge pricing.
- **Commission:** online payment pays the wallet minus commission; cash makes the wallet negative, dues are paid in the app, and the account is blocked over the limit. For fleets it is always the **vehicle owner's** wallet.
- **Login:** one field, "mobile number or email", then password. SMS OTP only for sign-up, first password setup and forgotten password, because every SMS costs money. Never ask for a name before the number; name only for a new account. Stay logged in (180-day sliding session).
- **SMS gateway** is set in Admin → SMS, not `.env`. The SMS account is shared with another portal, so RentBook's spend and the recharges paid back are tracked separately. Rate: ৳0.35 per part (non-masking).
- **Hosting:** everything on the owner's VPS, in its own Docker Compose project with its own Cloudflare Tunnel. Never bind host ports 80/443 and never touch the other projects on that server. Subdomains stay one level deep (free Cloudflare SSL).
- **Ads tracking:** GTM, GA4, Google Ads, Meta Pixel + Conversions API, Clarity and TikTok IDs come from Admin → Settings and load only on the public site.
- **Addresses:** our own free list answers first; Barikoi (key and monthly limit in Admin → Map & address, not `.env`) only when it has no clear answer.
- **Driver distances** are admin settings (`driver_fixed_km`, `driver_bid_km`), never constants in code.
- **Deleting partners:** hard delete only without trips or money records; otherwise deactivate.
- **Bangla money** is written "১,২০০ টাকা", because the ৳ sign looks like ৬ in the Bangla font.

## 4. What is pending

**Only the owner can do these** (some may already be done, so ask or check first):

- [ ] Admin → SMS → Gateway: enter the API key and sender ID, switch it on, send a test SMS. Must be done before real users. Error 1032 means the VPS IP is not whitelisted at BulkSMSBD.
- [ ] GitHub → Settings → Actions → General: confirm the fork pull request setting from [DEPLOY-VPS.bn.md](DEPLOY-VPS.bn.md), step 4.
- [ ] Admin → Settings: hotline and WhatsApp numbers (the hotline card stays hidden until then), safety (SOS) phone, GTM / GA4 / Pixel + CAPI / Clarity IDs; check the fare table.
- [ ] Google client ID and Facebook app ID + secret in Admin → Settings; the social buttons stay hidden until then and have never been tried with real keys.
- [ ] bKash, Nagad and SSLCommerz merchant keys in the server `.env`. Until then those payments open test pages; cash works.
- [ ] Admin → Map & address: paste the Barikoi key, save, press Test. The 3,000 limit is counted per month; confirm that on the Barikoi dashboard.
- [ ] Google Maps key (exact road km), optional.
- [ ] Expo account + EAS project ID, FCM key, Google Play account, production map tiles, for the apps.
- [ ] Database and uploads backup cron on the server.
- [ ] Before ads: Actions → **Demo data** → `remove`.

**Known problems, reported to the owner, not fixed yet:**

- While the SMS gateway is off, the login code is shown on screen, so anyone who knows the admin's number can get in. Turn the gateway on before real users.
- Test payment pages credit the real wallet while the payment keys are empty.
- The live socket does not check who is listening, so trip updates (with phone numbers) can be read by someone who knows a trip ID.
- Two fast clicks can process one payout or payment twice.
- Old open bookings never expire.
- The default due limit is ৳1,000, but the commission on one cash truck trip from Dhaka to Chattogram is about ৳3,000, so a single trip blocks that owner. Raise the limit for truck owners or ask the owner for a new default.

**Possible next development** (suggested or mentioned, not started):

- Build the apps with EAS and test on real phones: driver map, background location, push. `eas.json` does not exist yet and `extra.eas.projectId` is empty in both `app.json` files.
- Native Google/Facebook login and a real microphone button in the apps (both need a dev build, not Expo Go).
- Fleet: owner-to-driver payouts, and a trip detail page for the owner.
- Own domain. `rentbook.com` is taken; steps for switching are at the end of [DEPLOY-VPS.bn.md](DEPLOY-VPS.bn.md).

## 5. Traps already hit

- **Merged is not live.** Deploy once failed when the VPS timed out downloading pnpm, and four merged PRs were missing from the site. PR #17 added a cached, retried download. Check Actions → Deploy.
- **Demo data needs the new code on the server.** Run it only after Deploy is green.
- **The server disk fills with Docker build cache.** `docker builder prune -f --keep-storage 10gb` is safe when no deploy is running. Never run `docker system prune -a` or anything with `--volumes`: it can delete databases of every project on the server.
- **Don't change `SETTINGS_SECRET`** (or `JWT_REFRESH_SECRET` if that is unset) after the SMS key is saved, or the key must be typed again.
- **An invite link opened while another account is logged in** used to show the sign-up form. It now logs the other account out first; test links in a private window.
- **Map tiles, Google Fonts, the Expo API and the live site** may be blocked in a Claude cloud session. A white map there is not a bug. Ask the owner to look at the live site, or allow the hosts in the environment's network settings.
- **A computer or VPN reports the wrong place.** Test the driver map from a phone with GPS on. Positions outside Bangladesh are ignored (`packages/types/src/geo.ts`).
- **Install native Expo packages** with the versions in `expo/bundledNativeModules.json`.
- **The smoke test** (`pnpm --filter @rentbook/api smoke`) needs a local API with Postgres/PostGIS, Redis and `SMS_PROVIDER=console`. It creates data, so never point it at the live API.
- **Slightly outdated docs:** README says "Caddy" and ROADMAP says "nginx" for production; it is a Cloudflare Tunnel. ROADMAP Phase 1 says "No passwords"; PR #11 replaced that.

## 6. Moving to a new Claude account

The repo brings the code, docs and this history. These do **not** come with it:

| What                                                                | Where it lives                                                  | What to do                                                                                 |
| ------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| GitHub access                                                       | The Claude account                                              | Connect GitHub at <https://claude.ai/connect-github> and allow the Claude app on this repo |
| Connectors, project instructions, memory, scheduled tasks           | The old Claude account (this project had no scheduled tasks)    | Reconnect what you need. The important memory is written into these files                  |
| Allowed websites and environment variables of the cloud environment | The old Claude account                                          | Set again in the new environment if a task needs them                                      |
| Original chat, uploaded screenshots, feature screenshots            | The old project                                                 | Open the old account, or download them before closing it                                   |
| Server secrets (database password, JWT, tunnel token, payment keys) | `/home/deploy/rentbook/.env` on the VPS                         | Nothing: the server keeps running. Never paste them in chat or commit them                 |
| SMS key, tracking IDs, social login keys, fares, users, trips       | The live database (Admin panel)                                 | Nothing: unchanged by the move                                                             |
| Super admin login                                                   | `SUPER_ADMIN_PHONE` in the server `.env` + the owner's password | The owner keeps it                                                                         |
| Test-account numbers and password                                   | `apps/api/prisma/seed-demo.ts`                                  | Read them there                                                                            |
| Uploaded NID / licence / vehicle photos                             | `rentbook_uploads` Docker volume on the VPS                     | Nothing, but back it up                                                                    |

Changing the Claude account does not touch the live site, the runner or the Cloudflare Tunnel.

**First message to paste in the new account** (after connecting the repo):

> এই রিপোর CLAUDE.md, docs/HANDOVER.md আর docs/history/ ফোল্ডারের ফাইলগুলো আগে পড়ো। তারপর সহজ বাংলায় বলো প্রজেক্ট এখন কোথায় আছে আর এরপর কোন কাজটা করা উচিত।

## 7. Keep this up to date

When a task is finished, in the same PR:

1. Add an entry to [history/WORK-LOG.md](history/WORK-LOG.md): what the owner asked, what changed, why, what is left.
2. Add the owner's request to [history/CHAT-HISTORY.bn.md](history/CHAT-HISTORY.bn.md), without private details.
3. Update sections 1, 3 and 4 here if the state, a decision or a pending item changed.
