'use client';

import {
  normalizeBdPhone,
  VehicleType,
  type AdminPartnerDto,
  type VehicleDto,
} from '@rentbook/types';
import { Alert, Button, Field, Input, Select, Sheet } from '@rentbook/ui';
import { api, localPhone, useAction, useErrorText } from '@rentbook/ui/client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

/** Admin fixes a partner's name, number and paper numbers. */
export function EditPartnerSheet({
  partner,
  onClose,
  onSaved,
}: {
  partner: AdminPartnerDto;
  onClose: () => void;
  onSaved: (p: AdminPartnerDto) => void;
}) {
  const t = useTranslations();
  const errorText = useErrorText();
  const action = useAction();
  const [f, setF] = useState({
    name: partner.name,
    phone: localPhone(partner.phone),
    nidNumber: partner.nidNumber ?? '',
    licenseNumber: partner.licenseNumber ?? '',
  });
  const ready = f.name.trim().length >= 2 && !!normalizeBdPhone(f.phone);
  const save = async () => {
    const res = await action.run(() =>
      api<AdminPartnerDto>(`/admin/partners/${partner.id}`, {
        method: 'PATCH',
        body: {
          name: f.name.trim(),
          phone: f.phone.trim(),
          nidNumber: f.nidNumber.trim(),
          licenseNumber: f.licenseNumber.trim(),
        },
      }),
    );
    if (res) onSaved(res);
  };
  return (
    <Sheet open onClose={onClose} title={t('admin.editPartner')}>
      <div className="flex flex-col gap-4">
        <Field label={t('partner.apply.name')}>
          <Input
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
            maxLength={60}
          />
        </Field>
        <Field label={t('fleet.phone')}>
          <Input
            type="tel"
            inputMode="tel"
            value={f.phone}
            onChange={(e) => setF({ ...f, phone: e.target.value })}
            maxLength={14}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('partner.apply.nidNumber')} optional={t('common.optional')}>
            <Input
              inputMode="numeric"
              value={f.nidNumber}
              onChange={(e) => setF({ ...f, nidNumber: e.target.value.replace(/\D/g, '') })}
              maxLength={17}
            />
          </Field>
          <Field label={t('partner.apply.licenseNumber')} optional={t('common.optional')}>
            <Input
              value={f.licenseNumber}
              onChange={(e) => setF({ ...f, licenseNumber: e.target.value })}
              maxLength={30}
            />
          </Field>
        </div>
        {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
        <Button size="lg" disabled={!ready || action.busy} onClick={() => void save()}>
          {t('common.save')}
        </Button>
      </div>
    </Sheet>
  );
}

/** Admin fixes a vehicle's type, registration number and details. */
export function EditVehicleSheet({
  vehicle,
  onClose,
  onSaved,
}: {
  vehicle: VehicleDto;
  onClose: () => void;
  onSaved: (p: AdminPartnerDto) => void;
}) {
  const t = useTranslations();
  const errorText = useErrorText();
  const action = useAction();
  const [f, setF] = useState({
    type: vehicle.type,
    registrationNumber: vehicle.registrationNumber,
    brand: vehicle.brand ?? '',
    model: vehicle.model ?? '',
    color: vehicle.color ?? '',
    seats: vehicle.seats ? String(vehicle.seats) : '',
    capacityKg: vehicle.capacityKg ? String(vehicle.capacityKg) : '',
  });
  const goods = f.type === 'PICKUP' || f.type === 'TRUCK';
  const save = async () => {
    const res = await action.run(() =>
      api<AdminPartnerDto>(`/admin/vehicles/${vehicle.id}`, {
        method: 'PATCH',
        body: {
          type: f.type,
          registrationNumber: f.registrationNumber.trim(),
          brand: f.brand,
          model: f.model,
          color: f.color,
          ...(goods
            ? { capacityKg: f.capacityKg ? Number(f.capacityKg) : null }
            : { seats: f.seats ? Number(f.seats) : null }),
        },
      }),
    );
    if (res) onSaved(res);
  };
  return (
    <Sheet open onClose={onClose} title={t('admin.editVehicle')}>
      <div className="flex flex-col gap-4">
        <Field label={t('partner.apply.vehicleType')}>
          <Select
            value={f.type}
            onChange={(e) => setF({ ...f, type: e.target.value as VehicleType })}
          >
            {Object.values(VehicleType).map((type) => (
              <option key={type} value={type}>
                {t(`vehicles.${type}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('partner.apply.registrationNumber')}>
          <Input
            value={f.registrationNumber}
            onChange={(e) => setF({ ...f, registrationNumber: e.target.value.toUpperCase() })}
            maxLength={40}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('partner.apply.brand')} optional={t('common.optional')}>
            <Input
              value={f.brand}
              onChange={(e) => setF({ ...f, brand: e.target.value })}
              maxLength={40}
            />
          </Field>
          <Field label={t('partner.apply.model')} optional={t('common.optional')}>
            <Input
              value={f.model}
              onChange={(e) => setF({ ...f, model: e.target.value })}
              maxLength={40}
            />
          </Field>
          <Field label={t('partner.apply.color')} optional={t('common.optional')}>
            <Input
              value={f.color}
              onChange={(e) => setF({ ...f, color: e.target.value })}
              maxLength={30}
            />
          </Field>
          {goods ? (
            <Field label={t('partner.apply.capacityKg')} optional={t('common.optional')}>
              <Input
                type="number"
                inputMode="numeric"
                value={f.capacityKg}
                onChange={(e) => setF({ ...f, capacityKg: e.target.value })}
                min={0}
              />
            </Field>
          ) : (
            <Field label={t('partner.apply.seats')} optional={t('common.optional')}>
              <Input
                type="number"
                inputMode="numeric"
                value={f.seats}
                onChange={(e) => setF({ ...f, seats: e.target.value })}
                min={1}
                max={60}
              />
            </Field>
          )}
        </div>
        {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
        <Button
          size="lg"
          disabled={f.registrationNumber.trim().length < 4 || action.busy}
          onClick={() => void save()}
        >
          {t('common.save')}
        </Button>
      </div>
    </Sheet>
  );
}
