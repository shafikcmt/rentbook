'use client';

/**
 * Conversion tracking for ads. Every event goes to:
 * - GTM dataLayer (configure GA4/Ads/other tags in GTM on these events), and
 * - directly to gtag (GA4 / Google Ads), Meta Pixel and TikTok when their IDs are set.
 * Meta events carry an event ID that the API reuses for the Conversions API,
 * so Meta counts each conversion once even when it arrives from both sides.
 *
 * Event map (GA4 name → Meta name):
 *   view_item → ViewContent        (vehicle / district landing page)
 *   begin_checkout → InitiateCheckout (fare shown)
 *   contact → Contact               (call / WhatsApp tap, phone entered)
 *   generate_lead → Lead            (booking created)
 *   sign_up → CompleteRegistration  (first login)
 *   purchase → Purchase             (trip completed)
 */

type Win = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  fbq?: (...args: unknown[]) => void;
  ttq?: { track: (name: string, params?: Record<string, unknown>) => void; page: () => void };
  __rbTrack?: { ga4?: string; ads?: string; adsLead?: string; fb?: string; tt?: string };
};

const META: Record<string, string> = {
  view_item: 'ViewContent',
  begin_checkout: 'InitiateCheckout',
  contact: 'Contact',
  generate_lead: 'Lead',
  sign_up: 'CompleteRegistration',
  purchase: 'Purchase',
};

const TIKTOK: Record<string, string> = {
  view_item: 'ViewContent',
  begin_checkout: 'InitiateCheckout',
  contact: 'Contact',
  generate_lead: 'SubmitForm',
  sign_up: 'CompleteRegistration',
  purchase: 'CompletePayment',
};

export function newEventId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : String(Math.random()).slice(2);
  return `${prefix}-${rand}`;
}

export interface TrackParams {
  /** Money in poisha */
  value?: number;
  content_name?: string;
  vehicle_type?: string;
  [key: string]: unknown;
}

export function track(event: keyof typeof META, params: TrackParams = {}, eventId?: string) {
  if (typeof window === 'undefined') return;
  const w = window as Win;
  const { value, ...rest } = params;
  const money = value !== undefined ? { value: value / 100, currency: 'BDT' } : {};

  w.dataLayer?.push({ event, event_id: eventId, ...rest, ...money });
  if (w.__rbTrack?.ga4 || w.__rbTrack?.ads) w.gtag?.('event', event, { ...rest, ...money });
  if (event === 'generate_lead' && w.__rbTrack?.ads && w.__rbTrack.adsLead) {
    w.gtag?.('event', 'conversion', {
      send_to: `${w.__rbTrack.ads}/${w.__rbTrack.adsLead}`,
      ...money,
    });
  }
  const meta = META[event];
  if (meta && w.fbq) {
    w.fbq(
      'track',
      meta,
      { content_name: params.content_name ?? params.vehicle_type, ...money },
      eventId ? { eventID: eventId } : undefined,
    );
  }
  const tt = TIKTOK[event];
  if (tt && w.ttq) w.ttq.track(tt, { ...money, content_name: params.content_name });
}

export function trackPageView(path: string) {
  const w = window as Win;
  w.dataLayer?.push({ event: 'virtual_page_view', page_path: path, page_title: document.title });
  if (w.__rbTrack?.ga4)
    w.gtag?.('event', 'page_view', {
      page_path: path,
      page_location: location.href,
      page_title: document.title,
    });
  w.fbq?.('track', 'PageView');
  w.ttq?.page();
}

function readCookie(name: string): string | undefined {
  return document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${name}=`))
    ?.split('=')[1];
}

const ATTR_KEY = 'rb.attr';

/** Remember where the visitor came from (first touch) and keep Meta's click ID. */
export function captureAttribution() {
  const url = new URL(location.href);
  const fbclid = url.searchParams.get('fbclid');
  if (fbclid && !readCookie('_fbc')) {
    document.cookie = `_fbc=fb.1.${Date.now()}.${fbclid}; path=/; max-age=${90 * 86400}; SameSite=Lax`;
  }
  const ref = url.searchParams.get('ref');
  if (ref && /^[A-Z0-9]{4,12}$/i.test(ref)) localStorage.setItem('rb.ref', ref.toUpperCase());
  if (localStorage.getItem(ATTR_KEY)) return;
  const utmSource = url.searchParams.get('utm_source');
  const utmCampaign = url.searchParams.get('utm_campaign');
  const source =
    utmSource ??
    (fbclid
      ? 'facebook'
      : url.searchParams.get('gclid')
        ? 'google'
        : document.referrer
          ? new URL(document.referrer).hostname
          : 'direct');
  localStorage.setItem(ATTR_KEY, `${source}:${utmCampaign ?? url.pathname}`.slice(0, 120));
}

export function attribution(): string | undefined {
  return localStorage.getItem(ATTR_KEY) ?? undefined;
}

export function savedReferral(): string | undefined {
  return localStorage.getItem('rb.ref') ?? undefined;
}

/** Browser context sent to the API so server-side conversions match the pixel. */
export function clientContext(eventId?: string) {
  return { eventId, fbp: readCookie('_fbp'), fbc: readCookie('_fbc'), url: location.href };
}
