import {
  All,
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  Req,
  Res,
} from '@nestjs/common';
import type { PaymentGateway } from '@rentbook/types';
import type { Request, Response } from 'express';
import { PaymentsService } from './payments.service';

const LOOK: Record<PaymentGateway, { name: string; color: string }> = {
  bkash: { name: 'bKash', color: '#e2136e' },
  nagad: { name: 'Nagad', color: '#f6921e' },
  card: { name: 'কার্ড (Visa / Mastercard)', color: '#1d4ed8' },
};

/** Normalise each gateway's status word to success | cancel | failure. */
function normaliseStatus(raw: string): 'success' | 'cancel' | 'failure' {
  const s = raw.toLowerCase();
  if (s === 'success' || s === 'valid') return 'success';
  if (s === 'cancel' || s === 'cancelled' || s === 'aborted') return 'cancel';
  return 'failure';
}

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  /** Online methods and whether each one is still in test mode. */
  @Get('methods')
  methods() {
    return this.payments.methods();
  }

  /**
   * Every gateway sends the payer back here.
   * bKash: GET ?paymentID&status · Nagad: GET ?payment_ref_id&status · card (SSLCommerz): POST tran_id, val_id.
   */
  @All(':gateway/callback')
  async callback(@Param('gateway') gateway: string, @Req() req: Request, @Res() res: Response) {
    const fields: Record<string, string> = {};
    const add = (src: unknown) => {
      if (src && typeof src === 'object') {
        for (const [k, v] of Object.entries(src as Record<string, unknown>)) {
          if (typeof v === 'string') fields[k] = v;
        }
      }
    };
    add(req.query);
    add(req.body);
    const paymentID = fields.paymentID ?? fields.payment_ref_id ?? fields.tran_id ?? '';
    const status = normaliseStatus(fields.status ?? '');
    res.redirect(303, await this.payments.handleCallback(gateway, paymentID, status, fields));
  }

  /** Stand-in for the gateway's payment page while no merchant account is configured. */
  @Get(':gateway/mock')
  @Header('Content-Type', 'text/html; charset=utf-8')
  mock(@Param('gateway') gateway: string, @Req() req: Request) {
    if (!(gateway in LOOK) || !this.payments.isMock(gateway)) throw new NotFoundException();
    const look = LOOK[gateway as PaymentGateway];
    const id = encodeURIComponent(String(req.query.paymentID ?? ''));
    const taka = (Number(req.query.amount) / 100 || 0).toLocaleString('en-BD');
    return `<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${look.name} (test)</title><style>body{font-family:system-ui,sans-serif;background:${look.color};margin:0;display:grid;place-items:center;min-height:100vh}
.c{background:#fff;border-radius:20px;padding:28px;max-width:340px;width:90%;text-align:center}
a{display:block;margin-top:12px;padding:14px;border-radius:12px;text-decoration:none;font-weight:600}
.p{background:${look.color};color:#fff}.x{background:#eee;color:#333}</style></head>
<body><div class="c"><h2>${look.name} টেস্ট পেমেন্ট</h2><p>এটা টেস্ট মোড। আসল টাকা কাটবে না।</p><h1>৳${taka}</h1>
<a class="p" href="callback?paymentID=${id}&status=success">পেমেন্ট করুন</a>
<a class="x" href="callback?paymentID=${id}&status=cancel">বাতিল</a></div></body></html>`;
  }
}
