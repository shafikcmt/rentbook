import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { smsCost, smsParts, type SmsPurpose, type SmsStatus } from '@rentbook/types';
import { PrismaService } from '../prisma/prisma.service';
import {
  DEFAULT_API_URL,
  DEFAULT_RATE,
  decryptSecret,
  formatPhone,
  maskCodes,
  readGatewayReply,
  type PhoneFormat,
  type StoredGateway,
} from './sms-gateway';

export const GATEWAY_SETTING_KEY = 'sms_gateway';

/** The gateway that is actually used right now. */
export interface ActiveGateway {
  /** `gateway` = set in Admin → SMS; `bulksmsbd` / `http` = from .env; `console` = test mode. */
  provider: 'gateway' | 'bulksmsbd' | 'http' | 'console';
  apiUrl: string;
  apiKey: string;
  senderId: string;
  phoneFormat: PhoneFormat;
  rate: number;
}

/**
 * SMS sender. The gateway is set in Admin → SMS (API key stored encrypted). When it is off
 * or empty, the .env values are used:
 * - `SMS_PROVIDER=bulksmsbd`: BulkSMSBD (SMS_API_KEY, SMS_SENDER_ID).
 * - `SMS_PROVIDER=http`: any gateway with a GET URL template, SMS_HTTP_URL with {number} and {message}.
 * - `SMS_PROVIDER=console` (default): test mode. Nothing is sent and OTP codes are shown on
 *   screen, so never use it with real users.
 * Every SMS is saved in `SmsLog` with its parts and cost for the admin SMS report.
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private cache: { at: number; value: ActiveGateway } | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  get secret(): string {
    return (
      this.config.get<string>('SETTINGS_SECRET') ||
      this.config.get<string>('JWT_REFRESH_SECRET') ||
      'rentbook-dev'
    );
  }

  async stored(): Promise<StoredGateway | null> {
    const row = await this.prisma.setting.findUnique({ where: { key: GATEWAY_SETTING_KEY } });
    if (!row) return null;
    try {
      return JSON.parse(row.value) as StoredGateway;
    } catch {
      return null;
    }
  }

  clearCache() {
    this.cache = null;
  }

  async active(): Promise<ActiveGateway> {
    if (this.cache && Date.now() - this.cache.at < 30_000) return this.cache.value;
    const saved = await this.stored();
    const rate = saved?.rate ?? (Number(this.config.get('SMS_RATE')) || DEFAULT_RATE);
    const apiKey = saved?.apiKeyEnc ? decryptSecret(saved.apiKeyEnc, this.secret) : null;
    let value: ActiveGateway;
    if (saved?.enabled && apiKey && saved.senderId && saved.apiUrl) {
      value = {
        provider: 'gateway',
        apiUrl: saved.apiUrl,
        apiKey,
        senderId: saved.senderId,
        phoneFormat: saved.phoneFormat,
        rate,
      };
    } else {
      const env = this.config.get<string>('SMS_PROVIDER', 'console');
      value = {
        provider: env === 'bulksmsbd' || env === 'http' ? env : 'console',
        apiUrl: env === 'http' ? this.config.get<string>('SMS_HTTP_URL', '') : DEFAULT_API_URL,
        apiKey: this.config.get<string>('SMS_API_KEY', ''),
        senderId: this.config.get<string>('SMS_SENDER_ID', ''),
        phoneFormat: '8801',
        rate,
      };
    }
    this.cache = { at: Date.now(), value };
    return value;
  }

  /** Test mode: nothing is sent and the OTP is shown on screen. */
  async isTestMode(): Promise<boolean> {
    return (await this.active()).provider === 'console';
  }

  /**
   * `phone` in +8801XXXXXXXXX format. Never throws: an SMS failure must not break a trip.
   * Returns true when the gateway accepted it (or in test mode).
   */
  async send(phone: string, message: string, purpose: SmsPurpose = 'OTHER'): Promise<boolean> {
    let gateway: ActiveGateway | null = null;
    let status: SmsStatus = 'FAILED';
    let error: string | null = null;
    try {
      gateway = await this.active();
      const result = await this.deliver(gateway, phone, message);
      status = result.ok ? (gateway.provider === 'console' ? 'TEST' : 'SENT') : 'FAILED';
      error = result.error;
    } catch (e) {
      error = (e as Error).message.slice(0, 200);
    }
    if (status === 'FAILED') this.logger.error(`SMS to ${phone} failed: ${error}`);
    await this.log(phone, message, purpose, status, gateway, error);
    return status !== 'FAILED';
  }

  private async deliver(
    gateway: ActiveGateway,
    phone: string,
    message: string,
  ): Promise<{ ok: boolean; error: string | null }> {
    if (gateway.provider === 'console') {
      this.logger.log(`[SMS to ${phone}] ${message}`);
      return { ok: true, error: null };
    }
    if (gateway.provider === 'http') {
      const number = formatPhone(phone, '8801');
      const url = gateway.apiUrl
        .replace('{number}', encodeURIComponent(number))
        .replace('{message}', encodeURIComponent(message));
      const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      return readGatewayReply(res.status, await res.text());
    }
    if (!gateway.apiKey || !gateway.senderId)
      return { ok: false, error: 'API key or sender ID missing' };
    // BulkSMSBD-style API: POST form fields keep the key out of proxy/access logs.
    const body = new URLSearchParams({
      api_key: gateway.apiKey,
      type: 'text',
      number: formatPhone(phone, gateway.phoneFormat),
      senderid: gateway.senderId,
      message,
    });
    const res = await fetch(gateway.apiUrl, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(10_000),
    });
    return readGatewayReply(res.status, await res.text());
  }

  private async log(
    phone: string,
    message: string,
    purpose: SmsPurpose,
    status: SmsStatus,
    gateway: ActiveGateway | null,
    error: string | null,
  ) {
    const parts = smsParts(message);
    const rate = gateway?.rate ?? DEFAULT_RATE;
    try {
      await this.prisma.smsLog.create({
        data: {
          phone,
          purpose,
          message: purpose === 'OTP' ? maskCodes(message) : message.slice(0, 1000),
          parts,
          rate,
          cost: smsCost(parts, rate, status),
          status,
          provider: gateway?.provider ?? 'unknown',
          error,
        },
      });
    } catch (e) {
      this.logger.error(`Could not save SMS log: ${(e as Error).message}`);
    }
  }
}
