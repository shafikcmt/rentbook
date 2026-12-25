/** A box around Bangladesh, with a little room at the borders. */
const BD = { south: 20.4, north: 26.8, west: 87.9, east: 92.8 };

/** A position guessed from the network can be a whole city off; real GPS is far under this. */
export const MAX_FIX_ERROR_M = 5000;
/** Worse than this, a pickup point needs the customer to check the pin. */
export const GOOD_FIX_ERROR_M = 500;

export type LocationProblem = 'outside' | 'coarse';

export function isInBangladesh(p: { lat: number; lng: number }): boolean {
  return p.lat >= BD.south && p.lat <= BD.north && p.lng >= BD.west && p.lng <= BD.east;
}

/**
 * Can this device position be trusted? A VPN or a computer without GPS reports a place in
 * another country (`outside`) or a guess that is kilometres off (`coarse`).
 */
export function locationProblem(
  p: { lat: number; lng: number },
  accuracyM?: number | null,
): LocationProblem | null {
  if (!isInBangladesh(p)) return 'outside';
  if (accuracyM != null && accuracyM > MAX_FIX_ERROR_M) return 'coarse';
  return null;
}
