/** Each app calls `configure()` once at startup with its EXPO_PUBLIC_* values. */
export interface MobileConfig {
  /** API base, e.g. https://api.rentbook.com.bd */
  apiUrl: string;
  /** Public website (privacy, terms, partner sign-up links) */
  webUrl: string;
  /** Owner/driver web panel (sign-up with documents) */
  partnerUrl: string;
  /** Which app this is: decides push routing and bKash return links */
  app: 'customer' | 'driver';
}

let current: MobileConfig = {
  apiUrl: 'http://localhost:4000',
  webUrl: 'http://localhost:3000',
  partnerUrl: 'http://localhost:3002',
  app: 'customer',
};

export function configure(next: Partial<MobileConfig>) {
  current = { ...current, ...next };
  current.apiUrl = current.apiUrl.replace(/\/$/, '');
}

export function config(): MobileConfig {
  return current;
}
