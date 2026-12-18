'use client';

import { useEffect } from 'react';
import { track } from '@/lib/tracking';

/** Fires ViewContent / view_item once for a landing page. */
export function ViewContent({ name, vehicleType }: { name: string; vehicleType?: string }) {
  useEffect(() => {
    track('view_item', { content_name: name, vehicle_type: vehicleType });
  }, [name, vehicleType]);
  return null;
}
