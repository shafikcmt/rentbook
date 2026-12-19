'use client';

import type { ChatDto, Paged, TripDto, VehicleDto } from '@rentbook/types';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingBlock,
  Segmented,
  Sheet,
  Textarea,
} from '@rentbook/ui';
import {
  api,
  ChatLog,
  dateTime,
  localPhone,
  money,
  TripStatusBadge,
  useAction,
  useApi,
  useErrorText,
} from '@rentbook/ui/client';
import { MessageCircle, Route, Search } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useDeferredValue, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { vehicleIcons } from '@/components/vehicle-icons';

type Filter = 'ALL' | 'OPEN' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
type AvailableVehicle = VehicleDto & { person: { name: string; phone: string } };

function ChatSheet({ tripId, onClose }: { tripId: string; onClose: () => void }) {
  const t = useTranslations('ops');
  const { data, loading } = useApi<ChatDto>(`/admin/trips/${tripId}/chat`);
  return (
    <Sheet open onClose={onClose} title={t('viewChat')}>
      {loading ? <LoadingBlock /> : data ? <ChatLog chat={data} /> : null}
    </Sheet>
  );
}

function AssignSheet({
  trip,
  onClose,
  onDone,
}: {
  trip: TripDto;
  onClose: () => void;
  onDone: (t: TripDto) => void;
}) {
  const t = useTranslations();
  const errorText = useErrorText();
  const { data, loading } = useApi<AvailableVehicle[]>(
    `/admin/vehicles/available?type=${trip.vehicleType}`,
  );
  const action = useAction();
  return (
    <Sheet open onClose={onClose} title={t('admin.assignTitle')}>
      {loading ? (
        <LoadingBlock />
      ) : data?.length ? (
        <ul className="flex flex-col gap-2">
          {data.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                disabled={action.busy}
                onClick={async () => {
                  const res = await action.run(() =>
                    api<TripDto>(`/admin/trips/${trip.id}/assign`, { body: { vehicleId: v.id } }),
                  );
                  if (res) onDone(res);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border p-3 text-left hover:bg-muted"
              >
                <span>
                  <span className="block font-medium">{v.person.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {v.registrationNumber} · {localPhone(v.person.phone)}
                  </span>
                </span>
                <span
                  className={`text-xs font-medium ${v.isOnline ? 'text-emerald-700' : 'text-muted-foreground'}`}
                >
                  {v.isOnline ? t('admin.online') : t('admin.offline')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t('admin.noVehicles')}</p>
      )}
      {action.error ? (
        <Alert variant="danger" className="mt-3">
          {errorText(action.error)}
        </Alert>
      ) : null}
    </Sheet>
  );
}

function TripRow({ trip, onChange }: { trip: TripDto; onChange: (t: TripDto) => void }) {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const action = useAction();
  const [assignOpen, setAssignOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [reason, setReason] = useState('');
  const Icon = vehicleIcons[trip.vehicleType];
  const open = !['COMPLETED', 'CANCELLED', 'IN_PROGRESS', 'WAITING'].includes(trip.status);

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{trip.code}</span>
            <TripStatusBadge status={trip.status} />
            <span className="text-xs text-muted-foreground">
              {dateTime(trip.createdAt, locale)}
            </span>
            {trip.scheduledAt ? (
              <span className="text-xs font-medium text-primary">
                → {dateTime(trip.scheduledAt, locale)}
              </span>
            ) : null}
          </div>
          <div className="mt-1">
            {trip.pickupAddress} → {trip.dropAddress}
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {trip.customer ? (
              <a href={`tel:${localPhone(trip.customer.phone)}`} className="text-primary">
                {t('admin.customer')}: {trip.customer.name || '—'} ·{' '}
                {localPhone(trip.customer.phone)}
              </a>
            ) : null}
            {trip.driver ? (
              <a href={`tel:${localPhone(trip.driver.phone)}`} className="text-primary">
                {t('admin.driver')}: {trip.driver.name} · {localPhone(trip.driver.phone)}
              </a>
            ) : null}
          </div>
        </div>
        <div className="text-right">
          <div className="font-semibold tabular-nums">
            {trip.finalFare || trip.pricingMode === 'FIXED'
              ? money((trip.finalFare ?? trip.estimatedFare ?? 0) + trip.waitingCharge, locale)
              : `${money(trip.minBid, locale)}–${money(trip.maxBid, locale)}`}
          </div>
          {trip.commission ? (
            <div className="text-xs text-muted-foreground">
              {t('admin.commission')} {money(trip.commission, locale)}
            </div>
          ) : null}
        </div>
      </div>
      {trip.driver || open ? (
        <div className="mt-3 flex justify-end gap-2 border-t border-border pt-3">
          {trip.driver ? (
            <Button size="sm" variant="ghost" onClick={() => setChatOpen(true)}>
              <MessageCircle />
              {t('ops.viewChat')}
            </Button>
          ) : null}
          {open ? (
            <>
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive"
                onClick={() => setCancelOpen(true)}
              >
                {t('admin.cancelTrip')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setAssignOpen(true)}>
                {t('admin.assign')}
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
      {chatOpen ? <ChatSheet tripId={trip.id} onClose={() => setChatOpen(false)} /> : null}
      {assignOpen ? (
        <AssignSheet
          trip={trip}
          onClose={() => setAssignOpen(false)}
          onDone={(next) => {
            setAssignOpen(false);
            onChange(next);
          }}
        />
      ) : null}
      <Sheet open={cancelOpen} onClose={() => setCancelOpen(false)} title={t('admin.cancelTrip')}>
        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t('trip.cancelReason')}
          maxLength={200}
        />
        {action.error ? (
          <Alert variant="danger" className="mt-3">
            {errorText(action.error)}
          </Alert>
        ) : null}
        <Button
          variant="destructive"
          size="lg"
          className="mt-4 w-full"
          disabled={action.busy}
          onClick={async () => {
            const res = await action.run(() =>
              api<TripDto>(`/admin/trips/${trip.id}/cancel`, {
                body: { reason: reason || undefined },
              }),
            );
            if (res) {
              setCancelOpen(false);
              onChange(res);
            }
          }}
        >
          {t('admin.cancelTrip')}
        </Button>
      </Sheet>
    </Card>
  );
}

function Trips() {
  const t = useTranslations();
  const errorText = useErrorText();
  const params = useSearchParams();
  const [filter, setFilter] = useState<Filter>((params.get('status') as Filter) ?? 'ALL');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const query = useDeferredValue(q);
  const search = new URLSearchParams({ page: String(page) });
  if (filter !== 'ALL') search.set('status', filter);
  if (query.trim()) search.set('q', query.trim());
  const { data, error, loading, setData } = useApi<Paged<TripDto>>(`/admin/trips?${search}`, {
    interval: 20_000,
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={t('admin.searchPlaceholder')}
            className="pl-10"
          />
        </div>
        <Segmented
          value={filter}
          onChange={(f) => {
            setFilter(f);
            setPage(1);
          }}
          className="overflow-x-auto lg:w-[34rem]"
          options={[
            { value: 'ALL', label: t('common.all') },
            { value: 'OPEN', label: t('admin.filterOpen') },
            { value: 'ACTIVE', label: t('admin.filterActive') },
            { value: 'COMPLETED', label: t('trip.status.COMPLETED') },
            { value: 'CANCELLED', label: t('trip.status.CANCELLED') },
          ]}
        />
      </div>
      {loading ? (
        <LoadingBlock />
      ) : error || !data ? (
        <Alert variant="danger">{errorText(error)}</Alert>
      ) : data.items.length ? (
        <>
          <div className="text-sm text-muted-foreground">
            {t('admin.total', { count: data.total })}
          </div>
          {data.items.map((trip) => (
            <TripRow
              key={trip.id}
              trip={trip}
              onChange={(next) =>
                setData({ ...data, items: data.items.map((x) => (x.id === next.id ? next : x)) })
              }
            />
          ))}
          <div className="flex items-center justify-center gap-3">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              {t('common.back')}
            </Button>
            <span className="text-sm">{t('admin.page', { page })}</span>
            <Button
              variant="outline"
              size="sm"
              disabled={page * 30 >= data.total}
              onClick={() => setPage(page + 1)}
            >
              {t('common.next')}
            </Button>
          </div>
        </>
      ) : (
        <EmptyState icon={<Route className="size-5" />} title={t('common.empty')} />
      )}
    </div>
  );
}

export default function TripsPage() {
  const t = useTranslations('admin');
  return (
    <AdminShell title={t('trips')}>
      <Suspense>
        <Trips />
      </Suspense>
    </AdminShell>
  );
}
