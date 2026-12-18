'use client';

import { Alert, Button, Card, Field, Input, Segmented } from '@rentbook/ui';
import { api, FileUpload, useAction, useErrorText } from '@rentbook/ui/client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { PartnerGate, useProfile } from '@/components/partner-context';
import {
  emptyVehicle,
  VehicleForm,
  vehicleBody,
  vehicleComplete,
  type VehicleInput,
} from '@/components/vehicle-form';
import { useRouter } from '@/i18n/navigation';

function ApplyForm() {
  const t = useTranslations();
  const errorText = useErrorText();
  const router = useRouter();
  const profile = useProfile();
  const p = profile.data!;
  const existing = p.vehicles[0];
  const [name, setName] = useState(p.me.name);
  const [role, setRole] = useState<'OWNER' | 'DRIVER'>(
    p.me.roles.includes('OWNER') || !p.me.roles.includes('DRIVER') ? 'OWNER' : 'DRIVER',
  );
  const [drivesSelf, setDrivesSelf] = useState(
    p.me.roles.includes('DRIVER') || !p.me.roles.includes('OWNER'),
  );
  const [nidNumber, setNidNumber] = useState(p.nidNumber ?? '');
  const [nidPhotoUrl, setNidPhoto] = useState<string | null>(p.nidPhotoUrl);
  const [licenseNumber, setLicenseNumber] = useState(p.licenseNumber ?? '');
  const [licensePhotoUrl, setLicensePhoto] = useState<string | null>(p.licensePhotoUrl);
  const [vehicle, setVehicle] = useState<VehicleInput>(
    existing
      ? {
          type: existing.type,
          registrationNumber: existing.registrationNumber,
          brand: existing.brand ?? '',
          model: existing.model ?? '',
          color: existing.color ?? '',
          seats: existing.seats ? String(existing.seats) : '',
          capacityKg: existing.capacityKg ? String(existing.capacityKg) : '',
          photoUrls: existing.photoUrls,
          paperUrls: existing.paperUrls,
        }
      : emptyVehicle,
  );
  const [missing, setMissing] = useState(false);
  const action = useAction();
  const needsLicence = role === 'DRIVER' || drivesSelf;

  const submit = async () => {
    const ok =
      name.trim().length >= 2 &&
      /^\d{10,17}$/.test(nidNumber) &&
      nidPhotoUrl &&
      (!needsLicence || (licenseNumber.trim() && licensePhotoUrl)) &&
      vehicleComplete(vehicle);
    if (!ok) {
      setMissing(true);
      return;
    }
    const res = await action.run(() =>
      api('/partner/apply', {
        body: {
          name: name.trim(),
          role,
          drivesSelf: role === 'DRIVER' ? true : drivesSelf,
          nidNumber,
          nidPhotoUrl,
          licenseNumber: needsLicence ? licenseNumber.trim() : undefined,
          licensePhotoUrl: needsLicence ? licensePhotoUrl : undefined,
          vehicle: vehicleBody(vehicle),
        },
      }),
    );
    if (res) {
      await profile.reload();
      router.replace('/');
    }
  };

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('partner.apply.title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('partner.apply.subtitle')}</p>
      </div>

      <Card className="flex flex-col gap-4 p-5">
        <h2 className="font-semibold">{t('partner.apply.you')}</h2>
        <Field label={t('partner.apply.name')}>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={2}
            maxLength={60}
            autoComplete="name"
          />
        </Field>
        <div>
          <div className="mb-1.5 text-sm font-medium">{t('partner.apply.role')}</div>
          <Segmented
            value={role}
            onChange={setRole}
            options={[
              { value: 'OWNER', label: t('partner.apply.OWNER') },
              { value: 'DRIVER', label: t('partner.apply.DRIVER') },
            ]}
          />
          {role === 'OWNER' ? (
            <label className="mt-3 flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={drivesSelf}
                onChange={(e) => setDrivesSelf(e.target.checked)}
                className="size-5 accent-[var(--color-primary)]"
              />
              {t('partner.apply.drivesSelf')}
            </label>
          ) : null}
        </div>
        <Field label={t('partner.apply.nidNumber')}>
          <Input
            value={nidNumber}
            onChange={(e) => setNidNumber(e.target.value.replace(/\D/g, ''))}
            inputMode="numeric"
            required
            minLength={10}
            maxLength={17}
          />
        </Field>
        <FileUpload
          label={t('partner.apply.nidPhoto')}
          value={nidPhotoUrl}
          onChange={setNidPhoto}
          required
        />
        {needsLicence ? (
          <>
            <Field label={t('partner.apply.licenseNumber')}>
              <Input
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value.toUpperCase())}
                required
                maxLength={30}
              />
            </Field>
            <FileUpload
              label={t('partner.apply.licensePhoto')}
              value={licensePhotoUrl}
              onChange={setLicensePhoto}
              required
            />
          </>
        ) : null}
      </Card>

      <Card className="flex flex-col gap-4 p-5">
        <h2 className="font-semibold">{t('partner.apply.vehicle')}</h2>
        <VehicleForm value={vehicle} onChange={setVehicle} />
      </Card>

      {missing ? <Alert variant="warning">{t('partner.apply.required')}</Alert> : null}
      {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
      <Button type="submit" size="lg" className="h-14 text-base" disabled={action.busy}>
        {action.busy ? t('partner.apply.submitting') : t('partner.apply.submit')}
      </Button>
    </form>
  );
}

export default function ApplyPage() {
  return (
    <PartnerGate>
      <div className="min-h-dvh bg-muted/40">
        <div className="flex justify-end p-4">
          <LocaleSwitcher />
        </div>
        <div className="mx-auto max-w-xl px-4 pb-16">
          <ApplyForm />
        </div>
      </div>
    </PartnerGate>
  );
}
