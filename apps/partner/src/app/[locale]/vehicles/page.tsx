'use client';

import { Alert, Badge, Button, Card, Sheet } from '@rentbook/ui';
import { api, fileUrl, useAction, useErrorText } from '@rentbook/ui/client';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import type { VehicleDto } from '@rentbook/types';
import { FleetDriverCard, FleetManager } from '@/components/fleet';
import { useProfile } from '@/components/partner-context';
import { PartnerShell } from '@/components/partner-shell';
import {
  emptyVehicle,
  VehicleForm,
  vehicleBody,
  vehicleComplete,
  type VehicleInput,
} from '@/components/vehicle-form';
import { vehicleIcons } from '@/components/vehicle-icons';

const STATUS_VARIANT = {
  PENDING_APPROVAL: 'warning',
  ACTIVE: 'success',
  INACTIVE: 'muted',
  REJECTED: 'danger',
} as const;

function Vehicles() {
  const t = useTranslations();
  const errorText = useErrorText();
  const profile = useProfile();
  const [open, setOpen] = useState(false);
  const [vehicle, setVehicle] = useState<VehicleInput>(emptyVehicle);
  const action = useAction();
  const p = profile.data!;
  const vehicles = p.vehicles;
  const isFleetDriver = !!p.fleetOwner;
  const isOwner = p.me.roles.includes('OWNER');
  const renderVehicle = (v: VehicleDto, extra: ReactNode) => {
    const Icon = vehicleIcons[v.type];
    return (
      <Card key={v.id} className="p-4">
        <div className="flex items-center gap-3">
          {v.photoUrls[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={fileUrl(v.photoUrls[0])} alt="" className="size-16 rounded-xl object-cover" />
          ) : (
            <span className="grid size-16 place-items-center rounded-xl bg-secondary text-primary">
              <Icon className="size-6" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="font-semibold">{v.registrationNumber}</div>
            <div className="text-sm text-muted-foreground">
              {t(`vehicles.${v.type}`)} · {[v.brand, v.model, v.color].filter(Boolean).join(' ')}
            </div>
            {v.rejectReason ? (
              <div className="mt-1 text-xs text-destructive">{v.rejectReason}</div>
            ) : null}
          </div>
          <Badge variant={STATUS_VARIANT[v.status]}>{t(`partner.vehicleStatus.${v.status}`)}</Badge>
        </div>
        {extra}
      </Card>
    );
  };

  const add = async () => {
    const res = await action.run(() => api('/partner/vehicles', { body: vehicleBody(vehicle) }));
    if (res) {
      setOpen(false);
      setVehicle(emptyVehicle);
      await profile.reload();
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className={isFleetDriver ? 'hidden' : 'flex justify-end'}>
        <Button onClick={() => setOpen(true)}>
          <Plus />
          {t('partner.addVehicle')}
        </Button>
      </div>
      {isFleetDriver ? (
        <>
          <FleetDriverCard owner={p.fleetOwner!} />
          {vehicles.length ? null : (
            <Card className="p-5 text-sm text-muted-foreground">{t('fleet.noVehicleYet')}</Card>
          )}
          {vehicles.map((v) => renderVehicle(v, null))}
        </>
      ) : isOwner ? (
        <FleetManager key={vehicles.length} renderVehicle={renderVehicle} />
      ) : (
        vehicles.map((v) => renderVehicle(v, null))
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title={t('partner.addVehicle')}>
        <VehicleForm value={vehicle} onChange={setVehicle} />
        {action.error ? (
          <Alert variant="danger" className="mt-3">
            {errorText(action.error)}
          </Alert>
        ) : null}
        <Button
          size="lg"
          className="mt-4 w-full"
          disabled={!vehicleComplete(vehicle) || action.busy}
          onClick={() => void add()}
        >
          {t('partner.apply.submit')}
        </Button>
      </Sheet>
    </div>
  );
}

export default function VehiclesPage() {
  const t = useTranslations('partner');
  return (
    <PartnerShell title={t('vehicles')}>
      <div className="mx-auto max-w-xl">
        <Vehicles />
      </div>
    </PartnerShell>
  );
}
