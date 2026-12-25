'use client';

import {
  ACTIVE_TRIP_STATUSES,
  awayKm,
  locationProblem,
  type RequestFeedInfoDto,
  type TripDto,
} from '@rentbook/types';
import { Alert, Button, Card, LoadingBlock, Segmented, StatCard } from '@rentbook/ui';
import {
  api,
  money,
  number,
  RequestsMap,
  useAction,
  useApi,
  useErrorText,
  type RequestPin,
} from '@rentbook/ui/client';
import { Banknote, List, Map as MapIcon, Power, Radio, Route, Wallet } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useMemo, useState } from 'react';
import { AreaPicker } from '@/components/area-picker';
import { useLiveLocation } from '@/components/live-location';
import { useProfile } from '@/components/partner-context';
import { PartnerShell } from '@/components/partner-shell';
import { RequestCard } from '@/components/request-card';
import { TripActions } from '@/components/trip-actions';
import { WhyEmpty } from '@/components/why-empty';
import { Link } from '@/i18n/navigation';

function position(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const here = { lat: p.coords.latitude, lng: p.coords.longitude };
        resolve(locationProblem(here, p.coords.accuracy) ? null : here);
      },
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
  const onTrip = !!current && ACTIVE_TRIP_STATUSES.includes(current.status);
  const gps = useLiveLocation(online || onTrip, onTrip);
  const sharing = gps.sharing;
  const info = useApi<RequestFeedInfoDto>(
    gps.needsArea && !blocked ? '/partner/requests/info' : null,
  );
  const place = info.data?.location;
  // `at` is empty when the driver typed the area instead of the device sending it.
  const typedArea = useMemo(
    () => (gps.needsArea && place && !place.at ? { lat: place.lat, lng: place.lng } : null),
    [gps.needsArea, place],
  );

  // Distance from where I am right now (falls back to the server's last known position).
  const list = useMemo(
    () =>
      (requests.data ?? []).map((trip) =>
        gps.position
          ? { ...trip, awayKm: awayKm(gps.position, { lat: trip.pickupLat, lng: trip.pickupLng }) }
          : trip,
      ),
    [requests.data, gps.position],
  );
  // Dashboard renders after login on the client, so localStorage is available here.
  const [view, setView] = useState<'map' | 'list'>(() =>
    typeof window !== 'undefined' && localStorage.getItem('rb.requestsView') === 'list'
      ? 'list'
      : 'map',
  );
  const changeView = (v: 'map' | 'list') => {
    setView(v);
    localStorage.setItem('rb.requestsView', v);
  };
  const [selected, setSelected] = useState<string | null>(null);
  // Far bidding trips would zoom the map out to the whole country, so they stay in the list.
  const near = useMemo(() => list.filter((trip) => !trip.far), [list]);
  const far = useMemo(() => list.filter((trip) => trip.far), [list]);
  const pins: RequestPin[] = useMemo(
    () =>
      near.map((trip) => ({
        id: trip.id,
        lat: trip.pickupLat,
        lng: trip.pickupLng,
        bidding: trip.pricingMode === 'BIDDING',
        label:
          trip.pricingMode === 'FIXED' ? money(trip.estimatedFare, locale) : t('partner.mapBid'),
        title: trip.pickupAddress,
        subtitle: [
          trip.awayKm != null ? t('nearby.away', { km: number(trip.awayKm, locale) }) : null,
          `→ ${trip.dropAddress}`,
        ]
          .filter(Boolean)
          .join(' · '),
      })),
    [near, locale, t],
  );
  const showCard = (id: string) => {
    setSelected(id);
    document
      .getElementById(`request-${id}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const card = (trip: TripDto) => (
    <RequestCard
      key={trip.id}
      trip={trip}
      highlighted={trip.id === selected}
      onFocus={() => setSelected(trip.id)}
      onAccepted={(accepted) => {
        setJustAccepted(accepted);
        void trips.reload();
        void requests.reload();
      }}
      onChanged={() => void requests.reload()}
    />
  );

  const sendLocation = useCallback(async (isOnline: boolean) => {
    const pos = await position();
    await api('/partner/online', { body: { online: isOnline, ...(pos ?? {}) } });
  }, []);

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

      <div className={`grid gap-3 ${p.fleetOwner ? 'grid-cols-2' : 'grid-cols-3'}`}>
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

      {gps.problem ? (
        <Alert variant="warning">
          {gps.problem === 'outside' ? t('partner.gpsOutside') : t('partner.gpsCoarse')}
        </Alert>
      ) : null}

      {gps.needsArea && !blocked ? (
        <AreaPicker
          area={typedArea}
          onSaved={() => {
            void info.reload();
            void requests.reload();
          }}
        />
      ) : null}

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
            me={gps.position}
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
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="font-semibold">{t('partner.openRequests')}</h2>
            <Segmented
              className="w-56"
              value={view}
              onChange={changeView}
              options={[
                {
                  value: 'map',
                  label: (
                    <span className="flex items-center justify-center gap-1.5">
                      <MapIcon className="size-4" />
                      {t('partner.mapShow')}
                    </span>
                  ),
                },
                {
                  value: 'list',
                  label: (
                    <span className="flex items-center justify-center gap-1.5">
                      <List className="size-4" />
                      {t('partner.mapHide')}
                    </span>
                  ),
                },
              ]}
            />
          </div>
          {view === 'map' ? (
            <Card className="mb-3 overflow-hidden p-0">
              <RequestsMap
                me={gps.position ?? typedArea}
                pins={pins}
                selectedId={selected}
                onSelect={setSelected}
                onDetails={showCard}
                labels={{ me: t('partner.mapYou'), details: t('partner.mapDetails') }}
                className="h-72 w-full sm:h-96"
              />
              {gps.problem || typedArea ? null : (
                <p className="px-4 py-2.5 text-xs text-muted-foreground">
                  {gps.denied || !gps.position ? t('partner.mapNoGps') : t('partner.mapHint')}
                </p>
              )}
            </Card>
          ) : null}
          {requests.loading ? (
            <LoadingBlock />
          ) : requests.error ? (
            <Alert variant="danger">{errorText(requests.error)}</Alert>
          ) : (
            <div className="flex flex-col gap-3">
              {near.length ? near.map(card) : <WhyEmpty />}
              {far.length ? (
                <>
                  <div className="mt-3">
                    <h2 className="font-semibold">{t('partner.farRequests')}</h2>
                    <p className="text-sm text-muted-foreground">{t('partner.farHint')}</p>
                  </div>
                  {far.map(card)}
                </>
              ) : null}
            </div>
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
