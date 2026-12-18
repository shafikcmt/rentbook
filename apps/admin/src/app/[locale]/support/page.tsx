'use client';

import type { Paged, TicketDto, TicketStatus } from '@rentbook/types';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  LoadingBlock,
  Segmented,
  Sheet,
  Textarea,
} from '@rentbook/ui';
import {
  api,
  dateTime,
  localPhone,
  TicketMessages,
  TicketStatusBadge,
  useAction,
  useApi,
  useErrorText,
} from '@rentbook/ui/client';
import { LifeBuoy, Phone, Send } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { AdminShell } from '@/components/admin-shell';

function TicketSheet({
  id,
  onClose,
  onChanged,
}: {
  id: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const t = useTranslations();
  const errorText = useErrorText();
  const { data, error, loading, setData } = useApi<TicketDto>(`/admin/support/${id}`);
  const action = useAction();
  const [body, setBody] = useState('');

  const reply = async () => {
    const updated = await action.run(() =>
      api<TicketDto>(`/admin/support/${id}/reply`, { body: { body } }),
    );
    if (updated) {
      setData(updated);
      setBody('');
      onChanged();
    }
  };
  const setStatus = async (status: TicketStatus) => {
    const updated = await action.run(() =>
      api<TicketDto>(`/admin/support/${id}`, { method: 'PATCH', body: { status } }),
    );
    if (updated) {
      setData(updated);
      onChanged();
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={data ? `${data.code} · ${data.subject}` : t('admin.support')}
    >
      {loading ? <LoadingBlock /> : null}
      {error ? <Alert variant="danger">{errorText(error)}</Alert> : null}
      {data ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div>
              <div className="font-semibold">{data.user?.name}</div>
              <div className="text-xs text-muted-foreground">
                {data.tripCode ? t('support.aboutTrip', { code: data.tripCode }) : null}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <TicketStatusBadge status={data.status} />
              {data.user ? (
                <Button asChild size="sm" variant="secondary">
                  <a href={`tel:${localPhone(data.user.phone)}`}>
                    <Phone />
                    {localPhone(data.user.phone)}
                  </a>
                </Button>
              ) : null}
            </div>
          </div>
          <TicketMessages ticket={data} staffView />
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={t('admin.supportReply')}
            rows={3}
            maxLength={2000}
          />
          {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
          <div className="grid grid-cols-2 gap-2">
            {data.status === 'CLOSED' ? (
              <Button
                variant="outline"
                disabled={action.busy}
                onClick={() => void setStatus('OPEN')}
              >
                {t('admin.reopenTicket')}
              </Button>
            ) : (
              <Button
                variant="outline"
                disabled={action.busy}
                onClick={() => void setStatus('CLOSED')}
              >
                {t('admin.closeTicket')}
              </Button>
            )}
            <Button disabled={action.busy || !body.trim()} onClick={() => void reply()}>
              <Send />
              {t('admin.sendReply')}
            </Button>
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}

function SupportInbox() {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const [filter, setFilter] = useState<TicketStatus | 'ALL'>('OPEN');
  const [openId, setOpenId] = useState<string | null>(null);
  const path = filter === 'ALL' ? '/admin/support' : `/admin/support?status=${filter}`;
  const { data, error, loading, reload } = useApi<Paged<TicketDto>>(path, { interval: 30_000 });

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        value={filter}
        onChange={setFilter}
        className="sm:w-[28rem]"
        options={[
          { value: 'OPEN', label: t('support.status.OPEN') },
          { value: 'ANSWERED', label: t('support.status.ANSWERED') },
          { value: 'CLOSED', label: t('support.status.CLOSED') },
          { value: 'ALL', label: t('admin.allTickets') },
        ]}
      />
      {loading ? (
        <LoadingBlock />
      ) : error || !data ? (
        <Alert variant="danger">{errorText(error)}</Alert>
      ) : data.items.length ? (
        <div className="flex flex-col gap-2">
          {data.items.map((ticket) => (
            <button
              key={ticket.id}
              type="button"
              className="text-left"
              onClick={() => setOpenId(ticket.id)}
            >
              <Card className="flex flex-wrap items-center gap-3 p-4 transition hover:border-primary/40">
                <div className="min-w-0 flex-1 text-sm">
                  <div className="font-semibold">{ticket.subject}</div>
                  {ticket.lastMessage ? (
                    <div className="line-clamp-1 text-muted-foreground">{ticket.lastMessage}</div>
                  ) : null}
                  <div className="text-xs text-muted-foreground">
                    {ticket.code} · {ticket.user?.name} · {dateTime(ticket.updatedAt, locale)}
                    {ticket.tripCode ? ` · ${ticket.tripCode}` : ''}
                  </div>
                </div>
                <TicketStatusBadge status={ticket.status} />
              </Card>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState icon={<LifeBuoy className="size-5" />} title={t('admin.supportEmpty')} />
      )}
      {openId ? (
        <TicketSheet id={openId} onClose={() => setOpenId(null)} onChanged={() => void reload()} />
      ) : null}
    </div>
  );
}

export default function SupportPage() {
  const t = useTranslations('admin');
  return (
    <AdminShell title={t('support')}>
      <SupportInbox />
    </AdminShell>
  );
}
