import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { isIP } from 'node:net';

/** How the gateway wants the number written. RentBook stores +8801XXXXXXXXX. */
export const PHONE_FORMATS = ['8801', '01', '+8801'] as const;
export type PhoneFormat = (typeof PHONE_FORMATS)[number];

export const DEFAULT_API_URL = 'https://bulksmsbd.net/api/smsapi';
/** BulkSMSBD non-masking rate: ৳0.35 per SMS part. */
export const DEFAULT_RATE = 35;

/** Saved in the `Setting` table under `sms_gateway` (API key encrypted). */
export interface StoredGateway {
  enabled: boolean;
  apiUrl: string;
  senderId: string;
  phoneFormat: PhoneFormat;
  apiKeyEnc: string;
  /** Poisha per SMS part. */
  rate: number;
}

export function formatPhone(phone: string, format: PhoneFormat): string {
  const digits = phone.replace(/^\+/, ''); // 8801XXXXXXXXX
  if (format === '01') return digits.replace(/^88/, '');
  if (format === '+8801') return `+${digits}`;
  return digits;
}

/** Only https URLs with a public host name, so the setting can't be pointed at internal services. */
export function isSafeApiUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
  const host = url.hostname.toLowerCase();
  if (isIP(host.replace(/^\[|\]$/g, ''))) return false;
  if (!host.includes('.') || host.endsWith('.local') || host.endsWith('.internal')) return false;
  if (host === 'localhost' || host.endsWith('.localhost')) return false;
  return true;
}

/** BulkSMSBD balance endpoint for the same host, or null for other gateways. */
export function balanceUrl(apiUrl: string): string | null {
  try {
    const url = new URL(apiUrl);
    if (!/(^|\.)bulksmsbd\.(net|com)$/.test(url.hostname)) return null;
    return `${url.origin}/api/getBalanceApi`;
  } catch {
    return null;
  }
}

// AES-256-GCM with a key derived from SETTINGS_SECRET (falls back to JWT_REFRESH_SECRET).
function key(secret: string): Buffer {
  return createHash('sha256').update(`rentbook-settings:${secret}`).digest();
}

export function encryptSecret(plain: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(secret), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return ['v1', iv, cipher.getAuthTag(), data]
    .map((p) => (typeof p === 'string' ? p : p.toString('base64')))
    .join('.');
}

/** Returns null when the value can't be decrypted (e.g. the secret changed). */
export function decryptSecret(stored: string, secret: string): string | null {
  const [version, iv, tag, data] = stored.split('.');
  if (version !== 'v1' || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv('aes-256-gcm', key(secret), Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString(
      'utf8',
    );
  } catch {
    return null;
  }
}

/**
 * Reads a gateway reply. BulkSMSBD answers JSON with `response_code` 202 on success and
 * codes like 1007 (low balance) or 1032 (server IP not whitelisted) on failure.
 * Other gateways: any 2xx without an error code counts as sent.
 */
export function readGatewayReply(
  status: number,
  body: string,
): { ok: boolean; error: string | null } {
  let json: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = JSON.parse(body);
    if (parsed && typeof parsed === 'object') json = parsed as Record<string, unknown>;
  } catch {
    json = null;
  }
  if (status < 200 || status >= 300) return { ok: false, error: `HTTP ${status}` };
  if (json && 'response_code' in json) {
    const code = Number(json.response_code);
    if (code === 202) return { ok: true, error: null };
    const message = String(json.error_message || json.success_message || json.message || '').trim();
    return { ok: false, error: `${code}${message ? ` ${message}` : ''}`.slice(0, 200) };
  }
  return { ok: true, error: null };
}

/** Finds a numeric `balance` in a gateway reply (taka) and returns poisha. */
export function readBalance(body: string): number | null {
  try {
    const json = JSON.parse(body) as Record<string, unknown>;
    const raw = json.balance ?? (json.data as Record<string, unknown> | undefined)?.balance;
    const value = Number.parseFloat(String(raw ?? '').replace(/,/g, ''));
    return Number.isFinite(value) ? Math.round(value * 100) : null;
  } catch {
    const match = /balance\D{0,20}([0-9][0-9,]*(?:\.[0-9]+)?)/i.exec(body);
    return match ? Math.round(Number.parseFloat(match[1]!.replace(/,/g, '')) * 100) : null;
  }
}

/** Hides one-time codes before an SMS is saved in the log. */
export function maskCodes(message: string): string {
  return message.replace(/\b\d{4,8}\b/g, (m) => '•'.repeat(m.length));
}
