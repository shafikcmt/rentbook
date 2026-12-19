'use client';

import type { TripDto } from '@rentbook/types';
import { Alert, Button, LoadingBlock } from '@rentbook/ui';
import { dateTime, localPhone, money, number, useApi, useErrorText } from '@rentbook/ui/client';
import { ArrowLeft, Printer } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { RequireLogin } from '@/components/require-login';
import { Link } from '@/i18n/navigation';

/** Printable receipt (browser "Save as PDF" gives the customer an invoice file). */
function Receipt({ id }: { id: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const { data: trip, error, loading } = useApi<TripDto>(`/trips/${id}`);
  if (loading) return <LoadingBlock />;
  if (error || !trip) return <Alert variant="danger">{errorText(error)}</Alert>;
  const total = (trip.finalFare ?? 0) + trip.waitingCharge;
  const discount = Math.min(trip.discount, total);
  const rows: Array<[string, string]> = [
    [t('trip.fare'), money(trip.finalFare ?? trip.estimatedFare, locale)],
    ...(trip.waitingCharge
      ? [
          [
            `${t('trip.waitingCharge')} (${number(trip.waitedMinutes, locale)} ${t('common.minutes')})`,
            money(trip.waitingCharge, locale),
          ] as [string, string],
        ]
      : []),
    ...(discount ? [[t('trip.discount'), `−${money(discount, locale)}`] as [string, string]] : []),
  ];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <Link
          href={`/trips/${id}`}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted-foreground"
        >
          <ArrowLeft className="size-4" />
          {t('trip.code', { code: trip.code })}
        </Link>
        <Button onClick={() => window.print()}>
          <Printer />
          {t('receipt.print')}
        </Button>
      </div>
      <article className="rounded-2xl border border-border bg-card p-6 print:border-0 print:p-0">
        <header className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div className="flex items-center gap-2 text-lg font-bold">
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              R
            </span>
            {t('common.appName')}
          </div>
          <div className="text-right">
            <div className="text-xl font-bold">{t('receipt.title')}</div>
            <div className="text-xs text-muted-foreground">{trip.code}</div>
          </div>
        </header>
        <dl className="grid grid-cols-2 gap-3 py-4 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">{t('receipt.customer')}</dt>
            <dd className="font-medium">{trip.customer?.name}</dd>
            {trip.businessName ? <dd className="text-xs">{trip.businessName}</dd> : null}
          </div>
          <div className="text-right">
            <dt className="text-xs text-muted-foreground">{t('receipt.date')}</dt>
            <dd className="font-medium">{dateTime(trip.completedAt ?? trip.createdAt, locale)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t('trip.driver')}</dt>
            <dd className="font-medium">{trip.driver?.name ?? '—'}</dd>
            {trip.vehicle ? <dd className="text-xs">{trip.vehicle.registrationNumber}</dd> : null}
            {trip.driver ? <dd className="text-xs">{localPhone(trip.driver.phone)}</dd> : null}
          </div>
          <div className="text-right">
            <dt className="text-xs text-muted-foreground">{t('receipt.payment')}</dt>
            <dd className="font-medium">{t(`receipt.method.${trip.paymentMethod}`)}</dd>
          </div>
        </dl>
        <div className="rounded-xl bg-muted/60 p-3 text-sm">
          <div>
            <span className="text-muted-foreground">{t('trip.from')}: </span>
            {trip.pickupAddress}
          </div>
          <div>
            <span className="text-muted-foreground">{t('trip.to')}: </span>
            {trip.dropAddress}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {t(`vehicles.${trip.vehicleType}`)}
            {trip.distanceKm ? ` · ${number(trip.distanceKm, locale)} ${t('common.km')}` : ''}
          </div>
        </div>
        <table className="mt-4 w-full text-sm">
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label} className="border-b border-border/60">
                <td className="py-2 text-muted-foreground">{label}</td>
                <td className="py-2 text-right tabular-nums">{value}</td>
              </tr>
            ))}
            <tr className="text-base font-bold">
              <td className="pt-3">{t('trip.total')}</td>
              <td className="pt-3 text-right tabular-nums">{money(total - discount, locale)}</td>
            </tr>
          </tbody>
        </table>
        <p className="mt-6 text-center text-xs text-muted-foreground">{t('receipt.thanks')}</p>
      </article>
    </div>
  );
}

export default function ReceiptPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="min-h-dvh bg-muted/40 print:bg-white">
      <RequireLogin>
        <div className="mx-auto max-w-xl px-4 py-6">
          <Receipt id={id} />
        </div>
      </RequireLogin>
    </div>
  );
}
