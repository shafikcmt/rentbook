import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { SettingsService } from '../settings/settings.service';

/** Browser context the website sends with conversions, so server events match the pixel. */
export interface ClientContext {
  eventId?: string;
  fbp?: string;
  fbc?: string;
  url?: string;
  ip?: string;
  userAgent?: string;
}

const sha256 = (v: string) => createHash('sha256').update(v.trim().toLowerCase()).digest('hex');

/**
 * Server-side ad conversions (Meta Conversions API).
 * Sent alongside the browser pixel with the same event_id so Meta de-duplicates them,
 * which recovers conversions lost to ad blockers and iOS tracking limits.
 * Needs fb_pixel_id + fb_capi_token in Admin → Analytics & SEO; otherwise a no-op.
 */
@Injectable()
export class TrackingService {
  private readonly logger = new Logger(TrackingService.name);

  constructor(private readonly settings: SettingsService) {}

  async metaEvent(
    eventName: 'Lead' | 'Purchase' | 'CompleteRegistration' | 'InitiateCheckout' | 'Contact',
    user: { phone?: string; id?: string; name?: string },
    ctx: ClientContext = {},
    custom: { value?: number; contentName?: string; currency?: string } = {},
  ): Promise<void> {
    const [enabled, pixel, token, testCode] = await Promise.all([
      this.settings.get('tracking_enabled'),
      this.settings.get('fb_pixel_id'),
      this.settings.get('fb_capi_token'),
      this.settings.get('fb_test_event_code'),
    ]);
    if (enabled === '0' || !pixel || !token) return;

    const phoneDigits = user.phone?.replace(/\D/g, '');
    const [first, ...rest] = (user.name ?? '').trim().split(/\s+/);
    const body = {
      data: [
        {
          event_name: eventName,
          event_time: Math.floor(Date.now() / 1000),
          event_id: ctx.eventId,
          action_source: 'website',
          event_source_url: ctx.url,
          user_data: {
            ph: phoneDigits ? [sha256(phoneDigits)] : undefined,
            external_id: user.id ? [sha256(user.id)] : undefined,
            fn: first ? [sha256(first)] : undefined,
            ln: rest.length ? [sha256(rest.join(' '))] : undefined,
            country: [sha256('bd')],
            client_ip_address: ctx.ip,
            client_user_agent: ctx.userAgent,
            fbp: ctx.fbp,
            fbc: ctx.fbc,
          },
          custom_data:
            custom.value !== undefined || custom.contentName
              ? {
                  value: custom.value !== undefined ? custom.value / 100 : undefined,
                  currency: custom.value !== undefined ? (custom.currency ?? 'BDT') : undefined,
                  content_name: custom.contentName,
                }
              : undefined,
        },
      ],
      test_event_code: testCode || undefined,
    };

    try {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${pixel}/events?access_token=${encodeURIComponent(token)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(8000),
        },
      );
      if (!res.ok)
        this.logger.warn(`Meta CAPI ${eventName} failed: HTTP ${res.status} ${await res.text()}`);
    } catch (error) {
      this.logger.warn(`Meta CAPI ${eventName} failed: ${(error as Error).message}`);
    }
  }
}
