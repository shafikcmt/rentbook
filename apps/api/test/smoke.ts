/**
 * End-to-end smoke test of the Phase 1 flow against a running API (SMS_PROVIDER=console).
 *   pnpm --filter @rentbook/api smoke            (API on http://localhost:4000)
 *   API_URL=https://api.example.com pnpm --filter @rentbook/api smoke
 *
 * Covers: OTP login, quote, fixed trip, partner sign-up, admin approval, accept,
 * status steps, cash completion + commission, bidding route, bKash (mock) dues payment.
 * Phase 2: live location, online (bKash) trip payment, ratings both ways, support tickets, push tokens.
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

async function login(phone: string, name: string, ref?: string) {
  const otp = await call('POST', '/auth/otp/request', undefined, { phone });
  assert.ok(otp.devCode, 'Set SMS_PROVIDER=console to run the smoke test');
  const res = await call('POST', '/auth/otp/verify', undefined, {
    phone,
    code: otp.devCode,
    name,
    ref,
  });
  return res as { accessToken: string; me: { id: string; referralCode: string } };
}

async function main() {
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

  console.log('✔ Phase 1 + 2 smoke test passed');
}

main().catch((error) => {
  console.error('✖', error);
  process.exit(1);
});
