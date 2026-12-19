'use client';

import type { AdminPartnerDto } from '@rentbook/types';
import { Alert, EmptyState, LoadingBlock } from '@rentbook/ui';
import { useApi, useErrorText } from '@rentbook/ui/client';
import { ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { AdminShell } from '@/components/admin-shell';
import { PartnerCard } from '@/components/partner-card';

function Approvals() {
  const t = useTranslations('admin');
  const errorText = useErrorText();
  const { data, error, loading, setData } = useApi<AdminPartnerDto[]>(
    '/admin/partners?status=PENDING',
    { interval: 60_000 },
  );
  if (loading) return <LoadingBlock />;
  if (error || !data) return <Alert variant="danger">{errorText(error)}</Alert>;
  if (!data.length)
    return <EmptyState icon={<ShieldCheck className="size-5" />} title={t('noPending')} />;
  return (
    <div className="flex flex-col gap-4">
      {data.map((p) => (
        <PartnerCard
          key={p.id}
          partner={p}
          onChange={(next) => {
            const stillPending = next.status === 'PENDING_VERIFICATION' && !next.rejectReason;
            setData(
              stillPending
                ? data.map((x) => (x.id === next.id ? next : x))
                : data.filter((x) => x.id !== next.id),
            );
          }}
          onRemoved={(gone) => setData(data.filter((x) => x.id !== gone.id))}
        />
      ))}
    </div>
  );
}

export default function ApprovalsPage() {
  const t = useTranslations('admin');
  return (
    <AdminShell title={t('approvals')}>
      <Approvals />
    </AdminShell>
  );
}
