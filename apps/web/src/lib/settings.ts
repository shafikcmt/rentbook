export interface PublicSettings {
  tracking_enabled?: string;
  gtm_id?: string;
  ga4_id?: string;
  google_ads_id?: string;
  google_ads_lead_label?: string;
  fb_pixel_id?: string;
  clarity_id?: string;
  tiktok_pixel_id?: string;
  google_verification?: string;
  bing_verification?: string;
  fb_domain_verification?: string;
  support_phone?: string;
  whatsapp_phone?: string;
}

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

// Same patterns as the API: values are checked twice so nothing unsafe reaches a <script>.
const PATTERNS: Record<keyof PublicSettings, RegExp> = {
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
  support_phone: /^01[3-9][0-9]{8}$/,
  whatsapp_phone: /^01[3-9][0-9]{8}$/,
};

/** Tracking IDs and contact numbers set in Admin → Settings. Cached for 5 minutes. */
export async function getPublicSettings(): Promise<PublicSettings> {
  try {
    const res = await fetch(`${API_URL}/api/v1/settings/public`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return {};
    const raw = (await res.json()) as Record<string, string>;
    const out: PublicSettings = {};
    for (const key of Object.keys(PATTERNS) as Array<keyof PublicSettings>) {
      const value = raw[key];
      if (value && PATTERNS[key].test(value)) out[key] = value;
    }
    return out;
  } catch {
    return {};
  }
}
