/**
 * Pure trip rules shared by the API and the UIs.
 * The API is the source of truth; UIs call these only to preview.
 * Money is always an integer in poisha (1 BDT = 100 poisha).
 */
import { calculateCommission, calculateWaitingCharge } from './fare.js';
import type { PaymentMethod, PricingMode, TripStatus, TripType } from './enums.js';

export interface LatLng {
  lat: number;
  lng: number;
}

/** Straight-line distance between two points in km (haversine). */
export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** "2.4 km away": straight-line distance from the driver to a pickup, one decimal. */
export function awayKm(from: LatLng, pickup: LatLng): number {
  return Math.round(haversineKm(from, pickup) * 10) / 10;
}

/**
 * Road distance estimate when no maps provider is configured.
 * Bangladesh roads wind around rivers, so straight-line distance is multiplied by a road factor.
 */
export const ROAD_FACTOR = 1.35;

export function estimateRoadKm(a: LatLng, b: LatLng): number {
  return Math.max(1, Math.round(haversineKm(a, b) * ROAD_FACTOR * 10) / 10);
}

/** Trips longer than this (km) use capped bidding unless the admin set a fixed route fare. */
export const LONG_TRIP_KM = 60;

export function decidePricingMode(distanceKm: number, longTripKm = LONG_TRIP_KM): PricingMode {
  return distanceKm > longTripKm ? 'BIDDING' : 'FIXED';
}

export interface FixedFareRule {
  baseFare: number;
  perKm: number;
  minFare: number;
  maxFare?: number;
}

/** Fixed fare for a short trip: base + per-km × distance, never below the admin minimum. */
export function calculateFixedFare(
  rule: FixedFareRule,
  distanceKm: number,
  tripType: TripType = 'ONE_WAY',
): number {
  const isRound = tripType === 'ROUND_TRIP';
  // Flat route price (popular long route made fixed by the admin): up-down pays it twice.
  if (rule.perKm === 0) return Math.max(rule.baseFare * (isRound ? 2 : 1), rule.minFare);
  // Up-down trips cover the road twice.
  const km = isRound ? distanceKm * 2 : distanceKm;
  // Round to whole taka: nobody pays poisha in cash.
  const raw = Math.round((rule.baseFare + rule.perKm * km) / 100) * 100;
  return Math.max(raw, rule.minFare);
}

/**
 * Suggested bid range for a long route. Stays inside the admin min/max,
 * centred on what the fixed formula would give, so customers see a fair ballpark.
 */
export function suggestedBidRange(
  rule: FixedFareRule & { maxFare: number },
  distanceKm: number,
  tripType: TripType = 'ONE_WAY',
): { min: number; max: number } {
  const center = calculateFixedFare(rule, distanceKm, tripType);
  const min = Math.max(rule.minFare, Math.round((center * 0.8) / 1000) * 1000);
  const max = Math.min(rule.maxFare, Math.max(min, Math.round((center * 1.2) / 1000) * 1000));
  return { min, max };
}

/** Estimated waiting charge shown before booking an up-down trip. */
export function estimateWaitingCharge(waitHours: number, perHour: number, freeMinutes = 0): number {
  return calculateWaitingCharge({
    waitedMinutes: Math.max(0, waitHours) * 60,
    perHour,
    freeMinutes,
  });
}

export interface SettlementInput {
  /** Agreed fare (fixed fare or accepted bid), poisha */
  fare: number;
  /** Waiting charge for up-down trips, poisha */
  waitingCharge: number;
  /** Platform-funded discount (referral), poisha */
  discount: number;
  /** Commission percent, e.g. 12 */
  commissionPct: number;
  paymentMethod: PaymentMethod;
}

export interface Settlement {
  /** Fare + waiting charge, before discount */
  total: number;
  /** What the customer pays */
  customerPays: number;
  /** Platform commission on the total */
  commission: number;
  /**
   * Change to the driver wallet (poisha).
   * Cash: driver keeps the cash, owes commission, gets the discount back → discount − commission.
   * Online: platform collected everything → total − commission.
   */
  walletDelta: number;
}

/** How money moves when a trip completes. */
export function settleTrip(input: SettlementInput): Settlement {
  const total = input.fare + input.waitingCharge;
  const discount = Math.min(input.discount, total);
  const commission = calculateCommission(total, input.commissionPct);
  const customerPays = total - discount;
  const walletDelta = input.paymentMethod === 'CASH' ? discount - commission : total - commission;
  return { total, customerPays, commission, walletDelta };
}

/** Status steps a driver moves a trip through. */
const NEXT_STATUS: Partial<Record<TripStatus, TripStatus[]>> = {
  ACCEPTED: ['DRIVER_ARRIVING', 'IN_PROGRESS'],
  DRIVER_ARRIVING: ['IN_PROGRESS'],
  IN_PROGRESS: ['WAITING', 'COMPLETED'],
  WAITING: ['IN_PROGRESS', 'COMPLETED'],
};

export function canDriverMoveTo(from: TripStatus, to: TripStatus, tripType: TripType): boolean {
  if (to === 'WAITING' && tripType !== 'ROUND_TRIP') return false;
  return NEXT_STATUS[from]?.includes(to) ?? false;
}

/** The customer can cancel any time before the trip starts. */
export function canCustomerCancel(status: TripStatus): boolean {
  return (
    status === 'REQUESTED' ||
    status === 'BIDDING' ||
    status === 'ACCEPTED' ||
    status === 'DRIVER_ARRIVING'
  );
}

export const ACTIVE_TRIP_STATUSES: TripStatus[] = [
  'ACCEPTED',
  'DRIVER_ARRIVING',
  'IN_PROGRESS',
  'WAITING',
];
export const OPEN_TRIP_STATUSES: TripStatus[] = ['REQUESTED', 'BIDDING'];

/**
 * Normalise a Bangladeshi mobile number to +8801XXXXXXXXX.
 * Returns null if it is not a valid BD mobile number.
 */
export function normalizeBdPhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, '');
  const local = digits.startsWith('880')
    ? digits.slice(2)
    : digits.startsWith('0')
      ? digits
      : `0${digits}`;
  return /^01[3-9]\d{8}$/.test(local) ? `+88${local}` : null;
}

/** +8801712345678 → 01712345678 */
export function localBdPhone(phone: string): string {
  return phone.startsWith('+88') ? phone.slice(3) : phone;
}

/** Partner-site login link that opens with the driver's number already filled in. */
export function partnerLoginLink(partnerUrl: string, locale: string, phone: string): string {
  return `${partnerUrl.replace(/\/$/, '')}/${locale}?phone=${localBdPhone(phone)}`;
}

/** WhatsApp chat with a Bangladeshi number and a ready-made message. */
export function whatsappLink(phone: string, text: string): string {
  const normalized = normalizeBdPhone(phone) ?? phone;
  return `https://wa.me/${normalized.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
}

/** Stars are whole numbers from 1 to 5. */
export function isValidStars(stars: number): boolean {
  return Number.isInteger(stars) && stars >= 1 && stars <= 5;
}

/** Running average after one more rating, rounded to 2 decimals. */
export function addRating(
  current: { avg: number; count: number },
  stars: number,
): { avg: number; count: number } {
  const count = current.count + 1;
  const avg = Math.round(((current.avg * current.count + stars) / count) * 100) / 100;
  return { avg, count };
}

/** Minutes before a scheduled trip when the customer and driver get a reminder. */
export const REMINDER_MINUTES = 60;

/** Should a scheduled trip get its reminder now? */
export function isReminderDue(scheduledAt: Date, now: Date = new Date()): boolean {
  const diff = scheduledAt.getTime() - now.getTime();
  return diff > 0 && diff <= REMINDER_MINUTES * 60_000;
}

/** What a bid means to the driver who sent it. */
export type BidOutcome = 'WAITING' | 'WON' | 'LOST' | 'WITHDRAWN' | 'TRIP_CANCELLED';

export function bidOutcome(bidStatus: string, tripStatus: string): BidOutcome {
  if (bidStatus === 'WITHDRAWN') return 'WITHDRAWN';
  if (tripStatus === 'CANCELLED') return 'TRIP_CANCELLED';
  if (bidStatus === 'ACCEPTED') return 'WON';
  return bidStatus === 'PENDING' && tripStatus === 'BIDDING' ? 'WAITING' : 'LOST';
}
