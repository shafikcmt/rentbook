import { Controller, Get, Header, NotFoundException, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { PaymentsService } from './payments.service';

@Controller('payments/bkash')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get('callback')
  async callback(
    @Query('paymentID') paymentID: string,
    @Query('status') status: string,
    @Res() res: Response,
  ) {
    res.redirect(await this.payments.handleCallback(String(paymentID ?? ''), String(status ?? '')));
  }

  /** Stand-in for the bKash payment page while no merchant account is configured. */
  @Get('mock')
  @Header('Content-Type', 'text/html; charset=utf-8')
  mock(@Query('paymentID') paymentID: string, @Query('amount') amount: string) {
    if (!this.payments.isMock) throw new NotFoundException();
    const id = encodeURIComponent(String(paymentID ?? ''));
    const taka = (Number(amount) / 100 || 0).toLocaleString('en-BD');
    return `<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>bKash (test)</title><style>body{font-family:system-ui,sans-serif;background:#e2136e;margin:0;display:grid;place-items:center;min-height:100vh}
.c{background:#fff;border-radius:20px;padding:28px;max-width:340px;width:90%;text-align:center}
a{display:block;margin-top:12px;padding:14px;border-radius:12px;text-decoration:none;font-weight:600}
.p{background:#e2136e;color:#fff}.x{background:#eee;color:#333}</style></head>
<body><div class="c"><h2>bKash টেস্ট পেমেন্ট</h2><p>এটা টেস্ট মোড। আসল টাকা কাটবে না।</p><h1>৳${taka}</h1>
<a class="p" href="callback?paymentID=${id}&status=success">পেমেন্ট করুন</a>
<a class="x" href="callback?paymentID=${id}&status=cancel">বাতিল</a></div></body></html>`;
  }
}
