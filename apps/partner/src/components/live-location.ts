'use client';

import { api } from '@rentbook/ui/client';
import { useEffect, useState } from 'react';

const MIN_GAP_MS = 10_000;

/**
 * While `enabled` (online with an active trip), watch GPS and send the position
 * at most every 10 seconds so the customer sees the driver move on the map.
 */
export function useLiveLocation(enabled: boolean) {
  const [sharing, setSharing] = useState(false);
  useEffect(() => {
    if (!enabled || !navigator.geolocation) return;
    let last = 0;
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const now = Date.now();
        if (now - last < MIN_GAP_MS) return;
        last = now;
        setSharing(true);
        void api('/partner/location', {
          body: { lat: p.coords.latitude, lng: p.coords.longitude },
        }).catch(() => undefined);
      },
      () => setSharing(false),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20_000 },
    );
    return () => {
      navigator.geolocation.clearWatch(id);
      setSharing(false);
    };
  }, [enabled]);
  return enabled && sharing;
}
