'use client';

import type { AdminPartnerDto } from '@rentbook/types';
import { Alert, Button, EmptyState, Input, LoadingBlock, Segmented } from '@rentbook/ui';
import { InviteShare, useApi, useErrorText } from '@rentbook/ui/client';
import { Search, UserPlus, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useDeferredValue, useState } from 'react';
import { AddDriverSheet } from '@/components/add-driver-sheet';
import { AdminShell } from '@/components/admin-shell';
import { PartnerCard } from '@/components/partner-card';

function Partners() {
  const t = useTranslations();
  const errorText = useErrorText();
  const [status, setStatus] = useState<'ALL' | 'ACTIVE' | 'PENDING' | 'BLOCKED'>('ALL');
  const [q, setQ] = useState('');
  const query = useDeferredValue(q);
  const params = new URLSearchParams();
  if (status !== 'ALL') params.set('status', status);
  if (query.trim()) params.set('q', query.trim());
  const { data, error, loading, setData } = useApi<AdminPartnerDto[]>(`/admin/partners?${params}`);
  const [adding, setAdding] = useState(false);
  const [removed, setRemoved] = useState<string | null>(null);
  const [added, setAdded] = useState<AdminPartnerDto | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button
          onClick={() => {
            setAdded(null);
            setAdding(true);
          }}
        >
          <UserPlus />
          {t('admin.addDriver')}
        </Button>
      </div>
      {added ? (
        <div className="flex flex-col gap-3">
          <Alert variant="success">{t('admin.driverAdded')}</Alert>
          <InviteShare name={added.name} phone={added.phone} />
        </div>
      ) : null}
      {removed ? (
        <Alert variant="success">{t('admin.partnerDeleted', { name: removed })}</Alert>
      ) : null}
      <AddDriverSheet
        open={adding}
        onClose={() => setAdding(false)}
        onAdded={(p) => {
          setAdding(false);
          setAdded(p);
          setData([p, ...(data ?? []).filter((x) => x.id !== p.id)]);
        }}
      />
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('admin.searchPlaceholder')}
            className="pl-10"
          />
        </div>
        <Segmented
          value={status}
          onChange={setStatus}
          className="sm:w-96"
          options={[
            { value: 'ALL', label: t('common.all') },
            { value: 'ACTIVE', label: t('admin.approved') },
            { value: 'PENDING', label: t('admin.pending') },
            { value: 'BLOCKED', label: t('admin.blocked') },
          ]}
        />
      </div>
      {loading ? (
        <LoadingBlock />
      ) : error || !data ? (
        <Alert variant="danger">{errorText(error)}</Alert>
      ) : data.length ? (
        data.map((p) => (
          <PartnerCard
            key={p.id}
            partner={p}
            onChange={(next) => setData(data.map((x) => (x.id === next.id ? next : x)))}
            onRemoved={(gone) => {
              setRemoved(gone.name);
              setData(data.filter((x) => x.id !== gone.id));
            }}
          />
        ))
      ) : (
        <EmptyState icon={<Users className="size-5" />} title={t('common.empty')} />
      )}
    </div>
  );
}

export default function PartnersPage() {
  const t = useTranslations('admin');
  return (
    <AdminShell title={t('partners')}>
      <Partners />
    </AdminShell>
  );
}
