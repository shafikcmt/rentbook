import { api } from '@rentbook/mobile';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

export async function currentPosition(): Promise<{ lat: number; lng: number } | null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { lat: pos.coords.latitude, lng: pos.coords.longitude };
  } catch {
    return null;
  }
}

/**
 * While online, keep the server updated with this phone's position:
 * every ~10 s / 30 m during a trip (customer's live map), every ~2 min otherwise (nearby matching).
 */
export function useLiveLocation(online: boolean, onTrip: boolean) {
  const [sharing, setSharing] = useState(false);
  useEffect(() => {
    if (!online) return;
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    void (async () => {
      const perm = await Location.requestForegroundPermissionsAsync().catch(() => null);
      if (cancelled || perm?.status !== 'granted') return;
      sub = await Location.watchPositionAsync(
        {
          accuracy: onTrip ? Location.Accuracy.High : Location.Accuracy.Balanced,
          timeInterval: onTrip ? 10_000 : 120_000,
          distanceInterval: onTrip ? 30 : 300,
        },
        (pos) => {
          setSharing(true);
          void api('/partner/location', {
            body: { lat: pos.coords.latitude, lng: pos.coords.longitude },
          }).catch(() => undefined);
        },
      );
      if (cancelled) sub.remove();
    })();
    return () => {
      cancelled = true;
      sub?.remove();
      setSharing(false);
    };
  }, [online, onTrip]);
  return sharing;
}
