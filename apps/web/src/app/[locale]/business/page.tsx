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
  StatCard,
} from '@rentbook/ui';
import {
  api,
  dateTime,
  localPhone,
  money,
  useAction,
  useApi,
  useAuth,
  useErrorText,
} from '@rentbook/ui/client';
import { ArrowLeft, Building2, Printer, Receipt, Trash2, UserPlus, Users } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { RequireLogin } from '@/components/require-login';
import { SiteHeaderClientless } from '@/components/simple-header';
import { Link } from '@/i18n/navigation';

const statusVariant = { PENDING: 'warning', ACTIVE: 'success', REJECTED: 'danger' } as const;

function ApplyForm({ current, onDone }: { current?: BusinessDto | null; onDone: () => void }) {
  const t = useTranslations('business');
  const errorText = useErrorText();
  const action = useAction();
  const [form, setForm] = useState({
    name: current?.name ?? '',
    phone: current ? localPhone(current.phone) : '',
    address: current?.address ?? '',
    tradeLicense: current?.tradeLicense ?? '',
  });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await action.run(() => api<BusinessDto>('/business', { body: form }));
    if (ok) onDone();
  };
  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
      <Field label={t('name')}>
        <Input value={form.name} onChange={set('name')} minLength={2} maxLength={120} required />
      </Field>
      <Field label={t('phone')}>
        <Input
          value={form.phone}
          onChange={set('phone')}
          inputMode="tel"
          placeholder="01XXXXXXXXX"
          required
        />
      </Field>
      <Field label={t('address')}>
        <Input value={form.address} onChange={set('address')} maxLength={200} />
      </Field>
      <Field label={t('tradeLicense')}>
        <Input value={form.tradeLicense} onChange={set('tradeLicense')} maxLength={60} />
      </Field>
      {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
      <Button type="submit" size="lg" disabled={action.busy}>
        {t('submit')}
      </Button>
    </form>
  );
}

function Team({
  business,
  onChange,
}: {
  business: BusinessDto;
  onChange: (b: BusinessDto) => void;
}) {
  const t = useTranslations('business');
  const errorText = useErrorText();
  const action = useAction();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const add = async (e: FormEvent) => {
    e.preventDefault();
    const updated = await action.run(() =>
      api<BusinessDto>('/business/members', { body: { name, phone } }),
    );
    if (updated) {
      onChange(updated);
      setName('');
      setPhone('');
    }
  };
  const remove = async (id: string) => {
    const updated = await action.run(() =>
      api<BusinessDto>(`/business/members/${id}`, { method: 'DELETE' }),
    );
    if (updated) onChange(updated);
  };
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div>
        <h2 className="flex items-center gap-2 font-semibold">
          <Users className="size-4 text-primary" />
          {t('team')}
        </h2>
        <p className="text-xs text-muted-foreground">{t('teamHint')}</p>
      </div>
      <ul className="divide-y divide-border">
        {business.members?.map((m) => (
          <li key={m.id} className="flex min-h-12 items-center gap-3 py-2 text-sm">
            <span className="flex-1">
              <span className="block font-medium">{m.name || localPhone(m.phone)}</span>
              <span className="text-xs text-muted-foreground">{localPhone(m.phone)}</span>
            </span>
            {m.isOwner ? (
              <Badge variant="muted">{t('owner')}</Badge>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                aria-label={t('remove')}
                disabled={action.busy}
                onClick={() => void remove(m.id)}
              >
                <Trash2 />
              </Button>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={(e) => void add(e)} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('memberName')}
          minLength={2}
          maxLength={60}
          required
        />
        <Input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder={t('memberPhone')}
          inputMode="tel"
          required
        />
        <Button type="submit" disabled={action.busy}>
          <UserPlus />
          {t('addMember')}
        </Button>
      </form>
      {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
    </Card>
  );
}

/** Monthly statement table. Also used by the admin panel's print view. */
function Statement() {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const [month, setMonth] = useState(billingMonth(new Date()));
  const { data, error, loading } = useApi<BusinessStatementDto>(
    `/business/statement?month=${month}`,
  );
  return (
    <Card className="flex flex-col gap-3 p-4 print:border-0 print:shadow-none">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Receipt className="size-4 text-primary" />
          {t('business.statement')}
        </h2>
        <div className="flex items-end gap-2 print:hidden">
          <Field label={t('business.month')}>
            <Input
              type="month"
              value={month}
              onChange={(e) => e.target.value && setMonth(e.target.value)}
            />
          </Field>
          <Button variant="outline" onClick={() => window.print()} aria-label={t('business.print')}>
            <Printer />
          </Button>
        </div>
      </div>
      {loading ? <LoadingBlock /> : null}
      {error ? <Alert variant="danger">{errorText(error)}</Alert> : null}
      {data ? (
        <>
          <div className="grid grid-cols-3 gap-2 text-center text-sm">
            <div className="rounded-xl bg-muted p-3">
              <div className="text-xs text-muted-foreground">{t('business.total')}</div>
              <div className="font-bold tabular-nums">{money(data.total, locale)}</div>
            </div>
            <div className="rounded-xl bg-muted p-3">
              <div className="text-xs text-muted-foreground">{t('business.paid')}</div>
              <div className="font-bold tabular-nums">{money(data.paid, locale)}</div>
            </div>
            <div className="rounded-xl bg-muted p-3">
              <div className="text-xs text-muted-foreground">{t('business.due')}</div>
              <div className="font-bold tabular-nums text-destructive">
                {money(data.unpaid, locale)}
              </div>
            </div>
          </div>
          {data.trips.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="py-2">{t('receipt.tripCode')}</th>
                    <th>{t('receipt.date')}</th>
                    <th>{t('receipt.customer')}</th>
                    <th>
                      {t('trip.from')} → {t('trip.to')}
                    </th>
                    <th className="text-right">{t('business.total')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.trips.map((trip) => {
                    const total = (trip.finalFare ?? 0) + trip.waitingCharge;
                    return (
                      <tr key={trip.id} className="border-t border-border/60 align-top">
                        <td className="py-2 font-medium">{trip.code}</td>
                        <td className="py-2">
                          {dateTime(trip.completedAt ?? trip.createdAt, locale)}
                        </td>
                        <td className="py-2">{trip.customer?.name}</td>
                        <td className="max-w-56 py-2 text-xs">
                          {trip.pickupAddress} → {trip.dropAddress}
                        </td>
                        <td className="py-2 text-right tabular-nums">
                          {money(total - Math.min(trip.discount, total), locale)}
                          {trip.paymentStatus === 'PAID' ? (
                            <div className="text-[10px] text-emerald-700">{t('business.paid')}</div>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={<Receipt className="size-5" />} title={t('business.noTrips')} />
          )}
        </>
      ) : null}
    </Card>
  );
}

function BusinessView() {
  const t = useTranslations('business');
  const locale = useLocale();
  const { me, reload: reloadMe } = useAuth();
  const { data, loading, setData, reload } = useApi<BusinessDto | null>('/business');
  const [editing, setEditing] = useState(false);
  if (loading) return <LoadingBlock />;
  const business = data ?? null;
  const isOwner = !!business && business.owner?.id === me?.id;
  const done = async () => {
    setEditing(false);
    await reload();
    await reloadMe();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-secondary text-primary">
          <Building2 className="size-6" />
        </span>
        <div className="flex-1">
          <h1 className="text-xl font-bold">{business?.name ?? t('title')}</h1>
          <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
        </div>
        {business ? (
          <Badge variant={statusVariant[business.status]}>{t(`status.${business.status}`)}</Badge>
        ) : null}
      </div>

      {!business || editing ? (
        <Card className="p-5">
          {!business ? <h2 className="mb-4 font-semibold">{t('apply')}</h2> : null}
          <ApplyForm current={business} onDone={() => void done()} />
        </Card>
      ) : null}

      {business && !editing ? (
        <>
          {business.status === 'PENDING' ? <Alert variant="warning">{t('pending')}</Alert> : null}
          {business.status === 'REJECTED' ? (
            <Alert variant="danger">{t('rejected', { reason: business.rejectReason ?? '' })}</Alert>
          ) : null}
          {isOwner && business.status !== 'ACTIVE' ? (
            <Button variant="outline" onClick={() => setEditing(true)}>
              {t('submit')}
            </Button>
          ) : null}
          {!isOwner ? <Alert>{t('memberNote', { name: business.name })}</Alert> : null}
          {isOwner && business.status === 'ACTIVE' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <StatCard label={t('unpaid')} value={money(business.unpaid, locale)} />
                <StatCard label={t('creditLimit')} value={money(business.creditLimit, locale)} />
              </div>
              <Statement />
              <Team business={business} onChange={setData} />
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

export default function BusinessPage() {
  const t = useTranslations('account');
  return (
    <div className="min-h-dvh bg-muted/40 pb-24 print:bg-white">
      <div className="print:hidden">
        <SiteHeaderClientless />
      </div>
      <RequireLogin>
        <div className="mx-auto max-w-3xl px-4 py-5">
          <Link
            href="/account"
            className="mb-3 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-muted-foreground print:hidden"
          >
            <ArrowLeft className="size-4" />
            {t('title')}
          </Link>
          <BusinessView />
        </div>
      </RequireLogin>
    </div>
  );
}
