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
    let latest: MapPoint | null = null;
    const send = () => {
      if (!latest) return;
      last = Date.now();
      void api('/partner/location', { body: latest }).catch(() => undefined);
    };
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const here = { lat: p.coords.latitude, lng: p.coords.longitude };
        latest = here;
        setPosition(here);
        setDenied(false);
        if (Date.now() - last >= gap) send();
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setDenied(true);
          setPosition(null);
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20_000 },
    );
    // GPS stays quiet while the car stands still; the customer should still see a fresh time.
    const beat = window.setInterval(send, gap);
    return () => {
      window.clearInterval(beat);
      navigator.geolocation.clearWatch(id);
    };
  }, [online, onTrip]);
  return {
    position: online ? position : null,
    sharing: online && onTrip && !!position,
    denied: online && denied,
  };
}
