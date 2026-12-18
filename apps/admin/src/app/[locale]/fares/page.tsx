'use client';

import { DISTRICTS, VehicleType, type FareDto, type PricingMode } from '@rentbook/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  Input,
  LoadingBlock,
  Segmented,
  Select,
  Sheet,
} from '@rentbook/ui';
import { api, money, useAction, useApi, useErrorText } from '@rentbook/ui/client';
import { Pencil, Plus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { MoneyInput } from '@/components/money-input';

type Draft = Omit<FareDto, 'id'> & { id?: string };

const NEW_ROUTE: Draft = {
  vehicleType: 'CAR',
  pricingMode: 'BIDDING',
  fromArea: 'Dhaka',
  toArea: 'Chattogram',
  baseFare: 0,
  perKm: 3000,
  minFare: 500000,
  maxFare: 1200000,
  waitingPerHour: 20000,
  freeWaitMinutes: 30,
  commissionPct: 12,
  isActive: true,
};

function FareSheet({
  draft,
  onClose,
  onSaved,
}: {
  draft: Draft;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const [f, setF] = useState<Draft>(draft);
  const action = useAction();
  const set = (patch: Partial<Draft>) => setF({ ...f, ...patch });
  const isNew = !f.id;
  const districtName = (name: string) => {
    const d = DISTRICTS.find((x) => x.name === name);
    return d ? (locale === 'en' ? d.name : d.nameBn) : name;
  };

  const save = async () => {
    const body = {
      pricingMode: f.pricingMode,
      baseFare: f.baseFare,
      perKm: f.perKm,
      minFare: f.minFare,
      maxFare: f.maxFare,
      waitingPerHour: f.waitingPerHour,
      freeWaitMinutes: f.freeWaitMinutes,
      commissionPct: f.commissionPct,
      isActive: f.isActive,
    };
    const res = await action.run(() =>
      isNew
        ? api('/fares', {
            body: { ...body, vehicleType: f.vehicleType, fromArea: f.fromArea, toArea: f.toArea },
          })
        : api(`/fares/${f.id}`, { method: 'PATCH', body }),
    );
    if (res) onSaved();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={
        isNew
          ? t('admin.addRouteFare')
          : `${t(`vehicles.${f.vehicleType}`)} · ${f.fromArea ? `${districtName(f.fromArea)} ⇄ ${districtName(f.toArea ?? '')}` : t('admin.allAreas')}`
      }
    >
      <div className="flex flex-col gap-4">
        {isNew ? (
          <>
            <p className="text-sm text-muted-foreground">{t('admin.routeHint')}</p>
            <Field label={t('admin.vehicle')}>
              <Select
                value={f.vehicleType}
                onChange={(e) => set({ vehicleType: e.target.value as VehicleType })}
              >
                {Object.values(VehicleType).map((v) => (
                  <option key={v} value={v}>
                    {t(`vehicles.${v}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('admin.fromArea')}>
                <Select
                  value={f.fromArea ?? ''}
                  onChange={(e) => set({ fromArea: e.target.value })}
                >
                  {DISTRICTS.map((d) => (
                    <option key={d.slug} value={d.name}>
                      {locale === 'en' ? d.name : d.nameBn}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('admin.toArea')}>
                <Select value={f.toArea ?? ''} onChange={(e) => set({ toArea: e.target.value })}>
                  {DISTRICTS.map((d) => (
                    <option key={d.slug} value={d.name}>
                      {locale === 'en' ? d.name : d.nameBn}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </>
        ) : null}
        {f.fromArea ? (
          <Field label={t('admin.pricingMode')}>
            <Segmented<PricingMode>
              value={f.pricingMode}
              onChange={(pricingMode) => set({ pricingMode })}
              options={[
                { value: 'FIXED', label: t('admin.FIXED') },
                { value: 'BIDDING', label: t('admin.BIDDING') },
              ]}
            />
          </Field>
        ) : null}
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('admin.baseFare')}>
            <MoneyInput value={f.baseFare} onChange={(baseFare) => set({ baseFare })} />
          </Field>
          <Field label={t('admin.perKm')}>
            <MoneyInput value={f.perKm} onChange={(perKm) => set({ perKm })} />
          </Field>
          <Field label={t('admin.minFare')}>
            <MoneyInput value={f.minFare} onChange={(minFare) => set({ minFare })} />
          </Field>
          <Field label={t('admin.maxFare')}>
            <MoneyInput value={f.maxFare} onChange={(maxFare) => set({ maxFare })} />
          </Field>
          <Field label={t('admin.waiting')}>
            <MoneyInput
              value={f.waitingPerHour}
              onChange={(waitingPerHour) => set({ waitingPerHour })}
            />
          </Field>
          <Field label={t('admin.freeWait')}>
            <Input
              type="number"
              min={0}
              max={720}
              value={f.freeWaitMinutes}
              onChange={(e) => set({ freeWaitMinutes: Number(e.target.value) })}
            />
          </Field>
          <Field label={t('admin.commissionPct')}>
            <Input
              type="number"
              min={0}
              max={50}
              step="0.5"
              value={f.commissionPct}
              onChange={(e) => set({ commissionPct: Number(e.target.value) })}
            />
          </Field>
          <Field label={t('admin.status')}>
            <Segmented
              value={f.isActive ? 'on' : 'off'}
              onChange={(v) => set({ isActive: v === 'on' })}
              options={[
                { value: 'on', label: t('admin.active') },
                { value: 'off', label: t('admin.inactive') },
              ]}
            />
          </Field>
        </div>
        <p className="text-xs text-muted-foreground">{t('admin.fareHint')}</p>
        {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
        <Button
          size="lg"
          disabled={action.busy || f.minFare > f.maxFare}
          onClick={() => void save()}
        >
          {t('common.save')}
        </Button>
      </div>
    </Sheet>
  );
}

function Fares() {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const { data, error, loading, reload } = useApi<FareDto[]>('/fares/all');
  const [editing, setEditing] = useState<Draft | null>(null);
  if (loading) return <LoadingBlock />;
  if (error || !data) return <Alert variant="danger">{errorText(error)}</Alert>;
  const areaName = (name: string | null) => {
    const d = DISTRICTS.find((x) => x.name === name);
    return d ? (locale === 'en' ? d.name : d.nameBn) : (name ?? '');
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>{t('admin.fareTitle')}</CardTitle>
          <CardDescription>{t('admin.fareHint')}</CardDescription>
        </div>
        <Button size="sm" onClick={() => setEditing(NEW_ROUTE)}>
          <Plus />
          {t('admin.addRouteFare')}
        </Button>
      </CardHeader>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">{t('admin.vehicle')}</th>
              <th className="px-4 py-3 font-medium">{t('admin.route')}</th>
              <th className="px-4 py-3 font-medium">{t('admin.baseFare')}</th>
              <th className="px-4 py-3 font-medium">{t('admin.perKm')}</th>
              <th className="px-4 py-3 font-medium">{t('admin.minFare')}</th>
              <th className="px-4 py-3 font-medium">{t('admin.maxFare')}</th>
              <th className="px-4 py-3 font-medium">{t('admin.waiting')}</th>
              <th className="px-4 py-3 font-medium">{t('admin.commission')}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {data.map((f) => (
              <tr key={f.id} className={`border-t border-border ${f.isActive ? '' : 'opacity-50'}`}>
                <td className="px-4 py-3 font-medium">{t(`vehicles.${f.vehicleType}`)}</td>
                <td className="px-4 py-3">
                  {f.fromArea
                    ? `${areaName(f.fromArea)} ⇄ ${areaName(f.toArea)}`
                    : t('admin.allAreas')}{' '}
                  {f.fromArea ? (
                    <Badge variant={f.pricingMode === 'BIDDING' ? 'warning' : 'default'}>
                      {t(`admin.${f.pricingMode}`)}
                    </Badge>
                  ) : null}
                </td>
                <td className="px-4 py-3 tabular-nums">{money(f.baseFare, locale)}</td>
                <td className="px-4 py-3 tabular-nums">{money(f.perKm, locale)}</td>
                <td className="px-4 py-3 tabular-nums">{money(f.minFare, locale)}</td>
                <td className="px-4 py-3 tabular-nums">{money(f.maxFare, locale)}</td>
                <td className="px-4 py-3 tabular-nums">{money(f.waitingPerHour, locale)}</td>
                <td className="px-4 py-3 tabular-nums">{f.commissionPct}%</td>
                <td className="px-4 py-3 text-right">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setEditing(f)}
                    aria-label={t('common.edit')}
                  >
                    <Pencil />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing ? (
        <FareSheet
          draft={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void reload();
          }}
        />
      ) : null}
    </Card>
  );
}

export default function FaresPage() {
  const t = useTranslations('admin');
  return (
    <AdminShell title={t('fares')}>
      <Fares />
    </AdminShell>
  );
}
