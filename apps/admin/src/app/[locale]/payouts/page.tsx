'use client';

import type { PayoutDto } from '@rentbook/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  LoadingBlock,
  Segmented,
  Sheet,
} from '@rentbook/ui';
import {
  api,
  dateTime,
  localPhone,
  money,
  useAction,
  useApi,
  useErrorText,
} from '@rentbook/ui/client';
import { BanknoteArrowUp, Copy } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { AdminShell } from '@/components/admin-shell';

const tone = { PENDING: 'warning', SUCCESS: 'success', FAILED: 'muted' } as const;

function PayoutCard({ p, onDone }: { p: PayoutDto; onDone: () => void }) {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const action = useAction();
  const [mode, setMode] = useState<'paid' | 'reject' | null>(null);
  const [text, setText] = useState('');
  const submit = async () => {
    const ok = await action.run(() =>
      mode === 'paid'
        ? api(`/admin/payouts/${p.id}/paid`, { body: { reference: text } })
        : api(`/admin/payouts/${p.id}/reject`, { body: { reason: text } }),
    );
    if (ok) {
      setMode(null);
      setText('');
      onDone();
    }
  };
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
          <BanknoteArrowUp className="size-5" />
        </span>
        <div className="min-w-0 flex-1 text-sm">
          <div className="text-lg font-bold tabular-nums">{money(p.amount, locale)}</div>
          <div className="flex items-center gap-1.5 font-medium">
            {p.method === 'nagad' ? 'Nagad' : 'bKash'} {p.account}
            {p.account ? (
              <button
                type="button"
                className="grid size-7 place-items-center rounded-md hover:bg-muted"
                aria-label={t('common.copy')}
                onClick={() => void navigator.clipboard?.writeText(p.account ?? '')}
              >
                <Copy className="size-3.5" />
              </button>
            ) : null}
          </div>
          {p.user ? (
            <div className="text-xs text-muted-foreground">
              {p.user.name} · {localPhone(p.user.phone)} · {t('ops.balance')}{' '}
              {money(p.user.balance, locale)}
            </div>
          ) : null}
          <div className="text-xs text-muted-foreground">
            {dateTime(p.createdAt, locale)}
            {p.reference ? ` · ${p.reference}` : ''}
            {p.status === 'FAILED' && p.note ? ` · ${p.note}` : ''}
          </div>
        </div>
        <Badge variant={tone[p.status]}>{t(`payouts.status.${p.status}`)}</Badge>
      </div>
      {p.status === 'PENDING' ? (
        <div className="mt-3 flex justify-end gap-2 border-t border-border pt-3">
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive"
            onClick={() => setMode('reject')}
          >
            {t('ops.reject')}
          </Button>
          <Button size="sm" onClick={() => setMode('paid')}>
            {t('ops.markPaid')}
          </Button>
        </div>
      ) : null}
      <Sheet
        open={mode !== null}
        onClose={() => setMode(null)}
        title={mode === 'paid' ? t('ops.markPaid') : t('ops.reject')}
      >
        <div className="flex flex-col gap-4">
          <Field label={mode === 'paid' ? t('ops.trxId') : t('ops.reason')}>
            <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} />
          </Field>
          {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
          <Button
            size="lg"
            variant={mode === 'paid' ? 'default' : 'destructive'}
            disabled={action.busy || text.trim().length < 3}
            onClick={() => void submit()}
          >
            {mode === 'paid' ? t('ops.markPaid') : t('ops.reject')}
          </Button>
        </div>
      </Sheet>
    </Card>
  );
}

function Payouts() {
  const t = useTranslations();
  const errorText = useErrorText();
  const [status, setStatus] = useState<'PENDING' | 'ALL'>('PENDING');
  const { data, error, loading, reload } = useApi<PayoutDto[]>(
    `/admin/payouts${status === 'PENDING' ? '?status=PENDING' : ''}`,
  );
  return (
    <div className="flex flex-col gap-4">
      <Segmented
        value={status}
        onChange={setStatus}
        options={[
          { value: 'PENDING', label: t('payouts.status.PENDING') },
          { value: 'ALL', label: t('common.all') },
        ]}
      />
      {loading ? <LoadingBlock /> : null}
      {error ? <Alert variant="danger">{errorText(error)}</Alert> : null}
      {data && !data.length ? (
        <EmptyState icon={<BanknoteArrowUp className="size-5" />} title={t('ops.emptyPayouts')} />
      ) : null}
      {data?.map((p) => (
        <PayoutCard key={p.id} p={p} onDone={() => void reload()} />
      ))}
    </div>
  );
}

export default function PayoutsPage() {
  const t = useTranslations('ops');
  return (
    <AdminShell title={t('payouts')}>
      <div className="mx-auto max-w-3xl">
        <Payouts />
      </div>
    </AdminShell>
  );
}
