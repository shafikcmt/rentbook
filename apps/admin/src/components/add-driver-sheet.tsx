'use client';

import { normalizeBdPhone, VehicleType, type AdminPartnerDto } from '@rentbook/types';
import { Alert, Button, cn, Field, Input, Segmented, Sheet } from '@rentbook/ui';
import { api, MultiUpload, useAction, useErrorText } from '@rentbook/ui/client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { vehicleIcons } from './vehicle-icons';

const empty = {
  name: '',
  phone: '',
  nidNumber: '',
  licenseNumber: '',
  drivesSelf: 'yes' as 'yes' | 'no',
  withVehicle: 'no' as 'yes' | 'no',
  type: 'CAR' as VehicleType,
  registrationNumber: '',
  brand: '',
  model: '',
  color: '',
  capacityKg: '',
  photoUrls: [] as string[],
  paperUrls: [] as string[],
};

/**
 * Field sign-up: the admin enters a driver and their vehicle, both approved at once.
 * The driver's first login sends one OTP to this number, then they set a password.
 */
export function AddDriverSheet({
  open,
  onClose,
  onAdded,
}: {
  open: boolean;
  onClose: () => void;
  onAdded: (p: AdminPartnerDto) => void;
}) {
  const t = useTranslations();
  const errorText = useErrorText();
  const action = useAction();
  const [f, setF] = useState(empty);
  const set = (patch: Partial<typeof empty>) => setF({ ...f, ...patch });
  const goods = f.type === 'PICKUP' || f.type === 'TRUCK';
  const withVehicle = f.withVehicle === 'yes';
  const ready =
    f.name.trim().length >= 2 &&
    !!normalizeBdPhone(f.phone) &&
    (!withVehicle || f.registrationNumber.trim().length >= 4);

  const submit = async () => {
    const res = await action.run(() =>
      api<AdminPartnerDto>('/admin/partners', {
        body: {
          name: f.name.trim(),
          phone: f.phone.trim(),
          nidNumber: f.nidNumber.trim() || undefined,
          licenseNumber: f.licenseNumber.trim() || undefined,
          drivesSelf: f.drivesSelf === 'yes',
          vehicle: withVehicle
            ? {
                type: f.type,
                registrationNumber: f.registrationNumber.trim(),
                brand: f.brand.trim() || undefined,
                model: f.model.trim() || undefined,
                color: f.color.trim() || undefined,
                capacityKg: goods && f.capacityKg ? Number(f.capacityKg) : undefined,
                photoUrls: f.photoUrls,
                paperUrls: f.paperUrls,
              }
            : undefined,
        },
      }),
    );
    if (res) {
      setF(empty);
      onAdded(res);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('admin.addDriver')}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">{t('admin.addDriverHelp')}</p>
        <Field label={t('partner.apply.name')}>
          <Input value={f.name} onChange={(e) => set({ name: e.target.value })} maxLength={60} />
        </Field>
        <Field label={t('fleet.phone')}>
          <Input
            type="tel"
            inputMode="tel"
            value={f.phone}
            onChange={(e) => set({ phone: e.target.value })}
            placeholder="01XXXXXXXXX"
            maxLength={14}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('partner.apply.nidNumber')} optional={t('common.optional')}>
            <Input
              inputMode="numeric"
              value={f.nidNumber}
              onChange={(e) => set({ nidNumber: e.target.value.replace(/\D/g, '') })}
              maxLength={17}
            />
          </Field>
          <Field label={t('partner.apply.licenseNumber')} optional={t('common.optional')}>
            <Input
              value={f.licenseNumber}
              onChange={(e) => set({ licenseNumber: e.target.value })}
              maxLength={30}
            />
          </Field>
        </div>
        <Segmented
          value={f.drivesSelf}
          onChange={(drivesSelf) => set({ drivesSelf })}
          options={[
            { value: 'yes', label: t('admin.drivesSelf') },
            { value: 'no', label: t('partner.apply.OWNER') },
          ]}
        />
        <Segmented
          value={f.withVehicle}
          onChange={(withVehicle) => set({ withVehicle })}
          options={[
            { value: 'no', label: t('admin.noVehicle') },
            { value: 'yes', label: t('admin.withVehicle') },
          ]}
        />
        {withVehicle ? (
          <>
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
                        f.type === type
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
            <Field label={t('partner.apply.registrationNumber')}>
              <Input
                value={f.registrationNumber}
                onChange={(e) => set({ registrationNumber: e.target.value.toUpperCase() })}
                placeholder={t('partner.apply.registrationPlaceholder')}
                maxLength={40}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('partner.apply.brand')} optional={t('common.optional')}>
                <Input
                  value={f.brand}
                  onChange={(e) => set({ brand: e.target.value })}
                  maxLength={40}
                />
              </Field>
              <Field label={t('partner.apply.model')} optional={t('common.optional')}>
                <Input
                  value={f.model}
                  onChange={(e) => set({ model: e.target.value })}
                  maxLength={40}
                />
              </Field>
              <Field label={t('partner.apply.color')} optional={t('common.optional')}>
                <Input
                  value={f.color}
                  onChange={(e) => set({ color: e.target.value })}
                  maxLength={30}
                />
              </Field>
              {goods ? (
                <Field label={t('partner.apply.capacityKg')} optional={t('common.optional')}>
                  <Input
                    type="number"
                    inputMode="numeric"
                    value={f.capacityKg}
                    onChange={(e) => set({ capacityKg: e.target.value })}
                    min={0}
                  />
                </Field>
              ) : null}
            </div>
            <MultiUpload
              label={`${t('partner.apply.vehiclePhotos')} (${t('common.optional')})`}
              values={f.photoUrls}
              onChange={(photoUrls) => set({ photoUrls })}
            />
            <MultiUpload
              label={`${t('partner.apply.vehiclePapers')} (${t('common.optional')})`}
              values={f.paperUrls}
              onChange={(paperUrls) => set({ paperUrls })}
            />
          </>
        ) : null}
        {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
        <Button size="lg" disabled={!ready || action.busy} onClick={() => void submit()}>
          {t('admin.addDriver')}
        </Button>
      </div>
    </Sheet>
  );
}
