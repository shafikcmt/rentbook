'use client';

import type { NearbyDto, NearbyVehicleDto } from '@rentbook/types';
import { cn } from '@rentbook/ui';
import { number } from '@rentbook/ui/client';
import { Check, Star, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { vehicleIcons } from '../vehicle-icons';

/** "Toyota Axio · White", or the vehicle type when the owner left those empty. */
export function vehicleTitle(v: NearbyVehicleDto, typeName: string) {
  const name = [v.brand, v.model].filter(Boolean).join(' ');
  return [name || typeName, v.color].filter(Boolean).join(' · ');
}

/**
 * Free vehicles around the pickup, nearest first. Tapping one picks it: its driver gets
 * the request (with the pickup and drop address) before anyone else.
 */
export function NearbyVehicles({
  nearby,
  selectedId,
  onSelect,
}: {
  nearby: NearbyDto;
  selectedId: string | null;
  onSelect: (vehicle: NearbyVehicleDto | null) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const list = nearby.vehicles ?? [];

  return (
    <div className="min-w-0 rounded-2xl bg-secondary/60 p-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-secondary-foreground">
        <span className="relative flex size-2.5 shrink-0">
          {nearby.count ? (
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
          ) : null}
          <span
            className={cn(
              'relative inline-flex size-2.5 rounded-full',
              nearby.count ? 'bg-primary' : 'bg-muted-foreground',
            )}
          />
        </span>
        {nearby.count
          ? t('nearby.found', {
              count: number(nearby.count, locale),
              minutes: number(nearby.etaMinutes ?? 0, locale),
            })
          : t('nearby.none')}
      </div>

      {list.length ? (
        <>
          <p className="mt-1 text-xs text-muted-foreground">{t('nearby.tapToCall')}</p>
          <div className="-mx-1 mt-2 flex snap-x gap-2 overflow-x-auto px-1 pb-1">
            {list.map((v) => {
              const Icon = vehicleIcons[v.type];
              const picked = v.id === selectedId;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelect(picked ? null : v)}
                  aria-pressed={picked}
                  className={cn(
                    'flex w-40 shrink-0 snap-start flex-col gap-1.5 rounded-2xl border bg-card p-3 text-left transition',
                    picked
                      ? 'border-primary ring-2 ring-primary/30'
                      : 'border-border hover:border-primary/40',
                  )}
                >
                  <span className="flex items-center justify-between">
                    <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="size-5" />
                    </span>
                    <span className="text-xs font-semibold text-primary">
                      {t('nearby.minutes', { minutes: number(v.etaMinutes, locale) })}
                    </span>
                  </span>
                  <span className="truncate text-sm font-semibold">
                    {vehicleTitle(v, t(`vehicles.${v.type}`))}
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    {v.driverName ? <span className="truncate">{v.driverName}</span> : null}
                    {v.rating ? (
                      <span className="inline-flex shrink-0 items-center gap-0.5 text-amber-600">
                        <Star className="size-3 fill-current" />
                        {number(v.rating, locale)}
                      </span>
                    ) : (
                      <span className="shrink-0">{t('nearby.newDriver')}</span>
                    )}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t('nearby.away', { km: number(v.distanceKm, locale) })}
                  </span>
                  <span
                    className={cn(
                      'mt-0.5 inline-flex min-h-9 items-center justify-center gap-1 rounded-xl text-sm font-semibold',
                      picked ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary',
                    )}
                  >
                    {picked ? <Check className="size-4" /> : null}
                    {picked ? t('nearby.picked') : t('nearby.call')}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      ) : null}
    </div>
  );
}

/** Shown on the fare step when the customer picked a vehicle. */
export function PickedVehicleNote({
  vehicle,
  onRemove,
}: {
  vehicle: NearbyVehicleDto;
  onRemove: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const Icon = vehicleIcons[vehicle.type];
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">{t('nearby.pickedTitle')}</div>
        <div className="truncate text-sm">
          {vehicleTitle(vehicle, t(`vehicles.${vehicle.type}`))}
          {vehicle.driverName ? ` · ${vehicle.driverName}` : ''} ·{' '}
          {t('nearby.minutes', { minutes: number(vehicle.etaMinutes, locale) })}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{t('nearby.pickedBody')}</p>
      </div>
      <button
        type="button"
        onClick={onRemove}
        className="-m-1 grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-card"
        aria-label={t('nearby.unpick')}
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
