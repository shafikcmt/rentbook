import {
  api,
  Banner,
  Button,
  Card,
  colors,
  Empty,
  Loading,
  Muted,
  RequestsMap,
  Screen,
  Segmented,
  storage,
  useAction,
  useApi,
  useErrorText,
  useI18n,
  type RequestPin,
} from '@rentbook/mobile';
import { ACTIVE_TRIP_STATUSES, awayKm, type TripDto } from '@rentbook/types';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, RefreshControl, Text, View } from 'react-native';
import { currentPosition, useLiveLocation, useMyPosition } from '@/location';
import { useProfile } from '@/profile';
import { RequestCard } from '@/request-card';
import { TripActions } from '@/trip-actions';

function Stat({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <Card style={{ flex: 1, padding: 12, gap: 4 }}>
      <Muted style={{ fontSize: 12 }}>{label}</Muted>
      <Text
        style={{ fontSize: 17, fontWeight: '800', color: danger ? colors.danger : colors.text }}
      >
        {value}
      </Text>
    </Card>
  );
}

export default function HomeScreen() {
  const { m, f, money, num } = useI18n();
  const router = useRouter();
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
  const [justChanged, setJustChanged] = useState<TripDto | null>(null);
  const active = trips.data?.find((x) => ACTIVE_TRIP_STATUSES.includes(x.status)) ?? null;
  const current = justChanged && (!active || active.id === justChanged.id) ? justChanged : active;
  const onTrip = !!current && ACTIVE_TRIP_STATUSES.includes(current.status);
  const location = useLiveLocation(online, onTrip, {
    title: m.driver.bgNotifTitle,
    body: m.driver.bgNotifBody,
  });
  const sharing = location.mode !== 'off';

  // Bookings map: where I am now, and how far each pickup is from here.
  const here = useMyPosition(online && !blocked);
  const list = useMemo(
    () =>
      (requests.data ?? []).map((trip) =>
        here
          ? { ...trip, awayKm: awayKm(here, { lat: trip.pickupLat, lng: trip.pickupLng }) }
          : trip,
      ),
    [requests.data, here],
  );
  const [view, setView] = useState<'map' | 'list'>('map');
  useEffect(() => {
    void storage.get('rb.requestsView').then((v) => {
      if (v === 'list') setView('list');
    });
  }, []);
  const [selected, setSelected] = useState<string | null>(null);
  const pins: RequestPin[] = useMemo(
    () =>
      list.map((trip) => ({
        id: trip.id,
        lat: trip.pickupLat,
        lng: trip.pickupLng,
        bidding: trip.pricingMode === 'BIDDING',
        label: trip.pricingMode === 'FIXED' ? money(trip.estimatedFare) : m.partner.mapBid,
        title: trip.pickupAddress,
        subtitle: [
          trip.awayKm != null ? f(m.nearby.away, { km: num(trip.awayKm) }) : null,
          `→ ${trip.dropAddress}`,
        ]
          .filter(Boolean)
          .join(' · '),
      })),
    [list, m, f, money, num],
  );
  // The booking picked on the map comes first in the list, right under the map.
  const ordered = selected
    ? [...list.filter((x) => x.id === selected), ...list.filter((x) => x.id !== selected)]
    : list;

  const goOnline = async (next: boolean) => {
    const ok = await toggle.run(async () => {
      const pos = next ? await currentPosition() : null;
      await api('/partner/online', { body: { online: next, ...(pos ?? {}) } });
      return true;
    });
    if (ok) await profile.reload();
  };

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={trips.refreshing || requests.refreshing}
          onRefresh={() => {
            void trips.reload();
            void requests.reload();
            void profile.reload();
          }}
        />
      }
    >
      {blocked ? (
        <Banner
          tone="danger"
          title={p.fleetOwner ? m.fleet.ownerBlocked : m.partner.blockedWarning}
          action={
            p.fleetOwner ? undefined : (
              <Button title={m.partner.payDues} onPress={() => router.push('/wallet')} />
            )
          }
        />
      ) : null}

      <View
        style={{
          borderRadius: 20,
          padding: 18,
          gap: 12,
          backgroundColor: online ? colors.primary : colors.card,
          borderWidth: online ? 0 : 1,
          borderColor: colors.border,
        }}
      >
        <Text style={{ fontSize: 20, fontWeight: '800', color: online ? '#fff' : colors.text }}>
          {online ? `● ${m.partner.online}` : `○ ${m.partner.offline}`}
        </Text>
        <Text style={{ color: online ? '#ffffffdd' : colors.muted }}>
          {online ? m.driver.keepOpen : m.partner.offlineHint}
        </Text>
        {online && location.mode === 'background' ? (
          <Text style={{ color: '#ffffffdd', fontSize: 12 }}>📡 {m.driver.bgOn}</Text>
        ) : null}
        <Button
          size="lg"
          variant={online ? 'outline' : 'primary'}
          title={online ? m.partner.goOffline : m.partner.goOnline}
          busy={toggle.busy}
          disabled={blocked && !online}
          onPress={() => void goOnline(!online)}
        />
      </View>
      {toggle.error ? <Banner tone="danger">{errorText(toggle.error)}</Banner> : null}
      {online && location.mode === 'foreground' ? (
        <Banner
          tone="warning"
          title={m.driver.bgAsk}
          action={
            <Button
              size="sm"
              title={m.driver.bgAllow}
              onPress={() => {
                void Linking.openSettings();
              }}
            />
          }
        />
      ) : null}

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Stat label={m.partner.todayTrips} value={num(p.today.trips)} />
        <Stat label={m.partner.todayEarnings} value={money(p.today.earnings)} />
        {p.fleetOwner ? null : (
          <Stat
            label={m.partner.walletBalance}
            value={money(p.wallet?.balance ?? 0)}
            danger={(p.wallet?.balance ?? 0) < 0}
          />
        )}
      </View>

      {current ? (
        <View style={{ gap: 8 }}>
          <View
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <Text style={{ fontSize: 17, fontWeight: '700' }}>{m.partner.activeTrip}</Text>
            {sharing && onTrip ? (
              <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '600' }}>
                📡 {m.partner.liveSharing}
              </Text>
            ) : null}
          </View>
          <TripActions
            trip={current}
            onChange={(t) => {
              setJustChanged(t);
              void trips.reload();
              void profile.reload();
            }}
          />
        </View>
      ) : null}

      {online && !blocked ? (
        <View style={{ gap: 8 }}>
          <Text style={{ fontSize: 17, fontWeight: '700' }}>{m.partner.openRequests}</Text>
          <Segmented
            value={view}
            onChange={(v) => {
              setView(v);
              void storage.set('rb.requestsView', v);
            }}
            options={[
              { value: 'map', label: `🗺️ ${m.partner.mapShow}` },
              { value: 'list', label: `☰ ${m.partner.mapHide}` },
            ]}
          />
          {view === 'map' ? (
            <View style={{ gap: 6 }}>
              <RequestsMap
                me={here}
                pins={pins}
                selectedId={selected}
                onSelect={setSelected}
                labels={{ me: m.partner.mapYou, details: m.partner.mapDetails }}
              />
              <Muted style={{ fontSize: 12 }}>
                {here ? m.partner.mapHint : m.partner.mapNoGps}
              </Muted>
            </View>
          ) : null}
          {requests.loading ? <Loading /> : null}
          {requests.error ? <Banner tone="danger">{errorText(requests.error)}</Banner> : null}
          {requests.data && !requests.data.length ? (
            <Empty icon="📭" title={m.partner.noRequests} />
          ) : null}
          {ordered.map((trip) => (
            <RequestCard
              key={trip.id}
              trip={trip}
              highlighted={trip.id === selected}
              onAccepted={(t) => {
                setJustChanged(t);
                void trips.reload();
                void requests.reload();
              }}
              onChanged={() => void requests.reload()}
            />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
