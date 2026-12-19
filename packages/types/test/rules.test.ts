import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  calculateCommission,
  addRating,
  isReminderDue,
  isValidStars,
  calculateFixedFare,
  calculateWaitingCharge,
  canCustomerCancel,
  canDriverMoveTo,
  decidePricingMode,
  estimateRoadKm,
  formatTaka,
  isBidWithinRange,
  isWalletOverLimit,
  nearestDistrict,
  normalizeBdPhone,
  partnerLoginLink,
  whatsappLink,
  settleTrip,
  suggestedBidRange,
} from '../src/index.js';

const car = { baseFare: 8000, perKm: 3500, minFare: 20000, maxFare: 1200000 };

test('fixed fare never goes below the minimum', () => {
  assert.equal(calculateFixedFare(car, 1), 20000);
  assert.equal(calculateFixedFare(car, 10), 8000 + 35000);
  assert.equal(calculateFixedFare(car, 10, 'ROUND_TRIP'), 8000 + 70000);
});

test('bid range stays inside admin min/max', () => {
  const r = suggestedBidRange(car, 260);
  assert.ok(r.min >= car.minFare && r.max <= car.maxFare && r.min <= r.max);
  assert.ok(isBidWithinRange(r.min, r));
  assert.ok(!isBidWithinRange(r.max + 1, r));
});

test('waiting charge per started hour after free minutes', () => {
  assert.equal(calculateWaitingCharge({ waitedMinutes: 30, perHour: 20000, freeMinutes: 30 }), 0);
  assert.equal(
    calculateWaitingCharge({ waitedMinutes: 31, perHour: 20000, freeMinutes: 30 }),
    20000,
  );
  assert.equal(
    calculateWaitingCharge({ waitedMinutes: 150, perHour: 20000, freeMinutes: 30 }),
    40000,
  );
});

test('cash settlement debits commission and refunds discount', () => {
  const s = settleTrip({
    fare: 100000,
    waitingCharge: 20000,
    discount: 5000,
    commissionPct: 12,
    paymentMethod: 'CASH',
  });
  assert.equal(s.total, 120000);
  assert.equal(s.commission, 14400);
  assert.equal(s.customerPays, 115000);
  assert.equal(s.walletDelta, 5000 - 14400);
  // Driver ends with cash + wallet = total - commission
  assert.equal(s.customerPays + s.walletDelta, s.total - s.commission);
});

test('online settlement credits fare minus commission', () => {
  const s = settleTrip({
    fare: 100000,
    waitingCharge: 0,
    discount: 0,
    commissionPct: 10,
    paymentMethod: 'ONLINE',
  });
  assert.equal(s.walletDelta, 90000);
});

test('wallet block when over negative limit', () => {
  assert.equal(isWalletOverLimit(-100000, 100000), false);
  assert.equal(isWalletOverLimit(-100001, 100000), true);
});

test('pricing mode and distances', () => {
  assert.equal(decidePricingMode(20), 'FIXED');
  assert.equal(decidePricingMode(250), 'BIDDING');
  const km = estimateRoadKm({ lat: 23.8103, lng: 90.4125 }, { lat: 22.3569, lng: 91.7832 });
  assert.ok(km > 250 && km < 320, `Dhaka-Chattogram ${km}`);
  assert.equal(nearestDistrict({ lat: 24.9, lng: 91.87 }).slug, 'sylhet');
});

test('trip status rules', () => {
  assert.ok(canDriverMoveTo('ACCEPTED', 'DRIVER_ARRIVING', 'ONE_WAY'));
  assert.ok(!canDriverMoveTo('IN_PROGRESS', 'WAITING', 'ONE_WAY'));
  assert.ok(canDriverMoveTo('IN_PROGRESS', 'WAITING', 'ROUND_TRIP'));
  assert.ok(!canDriverMoveTo('COMPLETED', 'IN_PROGRESS', 'ONE_WAY'));
  assert.ok(canCustomerCancel('BIDDING'));
  assert.ok(!canCustomerCancel('IN_PROGRESS'));
});

test('phone normalisation', () => {
  assert.equal(normalizeBdPhone('01712345678'), '+8801712345678');
  assert.equal(normalizeBdPhone('+880 1712-345678'), '+8801712345678');
  assert.equal(normalizeBdPhone('8801712345678'), '+8801712345678');
  assert.equal(normalizeBdPhone('1712345678'), '+8801712345678');
  assert.equal(normalizeBdPhone('01212345678'), null);
});

test('fixed fare is whole taka', () => {
  assert.equal(calculateFixedFare(car, 12.37) % 100, 0);
});

test('taka formatting', () => {
  assert.equal(formatTaka(120000, 'en'), '৳1,200');
  assert.equal(formatTaka(-5000, 'en'), '-৳50');
  assert.equal(formatTaka(120000, 'bn'), '১,২০০ টাকা');
});

test('ratings average and reminders', () => {
  assert.equal(isValidStars(5), true);
  assert.equal(isValidStars(0), false);
  assert.equal(isValidStars(4.5), false);
  assert.deepEqual(addRating({ avg: 0, count: 0 }, 4), { avg: 4, count: 1 });
  assert.deepEqual(addRating({ avg: 4, count: 1 }, 5), { avg: 4.5, count: 2 });
  const now = new Date('2026-12-18T10:00:00Z');
  assert.equal(isReminderDue(new Date('2026-12-18T10:30:00Z'), now), true);
  assert.equal(isReminderDue(new Date('2026-12-18T12:00:00Z'), now), false);
  assert.equal(isReminderDue(new Date('2026-12-18T09:59:00Z'), now), false);
});

test('commission is whole taka', () => {
  assert.equal(calculateCommission(53200, 12), 6400); // 63.84 → 64 taka
  assert.equal(calculateCommission(180000, 12), 21600);
});

test('driver invite links', () => {
  assert.equal(
    partnerLoginLink('https://p.example/', 'bn', '+8801712345678'),
    'https://p.example/bn?phone=01712345678',
  );
  assert.equal(
    whatsappLink('01712345678', 'হ্যালো link'),
    `https://wa.me/8801712345678?text=${encodeURIComponent('হ্যালো link')}`,
  );
});
