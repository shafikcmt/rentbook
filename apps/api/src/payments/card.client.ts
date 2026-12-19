import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  mockId,
  mockUrl,
  type GatewayCreateInput,
  type GatewayCreateResult,
  type GatewayExecuteResult,
  type PaymentGatewayClient,
} from './gateway';

/**
 * Card payments (Visa, Mastercard, Amex and local bank cards) through SSLCommerz hosted checkout.
 * Without SSLCOMMERZ_STORE_ID it runs in mock mode with a local test page.
 *
 * Flow: create a session → payer pays on the SSLCommerz page → SSLCommerz POSTs back to our
 * callback with tran_id + val_id → we validate val_id with the validation API.
 */
@Injectable()
export class CardClient implements PaymentGatewayClient {
  readonly id = 'card' as const;
  private readonly logger = new Logger(CardClient.name);

  constructor(private readonly config: ConfigService) {}

  get isMock(): boolean {
    return !this.config.get<string>('SSLCOMMERZ_STORE_ID');
  }

  private get base(): string {
    return this.config
      .get<string>('SSLCOMMERZ_BASE_URL', 'https://sandbox.sslcommerz.com')
      .replace(/\/$/, '');
  }

  async create(input: GatewayCreateInput): Promise<GatewayCreateResult> {
    // Our own id is the transaction id: SSLCommerz sends it back as tran_id.
    if (this.isMock) {
      const paymentID = mockId('C');
      return { paymentID, url: mockUrl(input.callbackURL, paymentID, input.amount) };
    }
    const back = (status: string) => {
      const url = new URL(input.callbackURL);
      url.searchParams.set('status', status);
      return url.toString();
    };
    const form = new URLSearchParams({
      store_id: this.config.getOrThrow('SSLCOMMERZ_STORE_ID'),
      store_passwd: this.config.getOrThrow('SSLCOMMERZ_STORE_PASSWORD'),
      total_amount: (input.amount / 100).toFixed(2),
      currency: 'BDT',
      tran_id: input.invoice,
      success_url: back('success'),
      fail_url: back('fail'),
      cancel_url: back('cancel'),
      cus_name: input.payerName || 'RentBook customer',
      cus_email: this.config.get<string>('SSLCOMMERZ_DEFAULT_EMAIL', 'pay@rentbook.com.bd'),
      cus_phone: input.payer,
      cus_add1: 'Bangladesh',
      cus_city: 'Dhaka',
      cus_country: 'Bangladesh',
      shipping_method: 'NO',
      product_name: 'RentBook trip',
      product_category: 'transport',
      product_profile: 'general',
    });
    const res = await fetch(`${this.base}/gwprocess/v4/api.php`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(20_000),
    });
    const data = (await res.json()) as {
      status?: string;
      GatewayPageURL?: string;
      failedreason?: string;
    };
    if (data.status !== 'SUCCESS' || !data.GatewayPageURL) {
      throw new Error(`Card checkout failed: ${data.failedreason ?? data.status}`);
    }
    return { paymentID: input.invoice, url: data.GatewayPageURL };
  }

  async execute(
    paymentID: string,
    expectedAmount: number,
    extra: Record<string, string>,
  ): Promise<GatewayExecuteResult> {
    if (this.isMock) return { ok: true, trxID: `MOCKCARD${Date.now()}`, amount: expectedAmount };
    const valId = extra.val_id;
    if (!valId) return { ok: false, message: 'Missing val_id' };
    try {
      const url = new URL(`${this.base}/validator/api/validationserverAPI.php`);
      url.searchParams.set('val_id', valId);
      url.searchParams.set('store_id', this.config.getOrThrow('SSLCOMMERZ_STORE_ID'));
      url.searchParams.set('store_passwd', this.config.getOrThrow('SSLCOMMERZ_STORE_PASSWORD'));
      url.searchParams.set('format', 'json');
      const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      const data = (await res.json()) as {
        status?: string;
        tran_id?: string;
        amount?: string;
        bank_tran_id?: string;
      };
      const ok =
        (data.status === 'VALID' || data.status === 'VALIDATED') && data.tran_id === paymentID;
      return {
        ok,
        trxID: data.bank_tran_id ?? valId,
        amount: data.amount ? Math.round(Number(data.amount) * 100) : undefined,
        message: ok ? undefined : `Card payment ${data.status ?? 'not valid'}`,
      };
    } catch (error) {
      this.logger.error(`Card validation failed: ${(error as Error).message}`);
      return { ok: false, message: (error as Error).message };
    }
  }
}
