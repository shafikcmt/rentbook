import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * SMS sender. Providers:
 * - `console` (default): logs the message. OTP codes are also returned to the client so
 *   the whole flow can be tested without an SMS account. Never use in production.
 * - `bulksmsbd`: BulkSMSBD HTTP API (SMS_API_KEY, SMS_SENDER_ID).
 * - `http`: any gateway with a GET URL template, SMS_HTTP_URL with {number} and {message}.
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  constructor(private readonly config: ConfigService) {}

  get provider(): string {
    return this.config.get<string>('SMS_PROVIDER', 'console');
  }

  get isConsole(): boolean {
    return this.provider === 'console';
  }

  /** `phone` in +8801XXXXXXXXX format. Never throws: an SMS failure must not break a trip. */
  async send(phone: string, message: string): Promise<boolean> {
    const number = phone.replace(/^\+/, '');
    try {
      if (this.provider === 'bulksmsbd') {
        const url = new URL('https://bulksmsbd.net/api/smsapi');
        url.searchParams.set('api_key', this.config.getOrThrow('SMS_API_KEY'));
        url.searchParams.set('type', 'text');
        url.searchParams.set('number', number);
        url.searchParams.set('senderid', this.config.getOrThrow('SMS_SENDER_ID'));
        url.searchParams.set('message', message);
        const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return true;
      }
      if (this.provider === 'http') {
        const template = this.config.getOrThrow<string>('SMS_HTTP_URL');
        const url = template
          .replace('{number}', encodeURIComponent(number))
          .replace('{message}', encodeURIComponent(message));
        const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return true;
      }
      this.logger.log(`[SMS to ${phone}] ${message}`);
      return true;
    } catch (error) {
      this.logger.error(`SMS to ${phone} failed: ${(error as Error).message}`);
      return false;
    }
  }
}
