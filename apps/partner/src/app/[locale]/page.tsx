'use client';

import { ACTIVE_TRIP_STATUSES, type TripDto } from '@rentbook/types';
import { Alert, Button, Card, EmptyState, LoadingBlock, StatCard } from '@rentbook/ui';
import { api, money, number, useAction, useApi, useErrorText } from '@rentbook/ui/client';
import { Banknote, Inbox, Power, Radio, Route, Wallet } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { useLiveLocation } from '@/components/live-location';
import { useProfile } from '@/components/partner-context';
import { PartnerShell } from '@/components/partner-shell';
import { RequestCard } from '@/components/request-card';
import { TripActions } from '@/components/trip-actions';
import { Link } from '@/i18n/navigation';

function position(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
    );
  });
}

function Dashboard() {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const profile = useProfile();
  const p = profile.data!;
  const toggle = useAction();
  const online = p.online;
  const blocked = !!p.wallet?.isBlocked;

  const trips = useApi<TripDto[]>('/partner/trips', { interval: 15_000 });
  const requests = useApi<TripDto[]>(online && !blocked ? '/partner/requests' : null, {
    interval: 8000,
  });
  const [justAccepted, setJustAccepted] = useState<TripDto | null>(null);
  const active = trips.data?.find((x) => ACTIVE_TRIP_STATUSES.includes(x.status)) ?? null;
  const current =
    justAccepted && (!active || active.id === justAccepted.id) ? justAccepted : active;
  const sharing = useLiveLocation(!!current && ACTIVE_TRIP_STATUSES.includes(current.status));

  const sendLocation = useCallback(async (isOnline: boolean) => {
    const pos = await position();
    await api('/partner/online', { body: { online: isOnline, ...(pos ?? {}) } });
  }, []);

  // While online, refresh location every 2 minutes so nearby matching stays right.
  useEffect(() => {
    if (!online) return;
    const id = window.setInterval(() => void sendLocation(true).catch(() => undefined), 120_000);
    return () => window.clearInterval(id);
  }, [online, sendLocation]);

  const goOnline = async (next: boolean) => {
    const ok = await toggle.run(async () => {
      await sendLocation(next);
      return true;
    });
    if (ok) await profile.reload();
  };

  return (
    <div className="flex flex-col gap-5">
      {blocked ? (
        <Alert
          variant="danger"
          title={p.fleetOwner ? t('fleet.ownerBlocked') : t('partner.blockedWarning')}
          action={
            p.fleetOwner ? undefined : (
              <Button asChild>
                <Link href="/wallet">{t('partner.payDues')}</Link>
              </Button>
            )
          }
        />
      ) : null}

      <Card
        className={`flex items-center justify-between gap-4 p-5 ${online ? 'bg-gradient-to-br from-primary to-emerald-700 text-primary-foreground' : ''}`}
      >
        <div>
          <div className="flex items-center gap-2 text-lg font-bold">
            <span
              className={`size-2.5 rounded-full ${online ? 'animate-pulse bg-white' : 'bg-muted-foreground'}`}
            />
            {online ? t('partner.online') : t('partner.offline')}
          </div>
          {!online ? (
            <p className="mt-1 text-sm text-muted-foreground">{t('partner.offlineHint')}</p>
          ) : null}
        </div>
        <Button
          size="lg"
          variant={online ? 'secondary' : 'default'}
          disabled={toggle.busy || (blocked && !online)}
          onClick={() => void goOnline(!online)}
          className="h-14 min-w-36"
        >
          <Power />
          {online ? t('partner.goOffline') : t('partner.goOnline')}
        </Button>
      </Card>
      {toggle.error ? <Alert variant="danger">{errorText(toggle.error)}</Alert> : null}

      <div className="grid grid-cols-3 gap-3">
        <StatCard
          label={t('partner.todayTrips')}
          value={number(p.today.trips, locale)}
          icon={<Route className="size-4" />}
        />
        <StatCard
          label={t('partner.todayEarnings')}
          value={money(p.today.earnings, locale)}
          icon={<Banknote className="size-4" />}
        />
        {p.fleetOwner ? null : (
          <Link href="/wallet">
            <StatCard
              label={t('partner.walletBalance')}
              value={money(p.wallet?.balance ?? 0, locale)}
              icon={<Wallet className="size-4" />}
              className={(p.wallet?.balance ?? 0) < 0 ? 'text-red-700' : ''}
            />
          </Link>
        )}
      </div>

      {current ? (
        <section>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-semibold">{t('partner.activeTrip')}</h2>
            {sharing ? (
              <span className="flex items-center gap-1.5 text-xs font-medium text-primary">
                <Radio className="size-3.5 animate-pulse" />
                {t('partner.liveSharing')}
              </span>
            ) : null}
          </div>
          <TripActions
            trip={current}
            onChange={(trip) => {
              setJustAccepted(trip);
              void trips.reload();
              void profile.reload();
            }}
          />
        </section>
      ) : null}

      {online && !blocked ? (
        <section>
          <h2 className="mb-2 font-semibold">{t('partner.openRequests')}</h2>
          {requests.loading ? (
            <LoadingBlock />
          ) : requests.error ? (
            <Alert variant="danger">{errorText(requests.error)}</Alert>
          ) : requests.data?.length ? (
            <div className="flex flex-col gap-3">
              {requests.data.map((trip) => (
                <RequestCard
                  key={trip.id}
                  trip={trip}
                  onAccepted={(accepted) => {
                    setJustAccepted(accepted);
                    void trips.reload();
                    void requests.reload();
                  }}
                  onChanged={() => void requests.reload()}
                />
              ))}
            </div>
          ) : (
            <EmptyState icon={<Inbox className="size-5" />} title={t('partner.noRequests')} />
          )}
        </section>
      ) : null}
    </div>
  );
}

export default function PartnerHome() {
  return (
    <PartnerShell>
      <Dashboard />
    </PartnerShell>
  );
}
