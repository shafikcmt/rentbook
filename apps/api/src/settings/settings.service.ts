import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Admin-managed settings. Every value is validated by a pattern so a bad value
 * (e.g. a pasted <script>) can never be injected into the public website.
 */
export const SETTING_FIELDS = {
  // Tracking & SEO (public, loaded by the website)
  tracking_enabled: /^(0|1)$/,
  gtm_id: /^GTM-[A-Z0-9]{4,10}$/,
  ga4_id: /^G-[A-Z0-9]{6,14}$/,
  google_ads_id: /^AW-[0-9]{6,14}$/,
  google_ads_lead_label: /^[A-Za-z0-9_-]{4,40}$/,
  fb_pixel_id: /^[0-9]{8,20}$/,
  clarity_id: /^[a-z0-9]{8,14}$/,
  tiktok_pixel_id: /^[A-Z0-9]{10,30}$/,
  google_verification: /^[A-Za-z0-9_-]{20,80}$/,
  bing_verification: /^[A-Za-z0-9_-]{20,80}$/,
  fb_domain_verification: /^[A-Za-z0-9]{20,60}$/,
  // Social login (public IDs; the Facebook secret stays on the server)
  google_client_id: /^[0-9]{6,30}-[a-z0-9]{10,64}\.apps\.googleusercontent\.com$/,
  fb_login_app_id: /^[0-9]{8,20}$/,
  fb_app_secret: /^[a-f0-9]{32}$/,
  // Contact buttons (public)
  support_phone: /^01[3-9][0-9]{8}$/,
  whatsapp_phone: /^01[3-9][0-9]{8}$/,
  // Server-side only (never sent to browsers)
  safety_phone: /^01[3-9][0-9]{8}$/, // on-call number that gets an SMS when someone presses SOS
  fb_capi_token: /^[A-Za-z0-9_-]{20,400}$/,
  fb_test_event_code: /^TEST[0-9]{3,10}$/,
  // Business rules
  referral_discount: /^[0-9]{1,7}$/, // poisha
  default_negative_limit: /^[0-9]{1,8}$/, // poisha
  long_trip_km: /^[0-9]{1,4}$/,
  driver_fixed_km: /^[1-9][0-9]{0,2}$/, // how far drivers see fixed-fare bookings
  driver_bid_km: /^[1-9][0-9]{0,2}$/, // how far drivers see bookings to bid on
} as const;

export type SettingKey = keyof typeof SETTING_FIELDS;

export const PUBLIC_SETTING_KEYS: SettingKey[] = [
  'tracking_enabled',
  'gtm_id',
  'ga4_id',
  'google_ads_id',
  'google_ads_lead_label',
  'fb_pixel_id',
  'clarity_id',
  'tiktok_pixel_id',
  'google_verification',
  'bing_verification',
  'fb_domain_verification',
  'google_client_id',
  'fb_login_app_id',
  'support_phone',
  'whatsapp_phone',
];

const SECRET_KEYS: SettingKey[] = ['fb_capi_token', 'fb_app_secret'];

/** Defaults; env vars with the upper-case key name override them (handy for first deploy). */
const DEFAULTS: Partial<Record<SettingKey, string>> = {
  tracking_enabled: '1',
  referral_discount: '5000', // ৳50 off the first ride
  default_negative_limit: '100000', // ৳1,000
  long_trip_km: '60',
  driver_fixed_km: '30',
  driver_bid_km: '500',
};

@Injectable()
export class SettingsService {
  private cache: { at: number; values: Map<string, string> } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private async load(): Promise<Map<string, string>> {
    if (this.cache && Date.now() - this.cache.at < 30_000) return this.cache.values;
    const rows = await this.prisma.setting.findMany();
    const values = new Map(rows.map((r) => [r.key, r.value]));
    this.cache = { at: Date.now(), values };
    return values;
  }

  async get(key: SettingKey): Promise<string> {
    const values = await this.load();
    const stored = values.get(key);
    if (stored !== undefined && stored !== '') return stored;
    return this.config.get<string>(key.toUpperCase()) ?? DEFAULTS[key] ?? '';
  }

  async getInt(key: SettingKey): Promise<number> {
    return Number.parseInt(await this.get(key), 10) || 0;
  }

  async getMany(keys: SettingKey[]): Promise<Record<string, string>> {
    const out: Record<string, string> = {};
    for (const key of keys) out[key] = await this.get(key);
    return out;
  }

  /** Public settings for the website (tracking IDs + contact numbers). */
  getPublic() {
    return this.getMany(PUBLIC_SETTING_KEYS);
  }

  /** Everything for the admin panel; secrets are masked. */
  async getAdmin() {
    const all = await this.getMany(Object.keys(SETTING_FIELDS) as SettingKey[]);
    for (const key of SECRET_KEYS) if (all[key]) all[key] = '••••' + all[key]!.slice(-4);
    return all;
  }

  async update(values: Record<string, unknown>) {
    const errors: string[] = [];
    const writes: Array<{ key: string; value: string }> = [];
    for (const [key, raw] of Object.entries(values)) {
      if (!(key in SETTING_FIELDS)) continue;
      const value = String(raw ?? '').trim();
      // Masked secret sent back unchanged → keep the stored one.
      if (SECRET_KEYS.includes(key as SettingKey) && value.startsWith('••••')) continue;
      if (value !== '' && !SETTING_FIELDS[key as SettingKey].test(value)) {
        errors.push(key);
        continue;
      }
      writes.push({ key, value });
    }
    if (errors.length) throw new BadRequestException({ message: 'Invalid values', fields: errors });

    await this.prisma.$transaction(
      writes.map((w) =>
        this.prisma.setting.upsert({
          where: { key: w.key },
          update: { value: w.value },
          create: w,
        }),
      ),
    );
    this.cache = null;
    return this.getAdmin();
  }
}
