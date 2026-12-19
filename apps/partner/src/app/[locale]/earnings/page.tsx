'use client';

import type { EarningsReportDto } from '@rentbook/types';
import { Alert, Button, Card, EmptyState, LoadingBlock, Segmented, StatCard } from '@rentbook/ui';
import { dateTime, MiniBars, money, number, useApi, useErrorText } from '@rentbook/ui/client';
import { BarChart3, Download } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { PartnerShell } from '@/components/partner-shell';

type Period = EarningsReportDto['period'];

/** Earnings report: today, last 7 or 30 days, with a CSV download for the owner's books. */
function Earnings() {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const [period, setPeriod] = useState<Period>('week');
  const { data, error, loading } = useApi<EarningsReportDto>(`/partner/reports?period=${period}`);

  const download = () => {
    if (!data) return;
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const taka = (p: number) => (p / 100).toFixed(2);
    const lines = [
      t('reports.csvHeader'),
      ...data.rows.map((r) =>
        [
          r.code,
          r.completedAt.slice(0, 16).replace('T', ' '),
          esc(r.route),
          taka(r.fare),
          taka(r.commission),
          taka(r.net),
          t(`receipt.method.${r.paymentMethod}`),
        ].join(','),
      ),
    ];
    // BOM so Excel opens Bangla text correctly.
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rentbook-earnings-${data.from.slice(0, 10)}-${data.to.slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'today', label: t('reports.today') },
          { value: 'week', label: t('reports.week') },
          { value: 'month', label: t('reports.month') },
        ]}
      />
      {loading ? <LoadingBlock /> : null}
      {error ? <Alert variant="danger">{errorText(error)}</Alert> : null}
      {data ? (
        <>
          <Card className="bg-gradient-to-br from-primary to-emerald-700 p-6 text-primary-foreground">
            <div className="text-sm opacity-80">{t('reports.net')}</div>
            <div className="mt-1 text-4xl font-bold tracking-tight tabular-nums">
              {money(data.net, locale)}
            </div>
            <div className="mt-2 text-sm opacity-90">
              {number(data.trips, locale)} {t('reports.trips')} · {t('reports.cash')}{' '}
              {number(data.cashTrips, locale)} · {t('reports.online')}{' '}
              {number(data.onlineTrips, locale)}
            </div>
          </Card>
          <div className="grid grid-cols-2 gap-3">
            <StatCard label={t('reports.gross')} value={money(data.gross, locale)} />
            <StatCard label={t('reports.commission')} value={money(data.commission, locale)} />
          </div>
          {data.days.length > 1 ? (
            <Card className="p-4">
              <h2 className="mb-3 text-sm font-semibold">{t('reports.perDay')}</h2>
              <MiniBars
                data={data.days.map((d) => ({
                  label: number(Number(d.date.slice(8, 10)), locale),
                  value: d.net,
                  title: `${d.date}: ${money(d.net, locale)} · ${number(d.trips, locale)} ${t('reports.trips')}`,
                }))}
                format={(v) => money(v, locale)}
              />
            </Card>
          ) : null}
          {data.rows.length ? (
            <Card>
              <div className="flex items-center justify-between border-b border-border p-4">
                <h2 className="font-semibold">{t('reports.trips')}</h2>
                <Button size="sm" variant="outline" onClick={download}>
                  <Download />
                  {t('reports.download')}
                </Button>
              </div>
              <ul className="divide-y divide-border">
                {data.rows.map((r) => (
                  <li key={r.code} className="flex items-center gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{r.route}</div>
                      <div className="text-xs text-muted-foreground">
                        {r.code} · {dateTime(r.completedAt, locale)} ·{' '}
                        {t(`receipt.method.${r.paymentMethod}`)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold tabular-nums">{money(r.net, locale)}</div>
                      <div className="text-[11px] text-muted-foreground tabular-nums">
                        −{money(r.commission, locale)}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ) : (
            <EmptyState icon={<BarChart3 className="size-5" />} title={t('reports.none')} />
          )}
        </>
      ) : null}
    </div>
  );
}

export default function EarningsPage() {
  const t = useTranslations('reports');
  return (
    <PartnerShell title={t('title')}>
      <div className="mx-auto max-w-xl">
        <Earnings />
      </div>
    </PartnerShell>
  );
}
