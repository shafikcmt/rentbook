'use client';

import type { MapPoint } from '@rentbook/ui/client';
import { api } from '@rentbook/ui/client';
import { useEffect, useState } from 'react';

const TRIP_GAP_MS = 10_000;
const IDLE_GAP_MS = 60_000;

/**
 * While online, watch GPS and keep the server updated:
 * every ~10 s during a trip (customer's live map), every ~1 min otherwise (nearby matching
 * and the "km away" on each booking). Returns the latest position for the bookings map.
 */
export function useLiveLocation(online: boolean, onTrip: boolean) {
  const [position, setPosition] = useState<MapPoint | null>(null);
  const [denied, setDenied] = useState(false);
  useEffect(() => {
    if (!online || !navigator.geolocation) return;
    const gap = onTrip ? TRIP_GAP_MS : IDLE_GAP_MS;
    let last = 0;
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const here = { lat: p.coords.latitude, lng: p.coords.longitude };
        setPosition(here);
        setDenied(false);
        const now = Date.now();
        if (now - last < gap) return;
        last = now;
        void api('/partner/location', { body: here }).catch(() => undefined);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setDenied(true);
          setPosition(null);
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [online, onTrip]);
  return {
    position: online ? position : null,
    sharing: online && onTrip && !!position,
    denied: online && denied,
  };
}
