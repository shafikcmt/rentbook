'use client';

import { VehicleType } from '@rentbook/types';
import { cn, Field, Input } from '@rentbook/ui';
import { MultiUpload } from '@rentbook/ui/client';
import { useTranslations } from 'next-intl';
import { vehicleIcons } from './vehicle-icons';

export interface VehicleInput {
  type: VehicleType;
  registrationNumber: string;
  brand: string;
  model: string;
  color: string;
  seats: string;
  capacityKg: string;
  photoUrls: string[];
  paperUrls: string[];
}

export const emptyVehicle: VehicleInput = {
  type: 'CAR',
  registrationNumber: '',
  brand: '',
  model: '',
  color: '',
  seats: '',
  capacityKg: '',
  photoUrls: [],
  paperUrls: [],
};

export function vehicleBody(v: VehicleInput) {
  return {
    type: v.type,
    registrationNumber: v.registrationNumber.trim(),
    brand: v.brand.trim() || undefined,
    model: v.model.trim() || undefined,
    color: v.color.trim() || undefined,
    seats: v.seats ? Number(v.seats) : undefined,
    capacityKg: v.capacityKg ? Number(v.capacityKg) : undefined,
    photoUrls: v.photoUrls,
    paperUrls: v.paperUrls,
  };
}

export const vehicleComplete = (v: VehicleInput) =>
  v.registrationNumber.trim().length >= 4 && v.photoUrls.length > 0 && v.paperUrls.length > 0;

export interface VehicleErrors {
  registrationNumber?: string;
  photoUrls?: string;
  paperUrls?: string;
}

/** Per-field messages for the parts of a vehicle that are required. */
export function vehicleErrors(v: VehicleInput, msg: (key: keyof VehicleErrors) => string) {
  const errors: VehicleErrors = {};
  if (v.registrationNumber.trim().length < 4) errors.registrationNumber = msg('registrationNumber');
  if (v.photoUrls.length === 0) errors.photoUrls = msg('photoUrls');
  if (v.paperUrls.length === 0) errors.paperUrls = msg('paperUrls');
  return errors;
}

export function VehicleForm({
  value,
  onChange,
  errors = {},
}: {
  value: VehicleInput;
  onChange: (v: VehicleInput) => void;
  errors?: VehicleErrors;
}) {
  const t = useTranslations();
  const set = (patch: Partial<VehicleInput>) => onChange({ ...value, ...patch });
  const goods = value.type === 'PICKUP' || value.type === 'TRUCK';

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="mb-1.5 text-sm font-medium">{t('partner.apply.vehicleType')}</div>
        <div className="grid grid-cols-5 gap-1.5">
          {Object.values(VehicleType).map((type) => {
            const Icon = vehicleIcons[type];
            return (
              <button
                key={type}
                type="button"
                onClick={() => set({ type })}
                className={cn(
                  'flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border text-[11px] font-medium',
                  value.type === type
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground',
                )}
              >
                <Icon className="size-5" />
                {t(`vehicles.${type}`)}
              </button>
            );
          })}
        </div>
      </div>
      <Field label={t('partner.apply.registrationNumber')} error={errors.registrationNumber}>
        <Input
          value={value.registrationNumber}
          onChange={(e) => set({ registrationNumber: e.target.value.toUpperCase() })}
          placeholder={t('partner.apply.registrationPlaceholder')}
          required
          minLength={4}
          maxLength={40}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('partner.apply.brand')} optional={t('common.optional')}>
          <Input
            value={value.brand}
            onChange={(e) => set({ brand: e.target.value })}
            maxLength={40}
          />
        </Field>
        <Field label={t('partner.apply.model')} optional={t('common.optional')}>
          <Input
            value={value.model}
            onChange={(e) => set({ model: e.target.value })}
            maxLength={40}
          />
        </Field>
        <Field label={t('partner.apply.color')} optional={t('common.optional')}>
          <Input
            value={value.color}
            onChange={(e) => set({ color: e.target.value })}
            maxLength={30}
          />
        </Field>
        {goods ? (
          <Field label={t('partner.apply.capacityKg')} optional={t('common.optional')}>
            <Input
              type="number"
              inputMode="numeric"
              value={value.capacityKg}
              onChange={(e) => set({ capacityKg: e.target.value })}
              min={0}
            />
          </Field>
        ) : (
          <Field label={t('partner.apply.seats')} optional={t('common.optional')}>
            <Input
              type="number"
              inputMode="numeric"
              value={value.seats}
              onChange={(e) => set({ seats: e.target.value })}
              min={1}
              max={60}
            />
          </Field>
        )}
      </div>
      <MultiUpload
        label={t('partner.apply.vehiclePhotos')}
        values={value.photoUrls}
        onChange={(photoUrls) => set({ photoUrls })}
        required
        hint={t('partner.apply.vehiclePhotosHint')}
        error={errors.photoUrls}
      />
      <MultiUpload
        label={t('partner.apply.vehiclePapers')}
        values={value.paperUrls}
        onChange={(paperUrls) => set({ paperUrls })}
        required
        hint={t('partner.apply.vehiclePapersHint')}
        error={errors.paperUrls}
      />
    </div>
  );
}
