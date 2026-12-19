'use client';

import { billingMonth, type BusinessDto, type BusinessStatementDto } from '@rentbook/types';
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
import { Building2, Receipt } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { MoneyInput } from '@/components/money-input';

const tone = { PENDING: 'warning', ACTIVE: 'success', REJECTED: 'danger' } as const;

function StatementSheet({ business, onClose }: { business: BusinessDto; onClose: () => void }) {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const [month, setMonth] = useState(billingMonth(new Date()));
  const { data, loading, reload } = useApi<BusinessStatementDto>(
    `/admin/businesses/${business.id}/statement?month=${month}`,
  );
  const action = useAction();
  const markPaid = async () => {
    const ok = await action.run(() =>
      api(`/admin/businesses/${business.id}/mark-paid`, { body: { month } }),
    );
    if (ok) await reload();
  };
  return (
    <Sheet open onClose={onClose} title={`${t('business.statement')} · ${business.name}`}>
      <div className="flex flex-col gap-3">
        <Field label={t('business.month')}>
          <Input
            type="month"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
          />
        </Field>
        {loading ? <LoadingBlock /> : null}
        {data ? (
          <>
            <div className="grid grid-cols-3 gap-2 text-center text-sm">
              <div className="rounded-xl bg-muted p-2">
                <div className="text-xs text-muted-foreground">{t('business.total')}</div>
                <div className="font-bold">{money(data.total, locale)}</div>
              </div>
              <div className="rounded-xl bg-muted p-2">
                <div className="text-xs text-muted-foreground">{t('business.paid')}</div>
                <div className="font-bold">{money(data.paid, locale)}</div>
              </div>
              <div className="rounded-xl bg-muted p-2">
                <div className="text-xs text-muted-foreground">{t('business.due')}</div>
                <div className="font-bold text-destructive">{money(data.unpaid, locale)}</div>
              </div>
            </div>
            <ul className="max-h-72 divide-y divide-border overflow-y-auto text-sm">
              {data.trips.map((trip) => (
                <li key={trip.id} className="flex justify-between gap-2 py-2">
                  <span className="min-w-0">
                    <span className="block font-medium">
                      {trip.code} · {trip.customer?.name}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {dateTime(trip.completedAt ?? trip.createdAt, locale)} · {trip.pickupAddress}{' '}
                      → {trip.dropAddress}
                    </span>
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    {money((trip.finalFare ?? 0) + trip.waitingCharge - trip.discount, locale)}
                    {trip.paymentStatus === 'PAID' ? (
                      <span className="block text-[10px] text-emerald-700">
                        {t('business.paid')}
                      </span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
            {!data.trips.length ? (
              <p className="text-center text-sm text-muted-foreground">{t('business.noTrips')}</p>
            ) : null}
            {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
            {data.unpaid > 0 ? (
              <Button size="lg" disabled={action.busy} onClick={() => void markPaid()}>
                {t('ops.markMonthPaid')}
              </Button>
            ) : null}
          </>
        ) : null}
      </div>
    </Sheet>
  );
}

function BusinessCard({ b, onChange }: { b: BusinessDto; onChange: () => void }) {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const action = useAction();
  const [limit, setLimit] = useState(b.creditLimit);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [statementOpen, setStatementOpen] = useState(false);
  const [reason, setReason] = useState('');
  const run = async (fn: () => Promise<unknown>) => {
    const ok = await action.run(fn);
    if (ok) {
      setRejectOpen(false);
      onChange();
    }
  };
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
          <Building2 className="size-5" />
        </span>
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-semibold">{b.name}</div>
          <div className="text-xs text-muted-foreground">
            {localPhone(b.phone)}
            {b.address ? ` · ${b.address}` : ''}
            {b.tradeLicense ? ` · ${t('business.tradeLicense')}: ${b.tradeLicense}` : ''}
          </div>
          {b.owner ? (
            <div className="text-xs text-muted-foreground">
              {t('business.owner')}: {b.owner.name} · {localPhone(b.owner.phone)} ·{' '}
              {t('business.team')}: {b.members?.length ?? 0}
            </div>
          ) : null}
          {b.rejectReason ? (
            <div className="mt-1 text-xs text-destructive">{b.rejectReason}</div>
          ) : null}
        </div>
        <div className="text-right">
          <Badge variant={tone[b.status]}>{t(`business.status.${b.status}`)}</Badge>
          {b.status === 'ACTIVE' ? (
            <div className="mt-1 text-xs text-muted-foreground">
              {t('business.unpaid')}: <b className="text-foreground">{money(b.unpaid, locale)}</b>
            </div>
          ) : null}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-end justify-end gap-2 border-t border-border pt-3">
        <div className="w-40">
          <Field label={t('business.creditLimit')}>
            <MoneyInput value={limit} onChange={setLimit} />
          </Field>
        </div>
        {b.status === 'ACTIVE' ? (
          <>
            <Button
              size="sm"
              variant="outline"
              disabled={action.busy || limit === b.creditLimit}
              onClick={() =>
                void run(() =>
                  api(`/admin/businesses/${b.id}`, {
                    method: 'PATCH',
                    body: { creditLimit: limit },
                  }),
                )
              }
            >
              {t('ops.setLimit')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setStatementOpen(true)}>
              <Receipt />
              {t('ops.viewStatement')}
            </Button>
          </>
        ) : (
          <>
            {b.status === 'PENDING' ? (
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive"
                onClick={() => setRejectOpen(true)}
              >
                {t('ops.reject')}
              </Button>
            ) : null}
            <Button
              size="sm"
              disabled={action.busy}
              onClick={() =>
                void run(() =>
                  api(`/admin/businesses/${b.id}/approve`, { body: { creditLimit: limit } }),
                )
              }
            >
              {t('ops.approve')}
            </Button>
          </>
        )}
      </div>
      {action.error ? (
        <Alert variant="danger" className="mt-3">
          {errorText(action.error)}
        </Alert>
      ) : null}
      <Sheet open={rejectOpen} onClose={() => setRejectOpen(false)} title={t('ops.reject')}>
        <div className="flex flex-col gap-4">
          <Field label={t('ops.reason')}>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} />
          </Field>
          <Button
            variant="destructive"
            size="lg"
            disabled={action.busy || reason.trim().length < 3}
            onClick={() =>
              void run(() => api(`/admin/businesses/${b.id}/reject`, { body: { reason } }))
            }
          >
            {t('ops.reject')}
          </Button>
        </div>
      </Sheet>
      {statementOpen ? (
        <StatementSheet business={b} onClose={() => setStatementOpen(false)} />
      ) : null}
    </Card>
  );
}

function Businesses() {
  const t = useTranslations();
  const errorText = useErrorText();
  const params = useSearchParams();
  const [status, setStatus] = useState<'PENDING' | 'ACTIVE' | 'ALL'>(
    params.get('status') === 'PENDING' ? 'PENDING' : 'ALL',
  );
  const { data, error, loading, reload } = useApi<BusinessDto[]>(
    `/admin/businesses${status === 'ALL' ? '' : `?status=${status}`}`,
  );
  return (
    <div className="flex flex-col gap-4">
      <Segmented
        value={status}
        onChange={setStatus}
        options={[
          { value: 'ALL', label: t('common.all') },
          { value: 'PENDING', label: t('business.status.PENDING') },
          { value: 'ACTIVE', label: t('business.status.ACTIVE') },
        ]}
      />
      {loading ? <LoadingBlock /> : null}
      {error ? <Alert variant="danger">{errorText(error)}</Alert> : null}
      {data && !data.length ? (
        <EmptyState icon={<Building2 className="size-5" />} title={t('ops.emptyBusinesses')} />
      ) : null}
      {data?.map((b) => (
        <BusinessCard key={b.id} b={b} onChange={() => void reload()} />
      ))}
    </div>
  );
}

export default function BusinessesPage() {
  const t = useTranslations('ops');
  return (
    <AdminShell title={t('businesses')}>
      <div className="mx-auto max-w-3xl">
        <Suspense>
          <Businesses />
        </Suspense>
      </div>
    </AdminShell>
  );
}
