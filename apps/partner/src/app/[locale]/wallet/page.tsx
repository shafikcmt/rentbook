'use client';

import type { WalletDto } from '@rentbook/types';
import { Alert, Button, Card, Field, Input, LoadingBlock, Sheet } from '@rentbook/ui';
import { api, dateTime, money, useAction, useApi, useErrorText } from '@rentbook/ui/client';
import { ArrowDownLeft, ArrowUpRight, Info } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { PartnerShell } from '@/components/partner-shell';

function PaymentResult() {
  const t = useTranslations('partner');
  const params = useSearchParams();
  const result = params.get('payment');
  if (result === 'success') return <Alert variant="success">{t('paySuccess')}</Alert>;
  if (result === 'cancelled') return <Alert variant="warning">{t('payCancelled')}</Alert>;
  if (result === 'failed') return <Alert variant="danger">{t('payFailed')}</Alert>;
  return null;
}

function WalletView() {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const { data, error, loading } = useApi<WalletDto>('/partner/wallet');
  const [payOpen, setPayOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const pay = useAction();

  if (loading) return <LoadingBlock />;
  if (error || !data) return <Alert variant="danger">{errorText(error)}</Alert>;

  const startPay = async () => {
    const res = await pay.run(() =>
      api<{ url: string }>('/partner/wallet/pay', {
        body: { amount: Math.round(Number(amount) * 100) },
      }),
    );
    if (res) window.location.href = res.url;
  };
  const usedPct = data.negativeLimit
    ? Math.min(100, Math.round((data.due / data.negativeLimit) * 100))
    : 0;

  return (
    <div className="flex flex-col gap-4">
      <Suspense>
        <PaymentResult />
      </Suspense>
      {data.isBlocked ? <Alert variant="danger" title={t('partner.blockedWarning')} /> : null}

      <Card className="overflow-hidden">
        <div
          className={`p-6 text-primary-foreground ${data.balance < 0 ? 'bg-gradient-to-br from-rose-600 to-red-700' : 'bg-gradient-to-br from-primary to-emerald-700'}`}
        >
          <div className="text-sm opacity-80">{t('partner.walletBalance')}</div>
          <div className="mt-1 text-4xl font-bold tracking-tight tabular-nums">
            {money(data.balance, locale)}
          </div>
          <div className="mt-4">
            <div className="flex justify-between text-xs opacity-90">
              <span>
                {t('partner.due')}: {money(data.due, locale)}
              </span>
              <span>
                {t('partner.dueLimit')}: {money(data.negativeLimit, locale)}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/25">
              <div className="h-full rounded-full bg-white" style={{ width: `${usedPct}%` }} />
            </div>
          </div>
        </div>
        <div className="p-4">
          <Button
            size="lg"
            className="w-full bg-[#e2136e] text-white hover:bg-[#c81062]"
            onClick={() => {
              setAmount(String(Math.max(10, Math.ceil(data.due / 100))));
              setPayOpen(true);
            }}
          >
            {t('partner.payDues')}
          </Button>
        </div>
      </Card>

      <div className="flex gap-2 rounded-2xl bg-secondary/60 p-4 text-sm text-secondary-foreground">
        <Info className="mt-0.5 size-4 shrink-0" />
        {t('partner.walletHow')}
      </div>

      <Card>
        <h2 className="border-b border-border p-4 font-semibold">{t('partner.transactions')}</h2>
        {data.transactions.length ? (
          <ul className="divide-y divide-border">
            {data.transactions.map((tx) => (
              <li key={tx.id} className="flex items-center gap-3 px-4 py-3">
                <span
                  className={`grid size-9 place-items-center rounded-full ${tx.amount >= 0 ? 'bg-emerald-500/10 text-emerald-700' : 'bg-red-500/10 text-red-700'}`}
                >
                  {tx.amount >= 0 ? (
                    <ArrowDownLeft className="size-4" />
                  ) : (
                    <ArrowUpRight className="size-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">
                    {t(`partner.tx.${tx.type}`)}
                    {tx.tripCode ? (
                      <span className="text-muted-foreground"> · {tx.tripCode}</span>
                    ) : null}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {dateTime(tx.createdAt, locale)}
                    {tx.status === 'PENDING'
                      ? ` · ${t('partner.txPending')}`
                      : tx.status === 'FAILED'
                        ? ` · ${t('partner.txFailed')}`
                        : ''}
                  </div>
                </div>
                <div
                  className={`text-sm font-semibold tabular-nums ${tx.status !== 'SUCCESS' ? 'text-muted-foreground line-through' : tx.amount >= 0 ? 'text-emerald-700' : 'text-red-700'}`}
                >
                  {tx.amount >= 0 ? '+' : ''}
                  {money(tx.amount, locale)}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-6 text-center text-sm text-muted-foreground">{t('common.empty')}</p>
        )}
      </Card>

      <Sheet open={payOpen} onClose={() => setPayOpen(false)} title={t('partner.payTitle')}>
        <div className="flex flex-col gap-4">
          <Field label={t('partner.payAmount')} hint={t('partner.payHint')}>
            <Input
              type="number"
              inputMode="numeric"
              min={10}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="text-2xl font-bold"
            />
          </Field>
          {pay.error ? <Alert variant="danger">{errorText(pay.error)}</Alert> : null}
          <Button
            size="lg"
            className="bg-[#e2136e] text-white hover:bg-[#c81062]"
            disabled={pay.busy || Number(amount) < 10}
            onClick={() => void startPay()}
          >
            {t('partner.payDues')}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

export default function WalletPage() {
  const t = useTranslations('partner');
  return (
    <PartnerShell title={t('wallet')}>
      <div className="mx-auto max-w-xl">
        <WalletView />
      </div>
    </PartnerShell>
  );
}
