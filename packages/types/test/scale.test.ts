import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  availableForPayout,
  billingMonth,
  calculateFixedFare,
  canBookOnInvoice,
  canRequestPayout,
  etaMinutes,
  isFarFrom,
  isTooFast,
  matchingWaves,
  median,
  monthRange,
  priceFairness,
  rankCandidates,
  settleTrip,
  suggestFixedFare,
} from '../src/index.ts';

test('eta is never below 2 minutes and grows with distance', () => {
  assert.equal(etaMinutes(0), 2);
  assert.equal(etaMinutes(3), 11);
  assert.ok(etaMinutes(10) > etaMinutes(3));
});

test('nearest driver first, rating breaks near-ties only', () => {
  const ranked = rankCandidates([
    { userId: 'far', distanceM: 4000, rating: 5 },
    { userId: 'nearLow', distanceM: 300, rating: 3.5 },
    { userId: 'nearHigh', distanceM: 450, rating: 4.9 },
  ]);
  assert.deepEqual(
    ranked.map((r) => r.userId),
    ['nearHigh', 'nearLow', 'far'],
  );
});

test('matching waves send the nearest few first', () => {
  const list = Array.from({ length: 8 }, (_, i) => ({
    userId: `d${i}`,
    distanceM: (8 - i) * 1000,
    rating: null,
  }));
  const { first, rest } = matchingWaves(list, 3);
  assert.deepEqual(
    first.map((d) => d.userId),
    ['d7', 'd6', 'd5'],
  );
  assert.equal(rest.length, 5);
});

test('median and fixed route suggestion', () => {
  assert.equal(median([]), 0);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([1, 2, 3, 4]), 3); // rounds 2.5 up
  assert.equal(suggestFixedFare([1_200_000, 1_300_000]), null);
  assert.equal(
    suggestFixedFare([1_200_000, 1_230_000, 1_260_000, 1_310_000, 1_500_000]),
    1_260_000,
  );
  assert.equal(
    suggestFixedFare([1_234_000, 1_234_000, 1_234_000, 1_234_000, 1_234_000]),
    1_235_000,
  );
});

test('flat route fare: one price, doubled for up-down', () => {
  const rule = { baseFare: 1_200_000, perKm: 0, minFare: 1_200_000 };
  assert.equal(calculateFixedFare(rule, 250), 1_200_000);
  assert.equal(calculateFixedFare(rule, 250, 'ROUND_TRIP'), 2_400_000);
});

test('price fairness against the usual route price', () => {
  assert.equal(priceFairness(900_000, 1_000_000), 'fair');
  assert.equal(priceFairness(850_000, 1_000_000), 'low');
  assert.equal(priceFairness(1_150_000, 1_000_000), 'high');
  assert.equal(priceFairness(5, 0), 'fair');
});

test('payouts keep pending requests aside and respect the minimum', () => {
  assert.equal(availableForPayout(50_000, 20_000), 30_000);
  assert.equal(availableForPayout(-5_000, 0), 0);
  assert.equal(canRequestPayout(10_000, 50_000, 0), true);
  assert.equal(canRequestPayout(5_000, 50_000, 0), false);
  assert.equal(canRequestPayout(40_000, 50_000, 20_000), false);
});

test('invoice trips settle like online payments', () => {
  const s = settleTrip({
    fare: 100_000,
    waitingCharge: 0,
    discount: 0,
    commissionPct: 10,
    paymentMethod: 'INVOICE',
  });
  assert.equal(s.walletDelta, 90_000);
  assert.equal(canBookOnInvoice(4_000_000, 5_000_000), true);
  assert.equal(canBookOnInvoice(5_000_000, 5_000_000), false);
});

test('billing month uses Bangladesh time', () => {
  // 31 Dec 20:00 UTC is already 1 Jan in Dhaka
  assert.equal(billingMonth(new Date('2026-12-31T20:00:00Z')), '2027-01');
  const r = monthRange('2026-12');
  assert.equal(r.from.toISOString(), '2026-11-30T18:00:00.000Z');
  assert.equal(r.to.toISOString(), '2026-12-31T18:00:00.000Z');
});

test('fraud checks: far start and impossible speed', () => {
  const now = new Date('2026-12-20T10:00:00Z');
  const pickup = { lat: 23.8069, lng: 90.3687 };
  const fix = { lat: 23.733, lng: 90.4172, at: new Date('2026-12-20T09:58:00Z') };
  assert.equal(isFarFrom(fix, pickup, 2, now), true);
  assert.equal(isFarFrom({ ...fix, at: new Date('2026-12-20T09:00:00Z') }, pickup, 2, now), false);
  assert.equal(isFarFrom(null, pickup, 2, now), false);
  const started = new Date('2026-12-20T09:50:00Z');
  assert.equal(isTooFast(40, started, now), true); // 40 km in 10 min
  assert.equal(isTooFast(10, started, now), false); // 60 km/h
  assert.equal(isTooFast(2, started, now), false); // short trips never flag
});

test('a picked driver has a fixed request alone for a short time', async () => {
  const { isHeldForPreferred, PREFERRED_DRIVER_SECONDS } = await import('../src/index.ts');
  const createdAt = new Date('2026-01-01T10:00:00Z');
  const trip = { preferredDriverId: 'me', pricingMode: 'FIXED', createdAt };
  const soon = new Date(createdAt.getTime() + 10_000);
  const later = new Date(createdAt.getTime() + PREFERRED_DRIVER_SECONDS * 1000 + 1);
  assert.equal(isHeldForPreferred(trip, 'other', soon), true);
  assert.equal(isHeldForPreferred(trip, 'me', soon), false);
  assert.equal(isHeldForPreferred(trip, 'other', later), false);
  assert.equal(isHeldForPreferred({ ...trip, pricingMode: 'BIDDING' }, 'other', soon), false);
  assert.equal(isHeldForPreferred({ ...trip, preferredDriverId: null }, 'other', soon), false);
});
