import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { constants, createSign, privateDecrypt, publicEncrypt, randomBytes } from 'node:crypto';
import {
  mockId,
  mockUrl,
  type GatewayCreateInput,
  type GatewayCreateResult,
  type GatewayExecuteResult,
  type PaymentGatewayClient,
} from './gateway';

/**
 * Nagad Online Payment Gateway (merchant checkout).
 * Without NAGAD_MERCHANT_ID it runs in mock mode with a local test page.
 *
 * Flow: initialize (encrypted challenge) → complete (amount) → payer pays on Nagad →
 * callback with payment_ref_id → verify. Sensitive data is RSA-encrypted with Nagad's public key
 * and signed (SHA256withRSA) with the merchant private key.
 */
@Injectable()
export class NagadClient implements PaymentGatewayClient {
  readonly id = 'nagad' as const;
  private readonly logger = new Logger(NagadClient.name);

  constructor(private readonly config: ConfigService) {}

  get isMock(): boolean {
    return !this.config.get<string>('NAGAD_MERCHANT_ID');
  }

  private get base(): string {
    return this.config
      .get<string>('NAGAD_BASE_URL', 'http://sandbox.mynagad.com:10080/remote-payment-gateway-1.0')
      .replace(/\/$/, '');
  }

  private pem(name: string, kind: 'PUBLIC' | 'PRIVATE'): string {
    const raw = this.config.getOrThrow<string>(name).replace(/\\n/g, '\n').trim();
    if (raw.includes('BEGIN')) return raw;
    return `-----BEGIN ${kind} KEY-----\n${raw}\n-----END ${kind} KEY-----`;
  }

  private encrypt(data: unknown): string {
    return publicEncrypt(
      { key: this.pem('NAGAD_PG_PUBLIC_KEY', 'PUBLIC'), padding: constants.RSA_PKCS1_PADDING },
      Buffer.from(JSON.stringify(data)),
    ).toString('base64');
  }

  private decrypt(data: string): unknown {
    const out = privateDecrypt(
      {
        key: this.pem('NAGAD_MERCHANT_PRIVATE_KEY', 'PRIVATE'),
        padding: constants.RSA_PKCS1_PADDING,
      },
      Buffer.from(data, 'base64'),
    );
    return JSON.parse(out.toString('utf8'));
  }

  private sign(data: unknown): string {
    const signer = createSign('SHA256');
    signer.update(JSON.stringify(data));
    return signer.sign(this.pem('NAGAD_MERCHANT_PRIVATE_KEY', 'PRIVATE'), 'base64');
  }

  private headers() {
    return {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-KM-Api-Version': 'v-0.2.0',
      'X-KM-IP-V4': this.config.get<string>('NAGAD_SERVER_IP', '127.0.0.1'),
      'X-KM-Client-Type': 'PC_WEB',
    };
  }

  /** Nagad wants Dhaka time as yyyyMMddHHmmss. */
  private static dateTime(): string {
    const d = new Date(Date.now() + 6 * 3_600_000);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}`;
  }

  async create(input: GatewayCreateInput): Promise<GatewayCreateResult> {
    if (this.isMock) {
      const paymentID = mockId('N');
      return { paymentID, url: mockUrl(input.callbackURL, paymentID, input.amount) };
    }
    const merchantId = this.config.getOrThrow<string>('NAGAD_MERCHANT_ID');
    // Nagad order ids are short alphanumerics.
    const orderId = input.invoice.replace(/[^a-zA-Z0-9]/g, '').slice(-20);
    const datetime = NagadClient.dateTime();
    const challenge = randomBytes(20).toString('hex');
    const init = { merchantId, datetime, orderId, challenge };
    const res = await fetch(
      `${this.base}/api/dfs/check-out/initialize/${merchantId}/${orderId}?locale=EN`,
      {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({
          accountNumber: this.config.get<string>('NAGAD_MERCHANT_NUMBER') || undefined,
          dateTime: datetime,
          sensitiveData: this.encrypt(init),
          signature: this.sign(init),
        }),
        signal: AbortSignal.timeout(20_000),
      },
    );
    const initData = (await res.json()) as { sensitiveData?: string; message?: string };
    if (!initData.sensitiveData) throw new Error(`Nagad initialize failed: ${initData.message}`);
    const decoded = this.decrypt(initData.sensitiveData) as {
      paymentReferenceId: string;
      challenge: string;
    };

    const order = {
      merchantId,
      orderId,
      currencyCode: '050',
      amount: (input.amount / 100).toFixed(2),
      challenge: decoded.challenge,
    };
    const done = await fetch(
      `${this.base}/api/dfs/check-out/complete/${decoded.paymentReferenceId}`,
      {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({
          sensitiveData: this.encrypt(order),
          signature: this.sign(order),
          merchantCallbackURL: input.callbackURL,
          additionalMerchantInfo: { invoice: input.invoice },
        }),
        signal: AbortSignal.timeout(20_000),
      },
    );
    const doneData = (await done.json()) as {
      status?: string;
      callBackUrl?: string;
      message?: string;
    };
    if (doneData.status !== 'Success' || !doneData.callBackUrl) {
      throw new Error(`Nagad complete failed: ${doneData.message ?? doneData.status}`);
    }
    return { paymentID: decoded.paymentReferenceId, url: doneData.callBackUrl };
  }

  async execute(paymentID: string, expectedAmount: number): Promise<GatewayExecuteResult> {
    if (this.isMock) return { ok: true, trxID: `MOCKNGD${Date.now()}`, amount: expectedAmount };
    try {
      const res = await fetch(
        `${this.base}/api/dfs/verify/payment/${encodeURIComponent(paymentID)}`,
        {
          headers: this.headers(),
          signal: AbortSignal.timeout(20_000),
        },
      );
      const data = (await res.json()) as {
        status?: string;
        amount?: string;
        issuerPaymentRefNo?: string;
        message?: string;
      };
      return {
        ok: data.status === 'Success',
        trxID: data.issuerPaymentRefNo,
        amount: data.amount ? Math.round(Number(data.amount) * 100) : undefined,
        message: data.message,
      };
    } catch (error) {
      this.logger.error(`Nagad verify failed: ${(error as Error).message}`);
      return { ok: false, message: (error as Error).message };
    }
  }
}
