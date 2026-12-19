'use client';

import { MIN_PAYOUT, type PaymentGateway, type PayoutDto, type WalletDto } from '@rentbook/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Input,
  LoadingBlock,
  Segmented,
  Sheet,
} from '@rentbook/ui';
import {
  api,
  dateTime,
  gatewayColor,
  localPhone,
  money,
  PayMethodPicker,
  useAction,
  useApi,
  useAuth,
  useErrorText,
} from '@rentbook/ui/client';
import { ArrowDownLeft, ArrowUpRight, BanknoteArrowUp, Info } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { FleetDriverCard } from '@/components/fleet';
import { useProfile } from '@/components/partner-context';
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

const payoutTone = { PENDING: 'warning', SUCCESS: 'success', FAILED: 'muted' } as const;

/** Withdraw earnings (online and business trips) to bKash or Nagad. */
function Payouts({ wallet, onChange }: { wallet: WalletDto; onChange: () => void }) {
  const t = useTranslations('payouts');
  const locale = useLocale();
  const errorText = useErrorText();
  const { me } = useAuth();
  const list = useApi<PayoutDto[]>('/partner/payouts');
  const action = useAction();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'bkash' | 'nagad'>('bkash');
  const [account, setAccount] = useState(me ? localPhone(me.phone) : '');
  const [sent, setSent] = useState(false);
  const request = async () => {
    const ok = await action.run(() =>
      api('/partner/payouts', {
        body: { amount: Math.round(Number(amount) * 100), method, account },
      }),
    );
    if (ok) {
      setOpen(false);
      setSent(true);
      onChange();
      await list.reload();
    }
  };
  const cancel = async (id: string) => {
    const ok = await action.run(() => api(`/partner/payouts/${id}/cancel`, { body: {} }));
    if (ok) {
      onChange();
      await list.reload();
    }
  };
  const canWithdraw = wallet.available >= MIN_PAYOUT;
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
          <BanknoteArrowUp className="size-5" />
        </span>
        <div className="flex-1">
          <h2 className="font-semibold">{t('title')}</h2>
          <p className="text-xs text-muted-foreground">{t('hint')}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl bg-muted p-3">
          <div className="text-xs text-muted-foreground">{t('available')}</div>
          <div className="text-lg font-bold tabular-nums">{money(wallet.available, locale)}</div>
        </div>
        <div className="rounded-xl bg-muted p-3">
          <div className="text-xs text-muted-foreground">{t('pending')}</div>
          <div className="text-lg font-bold tabular-nums">
            {money(wallet.pendingPayouts, locale)}
          </div>
        </div>
      </div>
      {sent ? <Alert variant="success">{t('requested')}</Alert> : null}
      <Button
        size="lg"
        disabled={!canWithdraw}
        onClick={() => {
          setAmount(String(Math.floor(wallet.available / 100)));
          setOpen(true);
        }}
      >
        {canWithdraw ? t('request') : t('nothing')}
      </Button>
      {list.data?.length ? (
        <ul className="divide-y divide-border text-sm">
          {list.data.map((p) => (
            <li key={p.id} className="flex min-h-12 items-center gap-2 py-2">
              <div className="min-w-0 flex-1">
                <div className="font-medium tabular-nums">{money(p.amount, locale)}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {p.method === 'nagad' ? 'Nagad' : 'bKash'} {p.account} ·{' '}
                  {dateTime(p.createdAt, locale)}
                  {p.reference ? ` · ${p.reference}` : ''}
                </div>
              </div>
              <Badge variant={payoutTone[p.status]}>{t(`status.${p.status}`)}</Badge>
              {p.status === 'PENDING' ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={action.busy}
                  onClick={() => void cancel(p.id)}
                >
                  {t('cancel')}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <Sheet open={open} onClose={() => setOpen(false)} title={t('title')}>
        <div className="flex flex-col gap-4">
          <Field label={t('amount')} hint={t('min', { amount: money(MIN_PAYOUT, locale) })}>
            <Input
              type="number"
              inputMode="numeric"
              min={MIN_PAYOUT / 100}
              max={wallet.available / 100}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="text-2xl font-bold"
            />
          </Field>
          <Field label={t('method')}>
            <Segmented
              value={method}
              onChange={setMethod}
              options={[
                { value: 'bkash', label: 'bKash' },
                { value: 'nagad', label: 'Nagad' },
              ]}
            />
          </Field>
          <Field label={t('account')}>
            <Input
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              inputMode="tel"
              placeholder="01XXXXXXXXX"
            />
          </Field>
          {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
          <Button
            size="lg"
            disabled={action.busy || Number(amount) * 100 < MIN_PAYOUT}
            onClick={() => void request()}
          >
            {t('request')}
          </Button>
        </div>
      </Sheet>
    </Card>
  );
}

function WalletView() {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const { data, error, loading, reload } = useApi<WalletDto>('/partner/wallet');
  const [payOpen, setPayOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentGateway>('bkash');
  const pay = useAction();

  if (loading) return <LoadingBlock />;
  if (error || !data) return <Alert variant="danger">{errorText(error)}</Alert>;

  const startPay = async () => {
    const res = await pay.run(() =>
      api<{ url: string }>('/partner/wallet/pay', {
        body: { amount: Math.round(Number(amount) * 100), method },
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
            className="w-full"
            onClick={() => {
              setAmount(String(Math.max(10, Math.ceil(data.due / 100))));
              setPayOpen(true);
            }}
          >
            {t('partner.payDues')}
          </Button>
        </div>
      </Card>

      <Payouts wallet={data} onChange={() => void reload()} />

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
          <PayMethodPicker value={method} onChange={setMethod} />
          {pay.error ? <Alert variant="danger">{errorText(pay.error)}</Alert> : null}
          <Button
            size="lg"
            className="text-white hover:opacity-90"
            style={{ backgroundColor: gatewayColor[method] }}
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

/** Fleet drivers have no money of their own here: the owner's wallet pays and earns. */
function WalletOrOwner() {
  const p = useProfile().data!;
  return p.fleetOwner ? <FleetDriverCard owner={p.fleetOwner} /> : <WalletView />;
}

export default function WalletPage() {
  const t = useTranslations('partner');
  return (
    <PartnerShell title={t('wallet')}>
      <div className="mx-auto max-w-xl">
        <WalletOrOwner />
      </div>
    </PartnerShell>
  );
}
