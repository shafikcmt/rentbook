'use client';

import { SupportCenter, useApi } from '@rentbook/ui/client';
import { PartnerShell } from '@/components/partner-shell';

export default function PartnerSupportPage() {
  const settings = useApi<{ support_phone?: string }>('/settings/public');
  return (
    <PartnerShell>
      <div className="mx-auto max-w-xl">
        <SupportCenter supportPhone={settings.data?.support_phone ?? null} />
      </div>
    </PartnerShell>
  );
}
