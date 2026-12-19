import type { PaymentGateway } from '@rentbook/types';

export interface GatewayCreateInput {
  /** poisha */
  amount: number;
  /** Our own id (Payment or Transaction id) */
  invoice: string;
  /** Payer phone, 01XXXXXXXXX */
  payer: string;
  payerName: string;
  /** Where the gateway sends the payer back: .../payments/<gateway>/callback */
  callbackURL: string;
}

export interface GatewayCreateResult {
  /** Gateway reference we store and look the payment up by on callback */
  paymentID: string;
  /** Page to send the payer to */
  url: string;
}

export interface GatewayExecuteResult {
  ok: boolean;
  trxID?: string;
  /** poisha, what the gateway says was paid */
  amount?: number;
  message?: string;
}

/**
 * One online payment provider. Every client has a mock mode (no keys set) that shows a local
 * test page, so the full flow can be tested before merchant accounts are ready.
 */
export interface PaymentGatewayClient {
  readonly id: PaymentGateway;
  readonly isMock: boolean;
  create(input: GatewayCreateInput): Promise<GatewayCreateResult>;
  /**
   * Confirm the payment after the payer comes back.
   * `extra` carries the gateway's own callback fields (e.g. SSLCommerz val_id).
   */
  execute(
    paymentID: string,
    expectedAmount: number,
    extra: Record<string, string>,
  ): Promise<GatewayExecuteResult>;
}

/** Mock page URL next to the callback: .../payments/<gateway>/mock?paymentID=…&amount=… */
export function mockUrl(callbackURL: string, paymentID: string, amount: number): string {
  const url = new URL(callbackURL.replace(/\/callback$/, '/mock'));
  url.searchParams.set('paymentID', paymentID);
  url.searchParams.set('amount', String(amount));
  return url.toString();
}

export function mockId(prefix: string): string {
  return `MOCK${prefix}${Date.now()}${Math.floor(Math.random() * 1000)}`;
}
