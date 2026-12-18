'use client';

import type { LeadDto } from '@rentbook/types';
import { Alert, Button, Card, EmptyState, LoadingBlock, Segmented } from '@rentbook/ui';
import { api, dateTime, localPhone, useApi, useErrorText } from '@rentbook/ui/client';
import { Check, MessageCircle, Phone, PhoneCall } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { AdminShell } from '@/components/admin-shell';

function Leads() {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const [filter, setFilter] = useState<'new' | 'done' | 'all'>('new');
  const path = filter === 'all' ? '/admin/leads' : `/admin/leads?contacted=${filter === 'done'}`;
  const { data, error, loading, setData } = useApi<LeadDto[]>(path, { interval: 60_000 });

  const mark = async (lead: LeadDto) => {
    await api(`/admin/leads/${lead.id}`, { method: 'PATCH', body: { contacted: !lead.contacted } });
    if (data)
      setData(
        filter === 'all'
          ? data.map((l) => (l.id === lead.id ? { ...l, contacted: !l.contacted } : l))
          : data.filter((l) => l.id !== lead.id),
      );
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{t('admin.leadsHint')}</p>
      <Segmented
        value={filter}
        onChange={setFilter}
        className="sm:w-96"
        options={[
          { value: 'new', label: t('admin.newLeads') },
          { value: 'done', label: t('admin.contacted') },
          { value: 'all', label: t('common.all') },
        ]}
      />
      {loading ? (
        <LoadingBlock />
      ) : error || !data ? (
        <Alert variant="danger">{errorText(error)}</Alert>
      ) : data.length ? (
        <div className="flex flex-col gap-2">
          {data.map((lead) => (
            <Card key={lead.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1 text-sm">
                <div className="font-semibold">
                  {lead.name || localPhone(lead.phone)}{' '}
                  {lead.vehicleType ? (
                    <span className="font-normal text-muted-foreground">
                      · {t(`vehicles.${lead.vehicleType}`)}
                    </span>
                  ) : null}
                </div>
                {lead.pickupAddress || lead.dropAddress ? (
                  <div className="truncate">
                    {lead.pickupAddress ?? '?'} → {lead.dropAddress ?? '?'}
                  </div>
                ) : null}
                <div className="text-xs text-muted-foreground">
                  {dateTime(lead.createdAt, locale)}{' '}
                  {lead.source ? `· ${t('admin.source')}: ${lead.source}` : ''}
                </div>
              </div>
              <div className="flex gap-2">
                <Button asChild size="sm" variant="secondary">
                  <a href={`tel:${localPhone(lead.phone)}`}>
                    <Phone />
                    {localPhone(lead.phone)}
                  </a>
                </Button>
                <Button asChild size="sm" variant="outline" aria-label="WhatsApp">
                  <a
                    href={`https://wa.me/${lead.phone.replace('+', '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle />
                  </a>
                </Button>
                <Button
                  size="sm"
                  variant={lead.contacted ? 'outline' : 'default'}
                  onClick={() => void mark(lead)}
                >
                  <Check />
                  {t('admin.markContacted')}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState icon={<PhoneCall className="size-5" />} title={t('common.empty')} />
      )}
    </div>
  );
}

export default function LeadsPage() {
  const t = useTranslations('admin');
  return (
    <AdminShell title={t('leads')}>
      <Leads />
    </AdminShell>
  );
}
