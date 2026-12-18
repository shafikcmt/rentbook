import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface CreateResult {
  paymentID: string;
  bkashURL: string;
}

interface ExecuteResult {
  ok: boolean;
  trxID?: string;
  amount?: number; // poisha
  message?: string;
}

/**
 * bKash Tokenized Checkout client.
 * Without BKASH_APP_KEY it runs in mock mode: a local page simulates the bKash screen
 * so the whole dues-payment flow can be tested before the merchant account is ready.
 */
@Injectable()
export class BkashClient {
  private readonly logger = new Logger(BkashClient.name);
  private token: { value: string; expiresAt: number } | null = null;

  constructor(private readonly config: ConfigService) {}

  get isMock(): boolean {
    return !this.config.get<string>('BKASH_APP_KEY');
  }

  private get base(): string {
    return this.config.get<string>(
      'BKASH_BASE_URL',
      'https://tokenized.sandbox.bka.sh/v1.2.0-beta',
    );
  }

  private async grantToken(): Promise<string> {
    if (this.token && this.token.expiresAt > Date.now()) return this.token.value;
    const res = await fetch(`${this.base}/tokenized/checkout/token/grant`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        username: this.config.getOrThrow('BKASH_USERNAME'),
        password: this.config.getOrThrow('BKASH_PASSWORD'),
      },
      body: JSON.stringify({
        app_key: this.config.getOrThrow('BKASH_APP_KEY'),
        app_secret: this.config.getOrThrow('BKASH_APP_SECRET'),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json()) as {
      id_token?: string;
      expires_in?: number;
      statusMessage?: string;
    };
    if (!data.id_token) throw new Error(`bKash token failed: ${data.statusMessage ?? res.status}`);
    this.token = {
      value: data.id_token,
      expiresAt: Date.now() + ((data.expires_in ?? 3600) - 120) * 1000,
    };
    return data.id_token;
  }

  private async call<T>(path: string, body: unknown): Promise<T> {
    const token = await this.grantToken();
    const res = await fetch(`${this.base}/tokenized/checkout/${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: token,
        'X-APP-Key': this.config.getOrThrow('BKASH_APP_KEY'),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    return (await res.json()) as T;
  }

  async create(opts: {
    amount: number;
    invoice: string;
    payer: string;
    callbackURL: string;
  }): Promise<CreateResult> {
    if (this.isMock) {
      const paymentID = `MOCK${Date.now()}${Math.floor(Math.random() * 1000)}`;
      const mock = new URL(opts.callbackURL.replace(/\/callback$/, '/mock'));
      mock.searchParams.set('paymentID', paymentID);
      mock.searchParams.set('amount', String(opts.amount));
      return { paymentID, bkashURL: mock.toString() };
    }
    const data = await this.call<{ paymentID?: string; bkashURL?: string; statusMessage?: string }>(
      'create',
      {
        mode: '0011',
        payerReference: opts.payer,
        callbackURL: opts.callbackURL,
        amount: (opts.amount / 100).toFixed(2),
        currency: 'BDT',
        intent: 'sale',
        merchantInvoiceNumber: opts.invoice,
      },
    );
    if (!data.paymentID || !data.bkashURL)
      throw new Error(`bKash create failed: ${data.statusMessage}`);
    return { paymentID: data.paymentID, bkashURL: data.bkashURL };
  }

  async execute(paymentID: string, expectedAmount: number): Promise<ExecuteResult> {
    if (this.isMock) return { ok: true, trxID: `MOCKTRX${Date.now()}`, amount: expectedAmount };
    try {
      const data = await this.call<{
        transactionStatus?: string;
        trxID?: string;
        amount?: string;
        statusMessage?: string;
      }>('execute', { paymentID });
      const ok = data.transactionStatus === 'Completed';
      return {
        ok,
        trxID: data.trxID,
        amount: data.amount ? Math.round(Number(data.amount) * 100) : undefined,
        message: data.statusMessage,
      };
    } catch (error) {
      this.logger.error(`bKash execute failed: ${(error as Error).message}`);
      return { ok: false, message: (error as Error).message };
    }
  }
}
