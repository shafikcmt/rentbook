/**
 * Phase 3 rules: smart matching, fair pricing, fixed route fares, payouts and fraud checks.
 * Pure functions shared by the API (source of truth) and the UIs (preview only).
 * Money is always an integer in poisha.
 */
import { haversineKm, ROAD_FACTOR, type LatLng } from './trip.js';

// ---------------------------------------------------------------------------
// Smart matching
// ---------------------------------------------------------------------------

export interface MatchCandidate {
  userId: string;
  /** Distance from the vehicle to the pickup, metres */
  distanceM: number;
  /** Average stars, null when not rated yet */
  rating: number | null;
}

/** Average city speed used for "arrives in ~N min" (Bangladesh traffic, km/h). */
export const CITY_SPEED_KMH = 18;
const HIGHWAY_SPEED_KMH = 40;

/** Minutes for a vehicle `km` away to reach the pickup. Always at least 2. */
export function etaMinutes(km: number): number {
  return Math.max(2, Math.round((km / CITY_SPEED_KMH) * 60) + 1);
}

/**
 * Nearest first. Within ~500 m of each other the better rated driver goes first,
 * so good drivers get a small edge without sending anyone across town.
 */
export function rankCandidates<T extends MatchCandidate>(list: T[]): T[] {
  const bucket = (m: number) => Math.floor(m / 500);
  return [...list].sort(
    (a, b) =>
      bucket(a.distanceM) - bucket(b.distanceM) ||
      (b.rating ?? 4) - (a.rating ?? 4) ||
      a.distanceM - b.distanceM,
  );
}

/** First wave: the nearest few drivers get the request alone for a short head start. */
export const FIRST_WAVE_SIZE = 5;
export const FIRST_WAVE_SECONDS = 45;

/** Split ranked drivers into the first wave (nearest) and everyone else (sent if nobody accepts). */
export function matchingWaves<T extends MatchCandidate>(
  list: T[],
  firstWave = FIRST_WAVE_SIZE,
): { first: T[]; rest: T[] } {
  const ranked = rankCandidates(list);
  return { first: ranked.slice(0, firstWave), rest: ranked.slice(firstWave) };
}

// ---------------------------------------------------------------------------
// Fair pricing (no surge, ever) and fixed fares for popular long routes
// ---------------------------------------------------------------------------

/** Middle value (average of the two middle values for an even count). 0 for an empty list. */
export function median(values: number[]): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : Math.round((s[mid - 1]! + s[mid]!) / 2);
}

/** Accepted bids needed on a route before RentBook suggests a fixed fare for it. */
export const FIXED_ROUTE_MIN_TRIPS = 5;

/**
 * Suggested fixed fare for a long route from the accepted bids on it:
 * the median, rounded to the nearest ৳50. Null until there are enough trips.
 */
export function suggestFixedFare(
  acceptedBids: number[],
  minTrips = FIXED_ROUTE_MIN_TRIPS,
): number | null {
  if (acceptedBids.length < minTrips) return null;
  return Math.round(median(acceptedBids) / 5000) * 5000;
}

export type PriceFairness = 'low' | 'fair' | 'high';

/** Compare a bid with what this route usually costs (±10% counts as fair). */
export function priceFairness(amount: number, typical: number): PriceFairness {
  if (typical <= 0) return 'fair';
  if (amount < typical * 0.9) return 'low';
  if (amount > typical * 1.1) return 'high';
  return 'fair';
}

// ---------------------------------------------------------------------------
// Driver payouts
// ---------------------------------------------------------------------------

/** Smallest payout a driver can ask for (৳100). */
export const MIN_PAYOUT = 10_000;

/** What a driver can still withdraw: balance minus payouts already waiting. Never negative. */
export function availableForPayout(balance: number, pendingPayouts: number): number {
  return Math.max(0, balance - Math.abs(pendingPayouts));
}

export function canRequestPayout(amount: number, balance: number, pendingPayouts: number): boolean {
  return (
    Number.isInteger(amount) &&
    amount >= MIN_PAYOUT &&
    amount <= availableForPayout(balance, pendingPayouts)
  );
}

// ---------------------------------------------------------------------------
// Business accounts (monthly bill)
// ---------------------------------------------------------------------------

/** A business can book on its monthly bill while the unpaid amount stays under its limit. */
export function canBookOnInvoice(unpaid: number, creditLimit: number): boolean {
  return unpaid < creditLimit;
}

/** "2026-12" for a date (Bangladesh time, UTC+6). */
export function billingMonth(date: Date): string {
  const bd = new Date(date.getTime() + 6 * 3_600_000);
  return `${bd.getUTCFullYear()}-${String(bd.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** UTC start and end of a billing month ("2026-12") in Bangladesh time. */
export function monthRange(month: string): { from: Date; to: Date } {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const from = new Date(Date.UTC(y, m - 1, 1) - 6 * 3_600_000);
  const to = new Date(Date.UTC(y, m, 1) - 6 * 3_600_000);
  return { from, to };
}

// ---------------------------------------------------------------------------
// Safety & fraud checks
// ---------------------------------------------------------------------------

export const FRAUD_KINDS = [
  'START_FAR_FROM_PICKUP',
  'COMPLETE_FAR_FROM_DROP',
  'TOO_FAST',
  'MANY_CANCELS',
  'MANY_RELEASES',
] as const;
export type FraudKind = (typeof FRAUD_KINDS)[number];

export const FRAUD_LIMITS = {
  /** Driver starts the trip more than this far from the pickup (km) */
  startFarKm: 2,
  /** Driver completes the trip more than this far from the drop (km) */
  completeFarKm: 3,
  /** Average speed above this (km/h) on a trip longer than 3 km is impossible on BD roads */
  maxSpeedKmh: 100,
  /** Customer cancellations in 24 h before a flag */
  cancelsFlag: 4,
  /** Customer cancellations in 24 h before new bookings pause */
  cancelsBlock: 6,
  /** Driver releases (gives back accepted trips) in 24 h before a flag */
  releasesFlag: 3,
  /** A GPS fix older than this (minutes) is too old to judge position */
  freshFixMinutes: 5,
} as const;

/** Is the driver's last GPS fix too far from where they say they are? Unknown/old fixes never flag. */
export function isFarFrom(
  fix: (LatLng & { at: Date }) | null,
  target: LatLng,
  limitKm: number,
  now: Date = new Date(),
): boolean {
  if (!fix) return false;
  if (now.getTime() - fix.at.getTime() > FRAUD_LIMITS.freshFixMinutes * 60_000) return false;
  return haversineKm(fix, target) > limitKm;
}

/** Trip finished faster than physically possible for its distance. */
export function isTooFast(
  distanceKm: number | null,
  startedAt: Date | null,
  endedAt: Date,
): boolean {
  if (!distanceKm || distanceKm <= 3 || !startedAt) return false;
  const hours = (endedAt.getTime() - startedAt.getTime()) / 3_600_000;
  if (hours <= 0) return true;
  return distanceKm / hours > FRAUD_LIMITS.maxSpeedKmh;
}

/** Bangladesh national emergency number. */
export const EMERGENCY_NUMBER = '999';

/** A shared trip link stops showing the live map this long after the trip ends. */
export const SHARE_LINK_HOURS_AFTER_END = 1;

/** Trip statuses where the customer and driver can chat. */
export const CHAT_OPEN_STATUSES = [
  'ACCEPTED',
  'DRIVER_ARRIVING',
  'IN_PROGRESS',
  'WAITING',
] as const;

// ---------------------------------------------------------------------------
// "Call this vehicle": the customer taps a nearby vehicle on the booking form
// ---------------------------------------------------------------------------

/** Seconds the picked driver has the request alone before everyone nearby gets it. */
export const PREFERRED_DRIVER_SECONDS = 45;

/**
 * True while a fixed-fare request is held for the driver the customer picked,
 * so other drivers neither see nor accept it yet. Bidding requests are never held.
 */
export function isHeldForPreferred(
  trip: { preferredDriverId: string | null; pricingMode: string; createdAt: Date },
  viewerId: string,
  now: Date = new Date(),
): boolean {
  if (!trip.preferredDriverId || trip.preferredDriverId === viewerId) return false;
  if (trip.pricingMode !== 'FIXED') return false;
  return now.getTime() - trip.createdAt.getTime() < PREFERRED_DRIVER_SECONDS * 1000;
}

/** Driving time over any distance: the first 10 km at city speed, the rest on the highway. */
export function travelMinutes(km: number): number {
  const city = Math.min(km, 10);
  return Math.max(2, Math.round((city / CITY_SPEED_KMH + (km - city) / HIGHWAY_SPEED_KMH) * 60));
}

/** "35 minutes" or "2 hours 10 minutes", in the reader's language. */
export function travelTimeText(
  minutes: number,
  words: { hours: string; minutes: string },
  num: (n: number) => string,
): string {
  // Nobody needs "4 hours 37 minutes": round long trips to 10 minutes.
  const total = minutes >= 60 ? Math.round(minutes / 10) * 10 : minutes;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return [h ? `${num(h)} ${words.hours}` : '', m || !h ? `${num(m)} ${words.minutes}` : '']
    .filter(Boolean)
    .join(' ');
}

/** How far the driver still is from the next stop, from their live position. */
export function driverProgress(trip: {
  status: string;
  pickupLat: number;
  pickupLng: number;
  dropLat: number;
  dropLng: number;
  driverLocation?: LatLng | null;
}): { to: 'pickup' | 'drop'; km: number; minutes: number } | null {
  if (!trip.driverLocation) return null;
  const started = trip.status === 'IN_PROGRESS' || trip.status === 'WAITING';
  if (!started && trip.status !== 'ACCEPTED' && trip.status !== 'DRIVER_ARRIVING') return null;
  const stop = started
    ? { lat: trip.dropLat, lng: trip.dropLng }
    : { lat: trip.pickupLat, lng: trip.pickupLng };
  const km = haversineKm(trip.driverLocation, stop) * ROAD_FACTOR;
  return {
    to: started ? 'drop' : 'pickup',
    km: Math.round(km * 10) / 10,
    minutes: travelMinutes(km),
  };
}
