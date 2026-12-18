'use client';

import type { AdminWalletDto, WalletDto } from '@rentbook/types';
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
import { Search, Wallet } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useDeferredValue, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { MoneyInput } from '@/components/money-input';

function WalletSheet({
  wallet,
  onClose,
  onChanged,
}: {
  wallet: AdminWalletDto;
  onClose: () => void;
  onChanged: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const detail = useApi<WalletDto>(`/admin/wallets/${wallet.userId}`);
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState('');
  const [limit, setLimit] = useState(wallet.negativeLimit);
  const action = useAction();

  const run = async (fn: () => Promise<unknown>) => {
    const res = await action.run(fn);
    if (res) {
      await detail.reload();
      onChanged();
    }
    return res;
  };
  const d = detail.data;

  return (
    <Sheet open onClose={onClose} title={`${wallet.name} · ${localPhone(wallet.phone)}`}>
      {!d ? (
        <LoadingBlock />
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex items-end justify-between rounded-2xl bg-muted p-4">
            <div>
              <div className="text-xs text-muted-foreground">{t('admin.balance')}</div>
              <div
                className={`text-3xl font-bold tabular-nums ${d.balance < 0 ? 'text-red-700' : ''}`}
              >
                {money(d.balance, locale)}
              </div>
            </div>
            <Button
              variant={d.isBlocked ? 'default' : 'destructive'}
              size="sm"
              disabled={action.busy}
              onClick={() =>
                void run(() =>
                  api(`/admin/wallets/${wallet.userId}`, {
                    method: 'PATCH',
                    body: { isBlocked: !d.isBlocked },
                  }),
                )
              }
            >
              {d.isBlocked ? t('admin.unblock') : t('admin.block')}
            </Button>
          </div>

          <div className="flex flex-col gap-3">
            <h3 className="font-semibold">{t('admin.adjust')}</h3>
            <Field label={t('admin.amount')} hint={t('admin.adjustHint')}>
              <MoneyInput value={amount} onChange={setAmount} allowNegative />
            </Field>
            <Field label={t('admin.note')}>
              <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
            </Field>
            <Button
              disabled={!amount || !note.trim() || action.busy}
              onClick={async () => {
                if (
                  await run(() =>
                    api(`/admin/wallets/${wallet.userId}/adjust`, {
                      body: { amount, note: note.trim() },
                    }),
                  )
                ) {
                  setAmount(0);
                  setNote('');
                }
              }}
            >
              {t('common.save')}
            </Button>
          </div>

          <div className="flex items-end gap-2">
            <Field label={t('admin.limit')} className="flex-1">
              <MoneyInput value={limit} onChange={setLimit} />
            </Field>
            <Button
              variant="outline"
              className="h-12"
              disabled={action.busy || limit === d.negativeLimit}
              onClick={() =>
                void run(() =>
                  api(`/admin/wallets/${wallet.userId}`, {
                    method: 'PATCH',
                    body: { negativeLimit: limit },
                  }),
                )
              }
            >
              {t('common.save')}
            </Button>
          </div>

          {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}

          <div>
            <h3 className="mb-2 font-semibold">{t('partner.transactions')}</h3>
            <ul className="divide-y divide-border rounded-2xl border border-border">
              {d.transactions.map((tx) => (
                <li
                  key={tx.id}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-medium">
                      {t(`partner.tx.${tx.type}`)}{' '}
                      {tx.tripCode ? (
                        <span className="text-muted-foreground">· {tx.tripCode}</span>
                      ) : null}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {dateTime(tx.createdAt, locale)} {tx.note ? `· ${tx.note}` : ''}{' '}
                      {tx.status !== 'SUCCESS' ? `· ${tx.status}` : ''}
                    </div>
                  </div>
                  <span
                    className={`font-semibold tabular-nums ${tx.amount >= 0 ? 'text-emerald-700' : 'text-red-700'}`}
                  >
                    {money(tx.amount, locale)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </Sheet>
  );
}

function Wallets() {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const params = useSearchParams();
  const [filter, setFilter] = useState<'ALL' | 'DUE' | 'BLOCKED'>(
    (params.get('filter') as 'DUE' | 'BLOCKED') ?? 'ALL',
  );
  const [q, setQ] = useState('');
  const query = useDeferredValue(q);
  const [open, setOpen] = useState<AdminWalletDto | null>(null);
  const search = new URLSearchParams();
  if (filter !== 'ALL') search.set('filter', filter);
  if (query.trim()) search.set('q', query.trim());
  const { data, error, loading, reload } = useApi<AdminWalletDto[]>(`/admin/wallets?${search}`);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('admin.searchPlaceholder')}
            className="pl-10"
          />
        </div>
        <Segmented
          value={filter}
          onChange={setFilter}
          className="sm:w-80"
          options={[
            { value: 'ALL', label: t('common.all') },
            { value: 'DUE', label: t('admin.filterDue') },
            { value: 'BLOCKED', label: t('admin.filterBlocked') },
          ]}
        />
      </div>
      {loading ? (
        <LoadingBlock />
      ) : error || !data ? (
        <Alert variant="danger">{errorText(error)}</Alert>
      ) : data.length ? (
        <Card className="divide-y divide-border">
          {data.map((w) => (
            <button
              key={w.userId}
              type="button"
              onClick={() => setOpen(w)}
              className="flex w-full items-center gap-3 p-4 text-left hover:bg-muted/50"
            >
              <div className="min-w-0 flex-1">
                <div className="font-medium">{w.name || '—'}</div>
                <div className="text-xs text-muted-foreground">
                  {localPhone(w.phone)} · {t('admin.limit')} {money(w.negativeLimit, locale)}
                </div>
              </div>
              {w.isBlocked ? <Badge variant="danger">{t('admin.blocked')}</Badge> : null}
              <div
                className={`font-semibold tabular-nums ${w.balance < 0 ? 'text-red-700' : 'text-emerald-700'}`}
              >
                {money(w.balance, locale)}
              </div>
            </button>
          ))}
        </Card>
      ) : (
        <EmptyState icon={<Wallet className="size-5" />} title={t('common.empty')} />
      )}
      {open ? (
        <WalletSheet wallet={open} onClose={() => setOpen(null)} onChanged={() => void reload()} />
      ) : null}
    </div>
  );
}

export default function WalletsPage() {
  const t = useTranslations('admin');
  return (
    <AdminShell title={t('wallets')}>
      <Suspense>
        <Wallets />
      </Suspense>
    </AdminShell>
  );
}
