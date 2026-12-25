import { api } from '@rentbook/mobile';
import { locationProblem, type LocationProblem } from '@rentbook/types';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

/** Background task that keeps sending the driver's position while the app is closed. */
export const LOCATION_TASK = 'rentbook-driver-location';

/** The phone's position, or null when it can't be trusted (VPN / fake GPS, network guess). */
function trusted(pos: Location.LocationObject): { lat: number; lng: number } | null {
  const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
  return locationProblem(here, pos.coords.accuracy) ? null : here;
}

const canRunInBackground = Platform.OS !== 'web';

if (canRunInBackground) {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
    LOCATION_TASK,
    async ({ data, error }) => {
      if (error || !data?.locations?.length) return;
      const here = trusted(data.locations[data.locations.length - 1]!);
      if (here) await api('/partner/location', { body: here }).catch(() => undefined);
    },
  );
}

export async function currentPosition(): Promise<{ lat: number; lng: number } | null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return trusted(pos);
  } catch {
    return null;
  }
}

/** Stop the background updates (going offline, or online status changed elsewhere). */
export async function stopBackgroundLocation() {
  if (!canRunInBackground) return;
  const running = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false);
  if (running) await Location.stopLocationUpdatesAsync(LOCATION_TASK).catch(() => undefined);
}

export type LocationMode = 'off' | 'foreground' | 'background';

/**
 * While online, keep the server updated with this phone's position:
 * every ~10 s / 30 m during a trip (customer's live map), every ~2 min otherwise (nearby matching).
 *
 * With "allow all the time" permission it runs as an Android foreground service, so it keeps
 * going when the app is closed. Without it, it falls back to updates while the app is open.
 */
export function useLiveLocation(
  online: boolean,
  onTrip: boolean,
  notification: { title: string; body: string },
) {
  const [mode, setMode] = useState<LocationMode>('off');
  const [retry, setRetry] = useState(0);
  const { title, body } = notification;

  useEffect(() => {
    if (!online) {
      void stopBackgroundLocation();
      return;
    }
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    const options = {
      accuracy: onTrip ? Location.Accuracy.High : Location.Accuracy.Balanced,
      timeInterval: onTrip ? 10_000 : 120_000,
      distanceInterval: onTrip ? 30 : 300,
    };
    void (async () => {
      const fg = await Location.requestForegroundPermissionsAsync().catch(() => null);
      if (cancelled || fg?.status !== 'granted') return;

      if (canRunInBackground) {
        const bg = await Location.requestBackgroundPermissionsAsync().catch(() => null);
        if (cancelled) return;
        if (bg?.status === 'granted') {
          const started = await Location.startLocationUpdatesAsync(LOCATION_TASK, {
            ...options,
            showsBackgroundLocationIndicator: true,
            pausesUpdatesAutomatically: false,
            foregroundService: {
              notificationTitle: title,
              notificationBody: body,
              notificationColor: '#0f9d58',
              killServiceOnDestroy: false,
            },
          })
            .then(() => true)
            .catch(() => false);
          if (started) {
            if (!cancelled) setMode('background');
            return;
          }
        }
      }

      sub = await Location.watchPositionAsync(options, (pos) => {
        setMode('foreground');
        const here = trusted(pos);
        if (here) void api('/partner/location', { body: here }).catch(() => undefined);
      });
      if (cancelled) sub.remove();
    })();
    return () => {
      cancelled = true;
      sub?.remove();
      setMode('off');
    };
  }, [online, onTrip, title, body, retry]);

  // Came back from the phone settings: try background mode again.
  useEffect(() => {
    if (mode !== 'foreground') return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setRetry((n) => n + 1);
    });
    return () => sub.remove();
  }, [mode]);

  return { mode };
}

/**
 * This phone's position for the bookings map, while `enabled` (online, app open).
 * Separate from the server updates above, which may run in the background task.
 */
export function useMyPosition(enabled: boolean) {
  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [problem, setProblem] = useState<LocationProblem | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    void (async () => {
      const perm = await Location.getForegroundPermissionsAsync().catch(() => null);
      if (cancelled || perm?.status !== 'granted') return;
      const s = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, timeInterval: 15_000, distanceInterval: 50 },
        (pos) => {
          const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          const wrong = locationProblem(here, pos.coords.accuracy);
          setProblem(wrong);
          if (!wrong) setPosition(here);
        },
      ).catch(() => null);
      if (cancelled) s?.remove();
      else sub = s;
    })();
    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [enabled]);
  return {
    here: enabled ? position : null,
    /** The phone gave a position we can't trust, and there is no good one yet */
    problem: enabled && !position ? problem : null,
  };
}
