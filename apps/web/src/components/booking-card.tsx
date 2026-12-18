'use client';

import { VehicleType } from '@rentbook/types';
import { Button, cn } from '@rentbook/ui';
import { ArrowRight, MapPin, Navigation, Phone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { vehicleIcons } from './vehicle-icons';

/**
 * Quick booking card on the landing page.
 * Phase 1: submit sends the request to the API (POST /api/v1/trips) and shows the fare.
 */
export function BookingCard() {
  const t = useTranslations();
  const [vehicle, setVehicle] = useState<VehicleType>(VehicleType.CAR);
  const [roundTrip, setRoundTrip] = useState(false);

  return (
    <form
      id="book"
      onSubmit={(e) => e.preventDefault()}
      className="w-full rounded-3xl border border-border bg-card p-5 shadow-xl shadow-primary/5 sm:p-6"
    >
      <div className="grid grid-cols-5 gap-2">
        {Object.values(VehicleType).map((type) => {
          const Icon = vehicleIcons[type];
          const active = vehicle === type;
          return (
            <button
              key={type}
              type="button"
              onClick={() => setVehicle(type)}
              aria-pressed={active}
              className={cn(
                'flex flex-col items-center gap-1 rounded-2xl border px-1 py-3 text-xs font-medium transition',
                active
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border text-muted-foreground hover:bg-muted',
              )}
            >
              <Icon className="size-5" />
              {t(`vehicles.${type}`)}
            </button>
          );
        })}
      </div>

      <div className="mt-4 space-y-3">
        <Field icon={<MapPin className="size-4 text-primary" />} label={t('web.pickup')}>
          <input required placeholder={t('web.pickupPlaceholder')} className="field-input" />
        </Field>
        <Field icon={<Navigation className="size-4 text-accent" />} label={t('web.drop')}>
          <input required placeholder={t('web.dropPlaceholder')} className="field-input" />
        </Field>
        <Field icon={<Phone className="size-4 text-muted-foreground" />} label={t('web.phone')}>
          <input
            required
            type="tel"
            inputMode="tel"
            placeholder="01XXXXXXXXX"
            pattern="01[3-9][0-9]{8}"
            className="field-input"
          />
        </Field>
      </div>

      <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={roundTrip}
          onChange={(e) => setRoundTrip(e.target.checked)}
          className="size-4 accent-[var(--color-primary)]"
        />
        {t('web.roundTrip')}
      </label>

      <Button type="submit" size="lg" className="mt-5 w-full">
        {t('web.getFare')}
        <ArrowRight />
      </Button>
    </form>
  );
}

function Field({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex items-center gap-3 rounded-2xl bg-muted px-4 py-2.5 focus-within:ring-2 focus-within:ring-ring">
      {icon}
      <span className="flex flex-1 flex-col">
        <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
        {children}
      </span>
    </label>
  );
}
