'use client';

import type { FleetDto, FleetStatDto, VehicleDto } from '@rentbook/types';
import { Alert, Badge, Button, Card, cn, Field, Input, LoadingBlock, Sheet } from '@rentbook/ui';
import {
  api,
  dateTime,
  FileUpload,
  InviteShare,
  localPhone,
  money,
  number,
  TripStatusBadge,
  useAction,
  useApi,
  useErrorText,
} from '@rentbook/ui/client';
import { Check, Phone, UserPlus, Users } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useProfile } from './partner-context';
import { vehicleIcons } from './vehicle-icons';

function Stat({ label, s }: { label: string; s: FleetStatDto }) {
  const t = useTranslations('fleet');
  const locale = useLocale();
  return (
    <div className="min-w-0">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-semibold tabular-nums">{money(s.earnings, locale)}</div>
      <div className="text-xs text-muted-foreground">
        {t('trips', { count: number(s.trips, locale) })}
      </div>
    </div>
  );
}

/** Driver who drives an owner's vehicle: who the owner is and what that means for money. */
export function FleetDriverCard({ owner }: { owner: { name: string; phone: string } }) {
  const t = useTranslations('fleet');
  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-full bg-primary/10 text-primary">
          <Users className="size-5" />
        </span>
        <div className="min-w-0">
          <div className="font-semibold">{t('drivesFor', { name: owner.name })}</div>
          <div className="text-sm text-muted-foreground">{t('drivesForBody')}</div>
        </div>
      </div>
      <Button variant="outline" asChild>
        <a href={`tel:${localPhone(owner.phone)}`}>
          <Phone />
          {t('callOwner')} · {localPhone(owner.phone)}
        </a>
      </Button>
    </Card>
  );
}

/** Owner's fleet: totals, who drives which vehicle, drivers, recent trips. */
export function FleetManager({
  renderVehicle,
}: {
  renderVehicle: (v: VehicleDto, extra: React.ReactNode) => React.ReactNode;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const fleet = useApi<FleetDto>('/partner/fleet', { interval: 30_000 });
  const action = useAction();
  const [assigning, setAssigning] = useState<VehicleDto | null>(null);
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [sharing, setSharing] = useState<{ name: string; phone: string } | null>(null);
  const me = useProfile().data?.me;
  const [form, setForm] = useState({
    name: '',
    phone: '',
    licenseNumber: '',
    licensePhotoUrl: null as string | null,
  });

  if (fleet.loading && !fleet.data) return <LoadingBlock />;
  if (!fleet.data) return <Alert variant="danger">{errorText(fleet.error)}</Alert>;
  const f = fleet.data;

  const run = async (fn: () => Promise<FleetDto>) => {
    const res = await action.run(fn);
    if (res) fleet.setData(res);
    return res;
  };

  const assign = async (vehicleId: string, driverId: string | null) => {
    if (
      await run(() =>
        api<FleetDto>(`/partner/fleet/vehicles/${vehicleId}/driver`, { body: { driverId } }),
      )
    )
      setAssigning(null);
  };

  const invite = async () => {
    const res = await run(() =>
      api<FleetDto>('/partner/fleet/drivers', {
        body: {
          name: form.name.trim(),
          phone: form.phone.trim(),
          licenseNumber: form.licenseNumber.trim(),
          licensePhotoUrl: form.licensePhotoUrl ?? undefined,
        },
      }),
    );
    if (res) {
      setInviting(false);
      setSharing({ name: form.name.trim(), phone: form.phone.trim() });
      setForm({ name: '', phone: '', licenseNumber: '', licensePhotoUrl: null });
    }
  };

  const remove = async (id: string) => {
    if (await run(() => api<FleetDto>(`/partner/fleet/drivers/${id}`, { method: 'DELETE' })))
      setRemoving(null);
  };

  const choices = f.drivers;
  const current = assigning ? f.vehicles.find((v) => v.vehicle.id === assigning.id)?.driver : null;

  return (
    <div className="flex flex-col gap-5">
      <Card className="grid grid-cols-2 gap-4 p-5">
        <Stat label={t('fleet.today')} s={f.today} />
        <Stat label={t('fleet.month')} s={f.month} />
      </Card>
      <p className="text-sm text-muted-foreground">{t('fleet.intro')}</p>
      {action.error && !assigning && !inviting ? (
        <Alert variant="danger">{errorText(action.error)}</Alert>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">{t('fleet.vehicles')}</h2>
        {f.vehicles.map(({ vehicle, driver, today, month }) =>
          renderVehicle(
            vehicle,
            <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 text-sm">
                  <span className="text-muted-foreground">{t('fleet.drivers')}: </span>
                  <span className="font-medium">
                    {driver ? driver.name || localPhone(driver.phone) : t('fleet.noDriver')}
                  </span>
                </div>
                <Button variant="outline" onClick={() => setAssigning(vehicle)}>
                  {t('fleet.change')}
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Stat label={t('fleet.today')} s={today} />
                <Stat label={t('fleet.month')} s={month} />
              </div>
            </div>,
          ),
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">{t('fleet.drivers')}</h2>
          <Button onClick={() => setInviting(true)}>
            <UserPlus />
            {t('fleet.addDriver')}
          </Button>
        </div>
        {f.drivers.length === 0 ? (
          <Card className="p-5 text-sm text-muted-foreground">{t('fleet.noDrivers')}</Card>
        ) : null}
        {f.drivers.map((d) => (
          <Card key={d.id} className="flex flex-col gap-3 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">
                    {d.isMe ? t('fleet.me') : d.name || localPhone(d.phone)}
                  </span>
                  {d.status !== 'ACTIVE' ? (
                    <Badge variant="warning">{t('fleet.waiting')}</Badge>
                  ) : d.vehicle ? (
                    <Badge variant={d.isOnline ? 'success' : 'muted'}>
                      {d.isOnline ? t('fleet.online') : t('fleet.offline')}
                    </Badge>
                  ) : null}
                </div>
                <div className="mt-0.5 text-sm text-muted-foreground">
                  {d.vehicle ? d.vehicle.registrationNumber : t('fleet.noDriver')}
                  {d.isMe ? null : (
                    <>
                      {' · '}
                      <a href={`tel:${localPhone(d.phone)}`} className="font-medium text-primary">
                        {localPhone(d.phone)}
                      </a>
                    </>
                  )}
                </div>
              </div>
              {d.isMe ? null : removing === d.id ? (
                <div className="flex shrink-0 gap-2">
                  <Button variant="outline" onClick={() => setRemoving(null)}>
                    {t('common.cancel')}
                  </Button>
                  <Button
                    variant="destructive"
                    disabled={action.busy}
                    onClick={() => void remove(d.id)}
                  >
                    {t('fleet.remove')}
                  </Button>
                </div>
              ) : (
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Button
                    variant="outline"
                    onClick={() => setSharing({ name: d.name, phone: d.phone })}
                  >
                    {t('invite.sendLink')}
                  </Button>
                  <Button variant="ghost" onClick={() => setRemoving(d.id)}>
                    {t('fleet.remove')}
                  </Button>
                </div>
              )}
            </div>
            {removing === d.id ? (
              <div className="text-sm text-destructive">
                {t('fleet.removeConfirm', { name: d.name || localPhone(d.phone) })}
              </div>
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              <Stat label={t('fleet.today')} s={d.today} />
              <Stat label={t('fleet.month')} s={d.month} />
            </div>
          </Card>
        ))}
      </section>

      {f.recentTrips.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold">{t('fleet.recent')}</h2>
          {f.recentTrips.map((trip) => {
            const Icon = vehicleIcons[trip.vehicleType];
            return (
              <Card key={trip.id} className="flex items-center gap-3 p-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <TripStatusBadge status={trip.status} />
                    <span className="text-xs text-muted-foreground">
                      {dateTime(trip.completedAt ?? trip.acceptedAt ?? trip.createdAt, locale)}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-sm">
                    {trip.driver?.name ?? '—'} · {trip.vehicle?.registrationNumber}
                  </div>
                </div>
                <div className="text-right text-sm font-semibold tabular-nums">
                  {money((trip.finalFare ?? 0) + trip.waitingCharge, locale)}
                </div>
              </Card>
            );
          })}
        </section>
      ) : null}

      <Sheet
        open={!!assigning}
        onClose={() => setAssigning(null)}
        title={t('fleet.chooseDriver', { reg: assigning?.registrationNumber ?? '' })}
      >
        <div className="flex flex-col gap-2">
          {[
            ...choices.map((d) => ({
              id: d.id as string | null,
              label: d.isMe ? t('fleet.me') : d.name || localPhone(d.phone),
              hint: d.status !== 'ACTIVE' ? t('fleet.waiting') : d.vehicle?.registrationNumber,
            })),
            { id: null, label: t('fleet.nobody'), hint: undefined },
          ].map((c) => {
            const selected = (current?.id ?? null) === c.id;
            return (
              <button
                key={c.id ?? 'none'}
                type="button"
                disabled={action.busy}
                onClick={() => assigning && void assign(assigning.id, c.id)}
                className={cn(
                  'flex min-h-12 items-center justify-between gap-3 rounded-xl border px-4 py-2 text-left',
                  selected ? 'border-primary bg-primary/10' : 'border-border hover:bg-muted',
                )}
              >
                <span>
                  <span className="block font-medium">{c.label}</span>
                  {c.hint ? (
                    <span className="block text-xs text-muted-foreground">{c.hint}</span>
                  ) : null}
                </span>
                {selected ? <Check className="size-4 text-primary" /> : null}
              </button>
            );
          })}
          {choices.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('fleet.noDrivers')}</p>
          ) : null}
          {action.error && assigning ? (
            <Alert variant="danger">{errorText(action.error)}</Alert>
          ) : null}
        </div>
      </Sheet>

      <Sheet open={!!sharing} onClose={() => setSharing(null)} title={t('invite.title')}>
        {sharing ? (
          <InviteShare name={sharing.name} phone={sharing.phone} owner={me?.name || undefined} />
        ) : null}
      </Sheet>

      <Sheet open={inviting} onClose={() => setInviting(false)} title={t('fleet.addDriver')}>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">{t('fleet.addDriverHelp')}</p>
          <Field label={t('fleet.name')}>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              maxLength={60}
            />
          </Field>
          <Field label={t('fleet.phone')}>
            <Input
              type="tel"
              inputMode="tel"
              placeholder="01XXXXXXXXX"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              maxLength={14}
            />
          </Field>
          <Field label={t('fleet.licenseNumber')}>
            <Input
              value={form.licenseNumber}
              onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
              maxLength={30}
            />
          </Field>
          <FileUpload
            label={t('fleet.licensePhoto')}
            value={form.licensePhotoUrl}
            onChange={(licensePhotoUrl) => setForm({ ...form, licensePhotoUrl })}
          />
          {action.error && inviting ? (
            <Alert variant="danger">{errorText(action.error)}</Alert>
          ) : null}
          <Button
            size="lg"
            disabled={
              action.busy ||
              form.name.trim().length < 2 ||
              form.phone.trim().length < 11 ||
              form.licenseNumber.trim().length < 4
            }
            onClick={() => void invite()}
          >
            {t('fleet.addDriver')}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
