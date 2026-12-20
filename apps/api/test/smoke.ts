/**
 * End-to-end smoke test of the Phase 1 flow against a running API (SMS_PROVIDER=console).
 *   pnpm --filter @rentbook/api smoke            (API on http://localhost:4000)
 *   API_URL=https://api.example.com pnpm --filter @rentbook/api smoke
 *
 * Covers: password login (OTP only at sign-up / forgot password), email login, quote, fixed trip, partner sign-up, admin approval, accept,
 * status steps, cash completion + commission, bidding route, bKash (mock) dues payment.
 * Phase 2: live location, online (bKash) trip payment, ratings both ways, support tickets, push tokens.
 * Phase 3: nearby vehicles, Nagad/card payments, chat, trip sharing, SOS, fraud flags, payouts,
 * earnings report, business accounts (monthly bill), route insights → fixed fare, analytics.
 */
import assert from 'node:assert/strict';

const API = (process.env.API_URL ?? 'http://localhost:4000') + '/api/v1';
const rand = () => String(Math.floor(10_000_000 + Math.random() * 89_999_999));

async function call<T = any>(
  method: string,
  path: string,
  token?: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(API + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
  const text = await res.text();
  if (res.status >= 400) throw new Error(`${method} ${path} → ${res.status} ${text}`);
  return (text ? JSON.parse(text) : null) as T;
}

const PASSWORD = 'smoke-pass-123';

/** Password login once a password exists; otherwise the one sign-up OTP sets it. */
async function login(phone: string, name: string, ref?: string) {
  const start = await call('POST', '/auth/start', undefined, { phone });
  if (start.hasPassword) {
    return (await call('POST', '/auth/login', undefined, { phone, password: PASSWORD })) as {
      accessToken: string;
      me: { id: string; referralCode: string };
    };
  }
  const otp = await call('POST', '/auth/otp/request', undefined, { phone });
  assert.ok(otp.devCode, 'Set SMS_PROVIDER=console to run the smoke test');
  const res = await call('POST', '/auth/otp/verify', undefined, {
    phone,
    code: otp.devCode,
    name,
    ref,
    password: PASSWORD,
  });
  return res as { accessToken: string; me: { id: string; referralCode: string } };
}

/** OTP only at sign-up / forgot password; normal logins use the password. */
async function passwordLoginChecks() {
  const phone = `016${rand()}`;
  const email = `smoke${rand()}@example.com`;
  let start = await call('POST', '/auth/start', undefined, { phone });
  assert.deepEqual(start, { exists: false, hasPassword: false });
  const otp = await call('POST', '/auth/otp/request', undefined, { phone });
  const signup = await call('POST', '/auth/otp/verify', undefined, {
    phone,
    code: otp.devCode,
    name: 'Pass User',
    password: 'first-pass',
    email,
  });
  assert.equal(signup.isNew, true);
  assert.equal(signup.me.email, email);
  start = await call('POST', '/auth/start', undefined, { phone });
  assert.equal(start.hasPassword, true);
  // No SMS for an account that has a password (unless it is "forgot password")
  await assert.rejects(call('POST', '/auth/otp/request', undefined, { phone }), /HAS_PASSWORD/);
  await assert.rejects(
    call('POST', '/auth/login', undefined, { phone, password: 'wrong-pass' }),
    /WRONG_PASSWORD/,
  );
  const byPhone = await call('POST', '/auth/login', undefined, { phone, password: 'first-pass' });
  assert.equal(byPhone.me.id, signup.me.id);
  const byEmail = await call('POST', '/auth/login', undefined, {
    phone: email.toUpperCase(),
    password: 'first-pass',
  });
  assert.equal(byEmail.me.id, signup.me.id);
  // Forgot password: one OTP, new password
  const reset = await call('POST', '/auth/otp/request', undefined, { phone, purpose: 'reset' });
  assert.ok(reset.sentTo?.includes('•'));
  await call('POST', '/auth/otp/verify', undefined, {
    phone,
    code: reset.devCode,
    password: 'second-pass',
  });
  await assert.rejects(
    call('POST', '/auth/login', undefined, { phone, password: 'first-pass' }),
    /WRONG_PASSWORD/,
  );
  await call('POST', '/auth/login', undefined, { phone, password: 'second-pass' });
  // Google/Facebook stay off until the admin adds their IDs
  await assert.rejects(
    call('POST', '/auth/social', undefined, { provider: 'google', token: 'x' }),
    /SOCIAL_OFF/,
  );
  console.log('✓ password login, email login, forgot password, OTP only at sign-up');
}

async function main() {
  await passwordLoginChecks();
  const admin = await login('01700000000', 'Super Admin');

  // Customer A invites customer B with a referral code
  const custA = await login(`017${rand()}`, 'Rahim');
  const cust = await login(`018${rand()}`, 'Karim', custA.me.referralCode);
  const me = await call('GET', '/auth/me', cust.accessToken);
  assert.ok(me.firstRideDiscount > 0, 'referral discount');

  // Quote: short trip inside Dhaka
  const pickup = { pickupAddress: 'Mirpur 10, Dhaka', pickupLat: 23.8069, pickupLng: 90.3687 };
  const drop = { dropAddress: 'Motijheel, Dhaka', dropLat: 23.733, dropLng: 90.4172 };
  const quote = await call(
    'GET',
    `/fares/quote?vehicleType=CAR&tripType=ONE_WAY&pickupLat=${pickup.pickupLat}&pickupLng=${pickup.pickupLng}&dropLat=${drop.dropLat}&dropLng=${drop.dropLng}`,
  );
  assert.equal(quote.pricingMode, 'FIXED');

  const trip = await call('POST', '/trips', cust.accessToken, {
    vehicleType: 'CAR',
    tripType: 'ONE_WAY',
    ...pickup,
    ...drop,
    source: 'smoke',
  });
  assert.equal(trip.status, 'REQUESTED');
  assert.equal(trip.estimatedFare, quote.fare);

  // Partner signs up
  const driver = await login(`019${rand()}`, 'Driver');
  const upload = await fetch(`${API}/uploads`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${driver.accessToken}` },
    body: (() => {
      const f = new FormData();
      f.append(
        'file',
        new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' }),
        'nid.png',
      );
      return f;
    })(),
  }).then((r) => r.json() as Promise<{ url: string }>);
  assert.match(upload.url, /^\/uploads\//);
  await call('POST', '/partner/apply', driver.accessToken, {
    name: 'Jamal Driver',
    role: 'OWNER',
    drivesSelf: true,
    nidNumber: '1234567890',
    licenseNumber: 'DK0123456',
    nidPhotoUrl: upload.url,
    licensePhotoUrl: upload.url,
    vehicle: {
      type: 'CAR',
      registrationNumber: `DHAKA METRO-GA ${rand().slice(0, 2)}-${rand().slice(0, 4)}`,
      brand: 'Toyota',
      model: 'Axio',
      photoUrls: [upload.url],
      paperUrls: [upload.url],
    },
  });
  await assert.rejects(call('GET', '/partner/requests', driver.accessToken), /NOT_APPROVED/);

  // Admin approves
  const pending = await call('GET', '/admin/partners?status=PENDING', admin.accessToken);
  const target = pending.find((p: { id: string }) => p.id === driver.me.id);
  assert.ok(target, 'pending partner listed');
  await call('POST', `/admin/partners/${driver.me.id}/approve`, admin.accessToken);

  // Driver goes online, sees and accepts the trip
  await call('POST', '/partner/online', driver.accessToken, {
    online: true,
    lat: 23.81,
    lng: 90.37,
  });
  const requests = await call('GET', '/partner/requests', driver.accessToken);
  assert.ok(
    requests.some((r: { id: string }) => r.id === trip.id),
    'request visible nearby',
  );
  await call('POST', `/partner/requests/${trip.id}/accept`, driver.accessToken);
  for (const status of ['DRIVER_ARRIVING', 'IN_PROGRESS', 'COMPLETED']) {
    await call('POST', `/partner/trips/${trip.id}/status`, driver.accessToken, { status });
  }
  const done = await call('GET', `/trips/${trip.id}`, cust.accessToken);
  assert.equal(done.status, 'COMPLETED');
  assert.ok(done.commission > 0);

  let wallet = await call('GET', '/partner/wallet', driver.accessToken);
  assert.equal(
    wallet.balance,
    done.discount - done.commission,
    'wallet = discount refund - commission',
  );

  // Long route: bidding inside the admin range
  const long = await call('POST', '/trips', cust.accessToken, {
    vehicleType: 'CAR',
    tripType: 'ONE_WAY',
    ...pickup,
    dropAddress: 'GEC, Chattogram',
    dropLat: 22.3593,
    dropLng: 91.8215,
  });
  assert.equal(long.status, 'BIDDING');
  await assert.rejects(
    call('POST', `/partner/requests/${long.id}/bid`, driver.accessToken, {
      amount: long.maxBid + 100,
    }),
    /Bid must be between/,
  );
  const bid = await call('POST', `/partner/requests/${long.id}/bid`, driver.accessToken, {
    amount: long.minBid,
  });
  const withBids = await call('GET', `/trips/${long.id}`, cust.accessToken);
  assert.equal(withBids.bids.length, 1);
  await call('POST', `/trips/${long.id}/bids/${bid.id}/accept`, cust.accessToken);
  for (const status of ['IN_PROGRESS', 'COMPLETED']) {
    await call('POST', `/partner/trips/${long.id}/status`, driver.accessToken, { status });
  }

  // Dues push the wallet past the limit → auto-block, then pay with bKash (mock)
  await call('PATCH', `/admin/wallets/${driver.me.id}`, admin.accessToken, { negativeLimit: 1000 });
  await call('POST', `/admin/wallets/${driver.me.id}/adjust`, admin.accessToken, {
    amount: -5000,
    note: 'smoke',
  });
  wallet = await call('GET', '/partner/wallet', driver.accessToken);
  assert.ok(wallet.isBlocked, 'blocked over the limit');
  await assert.rejects(
    call('POST', '/partner/online', driver.accessToken, { online: true }),
    /WALLET_BLOCKED/,
  );

  const pay = await call('POST', '/partner/wallet/pay', driver.accessToken, { amount: wallet.due });
  assert.ok(pay.mock, 'bKash mock mode');
  const cb = await fetch(
    `${API}/payments/bkash/callback?paymentID=${encodeURIComponent(pay.paymentID)}&status=success`,
    { redirect: 'manual' },
  );
  assert.match(cb.headers.get('location') ?? '', /payment=success/);
  wallet = await call('GET', '/partner/wallet', driver.accessToken);
  assert.equal(wallet.balance, 0);
  assert.equal(wallet.isBlocked, false, 'unblocked after paying');

  // Admin views
  const stats = await call('GET', '/admin/stats', admin.accessToken);
  assert.ok(stats.todayCompleted >= 2);
  await call('POST', '/leads', undefined, {
    phone: '01711111111',
    vehicleType: 'TRUCK',
    source: 'smoke',
  });
  const settings = await call('PATCH', '/settings', admin.accessToken, { gtm_id: 'GTM-ABC1234' });
  assert.equal(settings.gtm_id, 'GTM-ABC1234');
  await assert.rejects(
    call('PATCH', '/settings', admin.accessToken, { gtm_id: '<script>' }),
    /Invalid/,
  );
  await call('PATCH', '/settings', admin.accessToken, { gtm_id: '' });

  // ---------- Phase 2 ----------
  await call('POST', '/partner/online', driver.accessToken, {
    online: true,
    lat: 23.81,
    lng: 90.37,
  });
  const online = await call('POST', '/trips', cust.accessToken, {
    vehicleType: 'CAR',
    tripType: 'ONE_WAY',
    ...pickup,
    ...drop,
    paymentMethod: 'ONLINE',
  });
  assert.equal(online.paymentMethod, 'ONLINE');
  await call('POST', `/partner/requests/${online.id}/accept`, driver.accessToken);
  await call('POST', '/partner/location', driver.accessToken, { lat: 23.8, lng: 90.38 });
  const tracked = await call('GET', `/trips/${online.id}`, cust.accessToken);
  assert.equal(tracked.driverLocation?.lat, 23.8, 'customer sees live driver location');
  for (const status of ['IN_PROGRESS', 'COMPLETED']) {
    await call('POST', `/partner/trips/${online.id}/status`, driver.accessToken, { status });
  }
  const unpaid = await call('GET', `/trips/${online.id}`, cust.accessToken);
  assert.equal(unpaid.paymentStatus, 'UNPAID');
  assert.ok(unpaid.amountDue > 0, 'amount due online');
  assert.equal(unpaid.driverLocation, null, 'no location after the trip');
  const before = (await call('GET', '/partner/wallet', driver.accessToken)).balance;

  const tripPay = await call('POST', `/trips/${online.id}/pay`, cust.accessToken, {
    returnTo: 'app',
  });
  const paymentID = new URL(tripPay.url).searchParams.get('paymentID');
  const tripCb = await fetch(
    `${API}/payments/bkash/callback?paymentID=${encodeURIComponent(paymentID ?? '')}&status=success`,
    { redirect: 'manual' },
  );
  assert.match(tripCb.headers.get('location') ?? '', /^rentbook:\/\/trips\/.+payment=success/);
  const paid = await call('GET', `/trips/${online.id}`, cust.accessToken);
  assert.equal(paid.paymentStatus, 'PAID');
  assert.equal(paid.amountDue, 0);
  const after = (await call('GET', '/partner/wallet', driver.accessToken)).balance;
  assert.equal(
    after - before,
    paid.finalFare + paid.waitingCharge - paid.commission,
    'online earning credited minus commission',
  );
  await assert.rejects(
    call('POST', `/trips/${online.id}/pay`, cust.accessToken, {}),
    /Nothing to pay/,
  );

  // Ratings both ways, once each
  await call('POST', `/trips/${online.id}/rate`, cust.accessToken, { stars: 5, comment: 'ভালো' });
  await assert.rejects(
    call('POST', `/trips/${online.id}/rate`, cust.accessToken, { stars: 4 }),
    /already rated/,
  );
  await call('POST', `/partner/trips/${online.id}/rate`, driver.accessToken, { stars: 4 });
  const rated = await call('GET', `/trips/${online.id}`, cust.accessToken);
  assert.equal(rated.myRating.stars, 5);
  assert.equal(rated.driver.rating, 5);

  // Online trip paid in cash instead
  const cashInstead = await call('POST', '/trips', cust.accessToken, {
    vehicleType: 'CAR',
    tripType: 'ONE_WAY',
    ...pickup,
    ...drop,
    paymentMethod: 'ONLINE',
  });
  await call('POST', `/partner/requests/${cashInstead.id}/accept`, driver.accessToken);
  for (const status of ['IN_PROGRESS', 'COMPLETED']) {
    await call('POST', `/partner/trips/${cashInstead.id}/status`, driver.accessToken, { status });
  }
  const settled = await call(
    'POST',
    `/partner/trips/${cashInstead.id}/cash-received`,
    driver.accessToken,
  );
  assert.equal(settled.paymentMethod, 'CASH');
  assert.equal(settled.paymentStatus, 'PAID');

  // Support ticket: user asks, admin answers
  const ticket = await call('POST', '/support', cust.accessToken, {
    subject: 'ভাড়া নিয়ে প্রশ্ন',
    body: 'ওয়েটিং চার্জ কীভাবে হিসাব হয়?',
    tripId: online.id,
  });
  assert.equal(ticket.status, 'OPEN');
  const inbox = await call('GET', '/admin/support?status=OPEN', admin.accessToken);
  assert.ok(inbox.items.some((t: { id: string }) => t.id === ticket.id));
  await call('POST', `/admin/support/${ticket.id}/reply`, admin.accessToken, {
    body: 'প্রতি শুরু হওয়া ঘণ্টায়।',
  });
  const answered = await call('GET', `/support/${ticket.id}`, cust.accessToken);
  assert.equal(answered.status, 'ANSWERED');
  assert.equal(answered.messages.length, 2);
  await assert.rejects(call('GET', `/support/${ticket.id}`, driver.accessToken), /404/);

  // Push tokens
  await assert.rejects(
    call('POST', '/push/register', cust.accessToken, { token: 'nope', app: 'customer' }),
    /Invalid push token/,
  );
  await call('POST', '/push/register', cust.accessToken, {
    token: `ExponentPushToken[smoke${rand()}]`,
    app: 'customer',
    platform: 'android',
  });

  // ---------- Phase 3 ----------
  const finish = async (id: string, steps = ['IN_PROGRESS', 'COMPLETED']) => {
    for (const status of steps) {
      await call('POST', `/partner/trips/${id}/status`, driver.accessToken, { status });
    }
  };
  const callback = (gateway: string, paymentID: string, status = 'success') =>
    fetch(
      `${API}/payments/${gateway}/callback?paymentID=${encodeURIComponent(paymentID)}&status=${status}`,
      { redirect: 'manual' },
    );

  // Give the driver room for cash commissions in the trips below.
  await call('PATCH', `/admin/wallets/${driver.me.id}`, admin.accessToken, {
    negativeLimit: 10_000_000,
    isBlocked: false,
  });

  // Smart matching: free vehicles near the pickup
  await call('POST', '/partner/location', driver.accessToken, { lat: 23.807, lng: 90.369 });
  const nearby = await call(
    'GET',
    `/nearby?vehicleType=CAR&lat=${pickup.pickupLat}&lng=${pickup.pickupLng}`,
  );
  assert.ok(nearby.count >= 1 && nearby.etaMinutes >= 2, 'nearby vehicles with ETA');
  const methods = await call('GET', '/payments/methods');
  assert.deepEqual(
    methods.map((m: { id: string }) => m.id),
    ['bkash', 'nagad', 'card'],
  );

  // Chat, share link and SOS on an active trip
  const active = await call('POST', '/trips', cust.accessToken, {
    vehicleType: 'CAR',
    tripType: 'ONE_WAY',
    ...pickup,
    ...drop,
    paymentMethod: 'ONLINE',
  });
  const feed = await call('GET', '/partner/requests', driver.accessToken);
  const inFeed = feed.find((r: { id: string }) => r.id === active.id);
  assert.ok(inFeed && inFeed.awayKm !== null && inFeed.awayKm < 2, 'feed shows distance');
  await call('POST', `/partner/requests/${active.id}/accept`, driver.accessToken);
  await call('POST', `/chat/${active.id}`, cust.accessToken, { body: 'আমি গেটে দাঁড়িয়ে আছি' });
  const driverTrip = await call('GET', `/partner/trips/${active.id}`, driver.accessToken);
  assert.equal(driverTrip.unreadMessages, 1, 'driver sees unread chat');
  const chat = await call('GET', `/chat/${active.id}`, driver.accessToken);
  assert.equal(chat.messages.length, 1);
  assert.equal(chat.messages[0].mine, false);
  assert.equal(chat.messages[0].senderRole, 'customer');
  await call('POST', `/chat/${active.id}`, driver.accessToken, { body: 'আসছি, ২ মিনিট' });
  assert.equal(
    (await call('GET', `/partner/trips/${active.id}`, driver.accessToken)).unreadMessages,
    0,
  );
  await assert.rejects(call('GET', `/chat/${active.id}`, custA.accessToken), /403/);

  const share = await call('POST', `/trips/${active.id}/share`, cust.accessToken);
  assert.match(share.url, /\/share\//);
  const shared = await call('GET', `/share/${share.token}`);
  assert.equal(shared.code, active.code);
  assert.ok(shared.driverName && shared.driverLocation, 'family sees driver + live location');
  assert.equal(JSON.stringify(shared).includes(driver.me.id), false, 'no ids leak');

  await call('PUT', '/safety/contact', cust.accessToken, { name: 'Ammu', phone: '01811111111' });
  assert.equal((await call('GET', '/auth/me', cust.accessToken)).emergencyContact.name, 'Ammu');
  const sos = await call('POST', '/safety/sos', cust.accessToken, { tripId: active.id });
  assert.equal(sos.emergencyNumber, '999');
  assert.equal(sos.contactNotified, true);
  const alerts = await call('GET', '/admin/sos?status=OPEN', admin.accessToken);
  assert.ok(alerts.some((a: { id: string }) => a.id === sos.id));
  assert.ok((await call('GET', '/admin/stats', admin.accessToken)).openSos >= 1);
  await call('POST', `/admin/sos/${sos.id}/resolve`, admin.accessToken, { note: 'Called, all ok' });

  // Fraud check: driver starts the trip far from the pickup
  await call('POST', '/partner/location', driver.accessToken, { lat: 23.7, lng: 90.5 });
  await finish(active.id, ['IN_PROGRESS']);
  await new Promise((r) => setTimeout(r, 300));
  const flags = await call('GET', '/admin/flags', admin.accessToken);
  const flag = flags.find(
    (f: { kind: string; tripCode: string }) =>
      f.kind === 'START_FAR_FROM_PICKUP' && f.tripCode === active.code,
  );
  assert.ok(flag, 'far start flagged');
  await call('POST', `/admin/flags/${flag.id}/resolve`, admin.accessToken);
  await call('POST', '/partner/location', driver.accessToken, { lat: 23.733, lng: 90.417 });
  await finish(active.id, ['COMPLETED']);
  await assert.rejects(
    call('POST', `/chat/${active.id}`, cust.accessToken, { body: 'hi' }),
    /Chat is closed/,
  );

  // Nagad pays the trip
  const nagad = await call('POST', `/trips/${active.id}/pay`, cust.accessToken, {
    method: 'nagad',
  });
  assert.equal(nagad.gateway, 'nagad');
  assert.match(nagad.url, /\/payments\/nagad\/mock/);
  const nagadCb = await callback('nagad', new URL(nagad.url).searchParams.get('paymentID') ?? '');
  assert.match(nagadCb.headers.get('location') ?? '', /payment=success/);
  assert.equal((await call('GET', `/trips/${active.id}`, cust.accessToken)).paymentStatus, 'PAID');

  // Card pays wallet dues (SSLCommerz posts the form back)
  await call('POST', `/admin/wallets/${driver.me.id}/adjust`, admin.accessToken, {
    amount: -(100_000 + (await call('GET', '/partner/wallet', driver.accessToken)).balance),
    note: 'smoke dues',
  });
  const cardPay = await call('POST', '/partner/wallet/pay', driver.accessToken, {
    amount: 100_000,
    method: 'card',
  });
  const cardCb = await fetch(`${API}/payments/card/callback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ tran_id: cardPay.paymentID, status: 'VALID', val_id: 'x' }),
    redirect: 'manual',
  });
  assert.match(cardCb.headers.get('location') ?? '', /payment=success/);
  assert.equal((await call('GET', '/partner/wallet', driver.accessToken)).balance, 0);

  // Payouts: earnings out to bKash, admin sends and marks paid
  await call('POST', `/admin/wallets/${driver.me.id}/adjust`, admin.accessToken, {
    amount: 50_000,
    note: 'smoke earnings',
  });
  await assert.rejects(
    call('POST', '/partner/payouts', driver.accessToken, {
      amount: 5_000,
      method: 'bkash',
      account: '01712345678',
    }),
    /400/,
  );
  const payout = await call('POST', '/partner/payouts', driver.accessToken, {
    amount: 30_000,
    method: 'bkash',
    account: '01712345678',
  });
  let w3 = await call('GET', '/partner/wallet', driver.accessToken);
  assert.equal(w3.available, 20_000, 'pending payout kept aside');
  await assert.rejects(
    call('POST', '/partner/payouts', driver.accessToken, {
      amount: 30_000,
      method: 'nagad',
      account: '01712345678',
    }),
    /withdraw up to/,
  );
  const queue = await call('GET', '/admin/payouts?status=PENDING', admin.accessToken);
  assert.ok(queue.some((p: { id: string }) => p.id === payout.id));
  await call('POST', `/admin/payouts/${payout.id}/paid`, admin.accessToken, {
    reference: 'TRX123ABC',
  });
  w3 = await call('GET', '/partner/wallet', driver.accessToken);
  assert.equal(w3.balance, 20_000);
  assert.equal(w3.pendingPayouts, 0);

  // Earnings report
  const report = await call('GET', '/partner/reports?period=week', driver.accessToken);
  assert.equal(report.days.length, 7);
  assert.ok(report.trips >= 5);
  assert.equal(report.net, report.gross - report.commission);

  // Business account: apply, approve, team member books on the monthly bill
  await assert.rejects(
    call('POST', '/trips', cust.accessToken, {
      vehicleType: 'CAR',
      tripType: 'ONE_WAY',
      ...pickup,
      ...drop,
      paymentMethod: 'INVOICE',
    }),
    /NO_BUSINESS_ACCOUNT/,
  );
  const biz = await call('POST', '/business', cust.accessToken, {
    name: 'Karim Traders',
    phone: '01912345678',
    address: 'Mirpur, Dhaka',
  });
  assert.equal(biz.status, 'PENDING');
  await call('POST', `/admin/businesses/${biz.id}/approve`, admin.accessToken, {
    creditLimit: 2_000_000,
  });
  const memberPhone = `016${rand()}`;
  const team = await call('POST', '/business/members', cust.accessToken, {
    phone: memberPhone,
    name: 'Office Staff',
  });
  assert.equal(team.members.length, 2);
  const member = await login(memberPhone, 'Office Staff');
  const memberMe = await call('GET', '/auth/me', member.accessToken);
  assert.equal(memberMe.business.canInvoice, true);
  assert.equal(memberMe.business.isOwner, false);
  const bizTrip = await call('POST', '/trips', member.accessToken, {
    vehicleType: 'CAR',
    tripType: 'ONE_WAY',
    ...pickup,
    ...drop,
    paymentMethod: 'INVOICE',
  });
  assert.equal(bizTrip.businessName, 'Karim Traders');
  const w4 = (await call('GET', '/partner/wallet', driver.accessToken)).balance;
  await call('POST', `/partner/requests/${bizTrip.id}/accept`, driver.accessToken);
  await finish(bizTrip.id);
  const bizDone = await call('GET', `/trips/${bizTrip.id}`, member.accessToken);
  assert.equal(bizDone.paymentStatus, 'UNPAID');
  assert.equal(bizDone.amountDue, 0, 'invoice trips are not paid in the app');
  assert.equal(
    (await call('GET', '/partner/wallet', driver.accessToken)).balance - w4,
    bizDone.finalFare - bizDone.commission,
    'driver paid into wallet right away',
  );
  const statement = await call('GET', '/business/statement', cust.accessToken);
  assert.ok(statement.trips.some((t: { id: string }) => t.id === bizTrip.id));
  assert.ok(statement.unpaid > 0);
  await assert.rejects(call('GET', '/business/statement', member.accessToken), /403/);
  await call('POST', `/admin/businesses/${biz.id}/mark-paid`, admin.accessToken, {
    month: statement.month,
  });
  assert.equal(
    (await call('GET', `/trips/${bizTrip.id}`, member.accessToken)).paymentStatus,
    'PAID',
  );

  // Route insights: bid history on a long route → suggested fixed fare → one tap to fix
  const ctg = { dropAddress: 'GEC, Chattogram', dropLat: 22.3593, dropLng: 91.8215 };
  for (let i = 0; i < 5; i++) {
    const t = await call('POST', '/trips', cust.accessToken, {
      vehicleType: 'CAR',
      tripType: 'ONE_WAY',
      ...pickup,
      ...ctg,
    });
    assert.equal(t.status, 'BIDDING');
    const b = await call('POST', `/partner/requests/${t.id}/bid`, driver.accessToken, {
      amount: t.minBid + i * 10_000,
    });
    if (i === 4) {
      const view = await call('GET', `/trips/${t.id}`, cust.accessToken);
      assert.ok(view.typicalFare > 0, 'customer sees the usual price on this route');
    }
    await call('POST', `/trips/${t.id}/bids/${b.id}/accept`, cust.accessToken);
    await finish(t.id);
  }
  const insights = await call('GET', '/admin/insights/routes', admin.accessToken);
  const route = insights.find(
    (r: { vehicleType: string; fromArea: string; toArea: string }) =>
      r.vehicleType === 'CAR' && [r.fromArea, r.toArea].includes('Chattogram'),
  );
  assert.ok(route && route.trips >= 5 && route.suggested > 0, 'route suggestion');
  const faresBefore = await call('GET', '/fares/all', admin.accessToken);
  const fixed = await call('POST', '/admin/insights/routes/fix', admin.accessToken, {
    vehicleType: 'CAR',
    fromArea: route.fromArea,
    toArea: route.toArea,
    fare: route.suggested,
  });
  const fixedQuote = await call(
    'GET',
    `/fares/quote?vehicleType=CAR&tripType=ONE_WAY&pickupLat=${pickup.pickupLat}&pickupLng=${pickup.pickupLng}&dropLat=${ctg.dropLat}&dropLng=${ctg.dropLng}`,
  );
  assert.equal(fixedQuote.pricingMode, 'FIXED');
  assert.equal(fixedQuote.fare, route.suggested);
  // Put the route back the way it was so the smoke test can run again.
  const old = faresBefore.find((f: { id: string }) => f.id === fixed.id);
  if (old) {
    const { id: _id, vehicleType: _v, ...rest } = old;
    await call('PATCH', `/fares/${fixed.id}`, admin.accessToken, rest);
  } else {
    await call('PATCH', `/fares/${fixed.id}`, admin.accessToken, { isActive: false });
  }

  // Too many cancellations pause new bookings
  const flaky = await login(`015${rand()}`, 'Flaky');
  for (let i = 0; i < 6; i++) {
    const t = await call('POST', '/trips', flaky.accessToken, {
      vehicleType: 'BIKE',
      tripType: 'ONE_WAY',
      ...pickup,
      ...drop,
    });
    await call('POST', `/trips/${t.id}/cancel`, flaky.accessToken, {});
  }
  await assert.rejects(
    call('POST', '/trips', flaky.accessToken, {
      vehicleType: 'BIKE',
      tripType: 'ONE_WAY',
      ...pickup,
      ...drop,
    }),
    /TOO_MANY_CANCELS/,
  );

  // Admin analytics
  const analytics = await call('GET', '/admin/analytics?days=7', admin.accessToken);
  assert.equal(analytics.days.length, 7);
  assert.ok(analytics.totals.completed >= 5 && analytics.totals.commission > 0);
  assert.ok(analytics.byVehicle.length >= 1);

  await fleetSmoke(admin.accessToken, pickup, drop);

  console.log('✔ Phase 1 + 2 + 3 + fleet smoke test passed');
}

/**
 * Admin adds an approved driver in the field; that owner builds a fleet: invites a driver,
 * gives them a vehicle, and the trip's commission lands on the owner's wallet.
 */
async function fleetSmoke(
  adminToken: string,
  pickup: { pickupAddress: string; pickupLat: number; pickupLng: number },
  drop: { dropAddress: string; dropLat: number; dropLng: number },
) {
  const ownerPhone = `016${rand()}`;
  const regNo = `DHAKA METRO-NA ${rand().slice(0, 2)}-${rand().slice(0, 4)}`;
  const added = await call('POST', '/admin/partners', adminToken, {
    name: 'Fleet Owner',
    phone: ownerPhone,
    drivesSelf: true,
    licenseNumber: 'DK999',
    vehicle: { type: 'PICKUP', registrationNumber: regNo, photoUrls: [], paperUrls: [] },
  });
  assert.equal(added.status, 'ACTIVE');
  assert.equal(added.vehicles[0].status, 'ACTIVE');
  await assert.rejects(
    call('POST', '/admin/partners', adminToken, {
      name: 'Dup',
      phone: `016${rand()}`,
      drivesSelf: true,
      vehicle: { type: 'PICKUP', registrationNumber: regNo, photoUrls: [], paperUrls: [] },
    }),
    /already registered/,
  );

  // The owner's first login (one OTP + password) shows the account already approved
  const owner = await login(ownerPhone, '');
  let profile = await call('GET', '/partner/profile', owner.accessToken);
  assert.equal(profile.me.status, 'ACTIVE');
  const vehicleId = profile.vehicles[0].id as string;

  // Invite a driver by mobile number; the admin checks the licence
  const driverPhone = `013${rand()}`;
  let fleet = await call('POST', '/partner/fleet/drivers', owner.accessToken, {
    name: 'Fleet Driver',
    phone: driverPhone,
    licenseNumber: 'DK777',
  });
  const fd = fleet.drivers.find((d: { isMe: boolean }) => !d.isMe);
  assert.ok(fd && fd.status === 'PENDING_VERIFICATION', 'invited driver waits for approval');
  const pending = await call('GET', '/admin/partners?status=PENDING', adminToken);
  const listed = pending.find((p: { id: string }) => p.id === fd.id);
  assert.equal(listed?.fleetOwner?.name, 'Fleet Owner');
  await call('POST', `/admin/partners/${fd.id}/approve`, adminToken);

  // Owner gives the pickup to the driver; the owner can no longer go online on it
  fleet = await call('POST', `/partner/fleet/vehicles/${vehicleId}/driver`, owner.accessToken, {
    driverId: fd.id,
  });
  assert.equal(fleet.vehicles[0].driver.id, fd.id);
  await assert.rejects(
    call('POST', '/partner/online', owner.accessToken, { online: true }),
    /NO_ACTIVE_VEHICLE/,
  );

  const driver = await login(driverPhone, '');
  profile = await call('GET', '/partner/profile', driver.accessToken);
  assert.equal(profile.fleetOwner?.name, 'Fleet Owner');
  assert.equal(profile.vehicles[0].id, vehicleId);
  await call('POST', '/partner/online', driver.accessToken, {
    online: true,
    lat: 23.81,
    lng: 90.37,
  });
  profile = await call('GET', '/partner/profile', driver.accessToken);
  assert.equal(profile.online, true);

  // A customer books; the fleet driver does the trip (cash)
  const cust = await login(`014${rand()}`, 'Fleet Customer');
  const trip = await call('POST', '/trips', cust.accessToken, {
    vehicleType: 'PICKUP',
    tripType: 'ONE_WAY',
    ...pickup,
    ...drop,
  });
  await call('POST', `/partner/requests/${trip.id}/accept`, driver.accessToken);
  // Busy vehicle cannot change hands mid-trip
  await assert.rejects(
    call('POST', `/partner/fleet/vehicles/${vehicleId}/driver`, owner.accessToken, {
      driverId: null,
    }),
    /current trip/,
  );
  for (const status of ['DRIVER_ARRIVING', 'IN_PROGRESS', 'COMPLETED']) {
    await call('POST', `/partner/trips/${trip.id}/status`, driver.accessToken, { status });
  }
  const done = await call('GET', `/trips/${trip.id}`, cust.accessToken);
  assert.ok(done.commission > 0);

  // Commission is charged to the owner's wallet, not the driver's
  const ownerWallet = await call('GET', '/partner/wallet', owner.accessToken);
  assert.equal(ownerWallet.balance, -done.commission);
  const driverWallet = await call('GET', '/partner/wallet', driver.accessToken);
  assert.equal(driverWallet.balance, 0);

  // Per-vehicle and per-driver numbers
  fleet = await call('GET', '/partner/fleet', owner.accessToken);
  const net = done.finalFare + done.waitingCharge - done.commission;
  assert.deepEqual(fleet.vehicles[0].today, { trips: 1, earnings: net });
  const row = fleet.drivers.find((d: { id: string }) => d.id === fd.id);
  assert.deepEqual(row.month, { trips: 1, earnings: net });
  assert.equal(fleet.recentTrips[0].id, trip.id);

  // Remove the driver: the vehicle is free again for the owner
  fleet = await call('DELETE', `/partner/fleet/drivers/${fd.id}`, owner.accessToken);
  assert.equal(fleet.vehicles[0].driver, null);
  await call('POST', '/partner/online', owner.accessToken, { online: false });

  // Admin edits: fix the vehicle's details; someone with trips is only deactivated
  const edited = await call('PATCH', `/admin/vehicles/${vehicleId}`, adminToken, {
    brand: 'Tata',
    color: 'Blue',
  });
  assert.equal(edited.vehicles[0].brand, 'Tata');
  const gone = await call('DELETE', `/admin/partners/${added.id}`, adminToken);
  assert.equal(gone.result, 'deactivated');
  assert.equal(gone.partner.status, 'BLOCKED');
  assert.equal(gone.partner.vehicles[0].status, 'INACTIVE');

  // Owner added without a vehicle; edit, then delete for good (no history)
  const bare = await call('POST', '/admin/partners', adminToken, {
    name: 'Bare Owner',
    phone: `015${rand()}`,
    drivesSelf: false,
  });
  assert.equal(bare.vehicles.length, 0);
  const newPhone = `015${rand()}`;
  const renamed = await call('PATCH', `/admin/partners/${bare.id}`, adminToken, {
    name: 'Bare Owner 2',
    phone: newPhone,
  });
  assert.equal(renamed.name, 'Bare Owner 2');
  assert.equal(renamed.phone, `+88${newPhone}`);
  const deleted = await call('DELETE', `/admin/partners/${bare.id}`, adminToken);
  assert.equal(deleted.result, 'deleted');
}

main().catch((error) => {
  console.error('✖', error);
  process.exit(1);
});
