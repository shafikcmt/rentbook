'use client';

import type { AdminAnalyticsDto } from '@rentbook/types';
import { Alert, Card, LoadingBlock, Segmented, StatCard } from '@rentbook/ui';
import { MiniBars, money, number, ShareBars, useApi, useErrorText } from '@rentbook/ui/client';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { AdminShell } from '@/components/admin-shell';

function Analytics() {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const [days, setDays] = useState<'7' | '30' | '90'>('30');
  const { data, error, loading } = useApi<AdminAnalyticsDto>(`/admin/analytics?days=${days}`);
  const n = (v: number) => number(v, locale, 0);
  return (
    <div className="flex flex-col gap-4">
      <Segmented
        value={days}
        onChange={setDays}
        className="max-w-sm"
        options={(['7', '30', '90'] as const).map((d) => ({
          value: d,
          label: t('ops.lastDays', { days: number(Number(d), locale) }),
        }))}
      />
      {loading ? <LoadingBlock /> : null}
      {error ? <Alert variant="danger">{errorText(error)}</Alert> : null}
      {data ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label={t('business.trips')} value={n(data.totals.trips)} />
            <StatCard
              label={t('ops.completed')}
              value={n(data.totals.completed)}
              hint={`${t('ops.cancelRate')}: ${
                data.totals.trips
                  ? number(Math.round((data.totals.cancelled / data.totals.trips) * 100), locale)
                  : number(0, locale)
              }%`}
            />
            <StatCard label={t('ops.gmv')} value={money(data.totals.gmv, locale)} />
            <StatCard label={t('admin.commission')} value={money(data.totals.commission, locale)} />
            <StatCard label={t('ops.newCustomers')} value={n(data.totals.newCustomers)} />
            <StatCard label={t('ops.newPartners')} value={n(data.totals.newPartners)} />
            <StatCard
              label={t('ops.avgRating')}
              value={data.totals.avgRating ? `★ ${number(data.totals.avgRating, locale)}` : '—'}
            />
            <StatCard label={t('ops.cancelled')} value={n(data.totals.cancelled)} />
          </div>

          <Card className="p-4">
            <h2 className="mb-3 text-sm font-semibold">{t('ops.perDay')}</h2>
            <MiniBars
              data={data.days.map((d) => ({
                label: number(Number(d.date.slice(8, 10)), locale),
                value: d.trips,
                title: `${d.date}: ${n(d.trips)} · ${t('ops.completed')} ${n(d.completed)} · ${money(d.gmv, locale)}`,
              }))}
            />
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-4">
              <h2 className="mb-3 text-sm font-semibold">{t('ops.byVehicle')}</h2>
              <ShareBars
                rows={data.byVehicle.map((v) => ({
                  label: t(`vehicles.${v.vehicleType}`),
                  value: v.trips,
                  extra: money(v.gmv, locale),
                }))}
                format={n}
              />
            </Card>
            <Card className="p-4">
              <h2 className="mb-3 text-sm font-semibold">{t('ops.topRoutes')}</h2>
              <ShareBars
                rows={data.topRoutes.map((r) => ({
                  label: `${r.fromArea} ⇄ ${r.toArea}`,
                  value: r.trips,
                }))}
                format={n}
              />
            </Card>
            <Card className="p-4">
              <h2 className="mb-3 text-sm font-semibold">{t('ops.bySource')}</h2>
              <ShareBars
                rows={data.bySource.map((s) => ({
                  label: s.source,
                  value: s.trips,
                  extra: `${t('ops.completed')} ${n(s.completed)}`,
                }))}
                format={n}
              />
            </Card>
            <Card className="p-4">
              <h2 className="mb-3 text-sm font-semibold">{t('ops.byPayment')}</h2>
              <ShareBars
                rows={data.byPayment.map((p) => ({
                  label: t(`receipt.method.${p.method}`),
                  value: p.trips,
                  extra: money(p.gmv, locale),
                }))}
                format={n}
              />
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}

export default function AnalyticsPage() {
  const t = useTranslations('ops');
  return (
    <AdminShell title={t('analytics')}>
      <Analytics />
    </AdminShell>
  );
}
