'use client';

import type { RouteInsightDto } from '@rentbook/types';
import { Alert, Badge, Button, Card, EmptyState, LoadingBlock } from '@rentbook/ui';
import { money, number, useAction, useApi, useErrorText, api } from '@rentbook/ui/client';
import { Info, MapPinned } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { AdminShell } from '@/components/admin-shell';
import { vehicleIcons } from '@/components/vehicle-icons';

/** Long routes on bidding → see what people actually pay → make the popular ones fixed. */
function Routes() {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const { data, error, loading, reload } = useApi<RouteInsightDto[]>('/admin/insights/routes');
  const action = useAction();
  const fix = async (r: RouteInsightDto) => {
    if (!r.suggested) return;
    const ok = await action.run(() =>
      api('/admin/insights/routes/fix', {
        body: {
          vehicleType: r.vehicleType,
          fromArea: r.fromArea,
          toArea: r.toArea,
          fare: r.suggested,
        },
      }),
    );
    if (ok) await reload();
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2 rounded-2xl bg-secondary/60 p-4 text-sm text-secondary-foreground">
        <Info className="mt-0.5 size-4 shrink-0" />
        {t('ops.routesHint')}
      </div>
      {loading ? <LoadingBlock /> : null}
      {error ? <Alert variant="danger">{errorText(error)}</Alert> : null}
      {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
      {data && !data.length ? (
        <EmptyState icon={<MapPinned className="size-5" />} title={t('ops.emptyRoutes')} />
      ) : null}
      {data?.map((r) => {
        const Icon = vehicleIcons[r.vehicleType];
        const fixed = r.current?.pricingMode === 'FIXED';
        return (
          <Card
            key={`${r.vehicleType}-${r.fromArea}-${r.toArea}`}
            className="flex flex-wrap items-center gap-3 p-4"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
              <Icon className="size-5" />
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <div className="font-semibold">
                {r.fromArea} ⇄ {r.toArea}
              </div>
              <div className="text-xs text-muted-foreground">
                {t(`vehicles.${r.vehicleType}`)} · {number(r.trips, locale)} {t('business.trips')}
                {r.avgKm ? ` · ~${number(r.avgKm, locale)} ${t('common.km')}` : ''}
              </div>
              <div className="mt-1 text-xs">
                {t('ops.median')}: <b>{money(r.median, locale)}</b> · {t('ops.range')}:{' '}
                {money(r.min, locale)} – {money(r.max, locale)}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              {fixed && r.current ? (
                <Badge variant="success">
                  {t('ops.isFixed', { amount: money(r.current.baseFare, locale) })}
                </Badge>
              ) : null}
              {r.suggested ? (
                r.current?.baseFare !== r.suggested || !fixed ? (
                  <Button size="sm" disabled={action.busy} onClick={() => void fix(r)}>
                    {t('ops.makeFixed', { amount: money(r.suggested, locale) })}
                  </Button>
                ) : null
              ) : (
                <Badge variant="muted">{t('ops.needMore')}</Badge>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

export default function RoutesPage() {
  const t = useTranslations('ops');
  return (
    <AdminShell title={t('routes')}>
      <div className="mx-auto max-w-3xl">
        <Routes />
      </div>
    </AdminShell>
  );
}
