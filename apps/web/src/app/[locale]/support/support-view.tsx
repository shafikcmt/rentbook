'use client';

import { SupportCenter } from '@rentbook/ui/client';

export function SupportView(props: { tripId?: string; supportPhone: string | null }) {
  return <SupportCenter {...props} />;
}
