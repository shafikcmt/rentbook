/**
 * Pure fare & wallet rules shared by API, web and mobile apps.
 *
 * All money values are integers in poisha (1 BDT = 100 poisha) to avoid floating point errors.
 */

export interface FareRange {
  /** Admin-defined minimum fare (poisha) */
  min: number;
  /** Admin-defined maximum fare (poisha) */
  max: number;
}

/** Owners may only bid inside the admin-defined min/max range. */
export function isBidWithinRange(amount: number, range: FareRange): boolean {
  return Number.isInteger(amount) && amount >= range.min && amount <= range.max;
}

/** Clamp an amount into the admin-defined range. */
export function clampToRange(amount: number, range: FareRange): number {
  return Math.min(Math.max(amount, range.min), range.max);
}

export interface WaitingChargeInput {
  /** Total minutes the driver waited */
  waitedMinutes: number;
  /** Waiting charge per started hour (poisha) */
  perHour: number;
  /** Free waiting minutes before charge starts */
  freeMinutes?: number;
}

/** Waiting charge for car-rent up-down trips, billed per started hour after the free minutes. */
export function calculateWaitingCharge({
  waitedMinutes,
  perHour,
  freeMinutes = 0,
}: WaitingChargeInput): number {
  const billable = Math.max(0, waitedMinutes - freeMinutes);
  if (billable === 0) return 0;
  return Math.ceil(billable / 60) * perHour;
}

/** Platform commission, rounded to whole taka so wallets never show paisa. */
export function calculateCommission(fare: number, ratePercent: number): number {
  return Math.round((fare * ratePercent) / 100 / 100) * 100;
}

/**
 * Cash trips push the driver's wallet negative by the commission.
 * When the balance falls below `-negativeLimit` the account must be blocked until paid (bKash).
 */
export function isWalletOverLimit(balance: number, negativeLimit: number): boolean {
  return balance < -Math.abs(negativeLimit);
}

/**
 * "১,২০০ টাকা" (bn) or "৳1,200" (en).
 * Bangla uses the word টাকা: in Bangla fonts the ৳ sign looks too much like ৬ next to Bangla digits.
 */
export function formatTaka(poisha: number, locale: 'bn' | 'en' = 'bn'): string {
  const sign = poisha < 0 ? '-' : '';
  const amount = new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-BD', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Math.abs(poisha) / 100);
  return locale === 'bn' ? `${sign}${amount} টাকা` : `${sign}৳${amount}`;
}
