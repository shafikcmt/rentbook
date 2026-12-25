'use client';

import type { TicketDto, TicketStatus } from '@rentbook/types';
import { ArrowLeft, Headset, MessageCircle, Phone, Plus, Send } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Badge } from '../components/badge';
import { Button } from '../components/button';
import { Card } from '../components/card';
import { Alert, EmptyState, LoadingBlock } from '../components/feedback';
import { Field, Input, Textarea } from '../components/form';
import { cn } from '../lib/utils';
import { api } from './api';
import { useErrorText } from './error-text';
import { dateTime, localPhone } from './format';
import { useAction, useApi } from './hooks';

const statusVariant: Record<TicketStatus, 'warning' | 'success' | 'muted'> = {
  OPEN: 'warning',
  ANSWERED: 'success',
  CLOSED: 'muted',
};

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const t = useTranslations('support.status');
  return <Badge variant={statusVariant[status]}>{t(status)}</Badge>;
}

/** Chat bubbles of one ticket. `staffView` flips sides for the admin inbox. */
export function TicketMessages({ ticket, staffView }: { ticket: TicketDto; staffView?: boolean }) {
  const t = useTranslations('support');
  const locale = useLocale();
  return (
    <div className="flex flex-col gap-2">
      {(ticket.messages ?? []).map((m) => {
        const mine = staffView ? m.fromStaff : !m.fromStaff;
        return (
          <div key={m.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
            <div
              className={cn(
                'max-w-[85%] rounded-2xl px-4 py-2.5 text-sm',
                mine
                  ? 'rounded-br-md bg-primary text-primary-foreground'
                  : 'rounded-bl-md bg-muted',
              )}
            >
              <div className="mb-0.5 text-[11px] font-semibold opacity-75">
                {m.fromStaff ? t('team') : staffView ? m.authorName : t('you')}
              </div>
              <div className="whitespace-pre-wrap break-words">{m.body}</div>
              <div className="mt-1 text-right text-[10px] opacity-60">
                {dateTime(m.createdAt, locale)}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function NewTicket({ tripId, onDone }: { tripId?: string; onDone: (t: TicketDto) => void }) {
  const t = useTranslations('support');
  const errorText = useErrorText();
  const action = useAction();
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const created = await action.run(() =>
      api<TicketDto>('/support', { body: { subject, body, tripId } }),
    );
    if (created) onDone(created);
  };
  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
      <Field label={t('subject')}>
        <Input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder={t('subjectPlaceholder')}
          minLength={3}
          maxLength={120}
          required
        />
      </Field>
      <Field label={t('message')}>
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t('messagePlaceholder')}
          rows={5}
          minLength={2}
          maxLength={2000}
          required
        />
      </Field>
      {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
      <Button type="submit" size="lg" disabled={action.busy}>
        <Send />
        {t('send')}
      </Button>
    </form>
  );
}

function Thread({ id, onBack }: { id: string; onBack: () => void }) {
  const t = useTranslations('support');
  const errorText = useErrorText();
  const { data, error, loading, setData } = useApi<TicketDto>(`/support/${id}`, {
    interval: 15000,
  });
  const action = useAction();
  const [body, setBody] = useState('');
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    const updated = await action.run(() =>
      api<TicketDto>(`/support/${id}/messages`, { body: { body } }),
    );
    if (updated) {
      setData(updated);
      setBody('');
    }
  };
  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-muted-foreground"
      >
        <ArrowLeft className="size-4" />
        {t('title')}
      </button>
      {loading ? <LoadingBlock /> : null}
      {error ? <Alert variant="danger">{errorText(error)}</Alert> : null}
      {data ? (
        <>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs text-muted-foreground">
                {data.code}
                {data.tripCode ? ` · ${t('aboutTrip', { code: data.tripCode })}` : ''}
              </div>
              <h2 className="font-semibold">{data.subject}</h2>
            </div>
            <TicketStatusBadge status={data.status} />
          </div>
          <TicketMessages ticket={data} />
          <form onSubmit={(e) => void send(e)} className="flex items-end gap-2">
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t('reply')}
              rows={2}
              maxLength={2000}
              className="flex-1"
            />
            <Button
              type="submit"
              size="lg"
              disabled={action.busy || !body.trim()}
              aria-label={t('send')}
            >
              <Send />
            </Button>
          </form>
          {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
        </>
      ) : null}
    </div>
  );
}

/**
 * Whole help & support screen for customers and partners: list, new request and chat,
 * on one page so it works the same in every app.
 */
export function SupportCenter({
  tripId,
  supportPhone,
}: {
  /** Open the "new request" form about this trip */
  tripId?: string;
  supportPhone?: string | null;
}) {
  const t = useTranslations('support');
  const locale = useLocale();
  const errorText = useErrorText();
  const [view, setView] = useState<
    { kind: 'list' } | { kind: 'new' } | { kind: 'thread'; id: string }
  >(tripId ? { kind: 'new' } : { kind: 'list' });
  const [notice, setNotice] = useState(false);
  const list = useApi<TicketDto[]>(view.kind === 'list' ? '/support' : null);

  if (view.kind === 'thread') {
    return (
      <Thread
        id={view.id}
        onBack={() => {
          setNotice(false);
          setView({ kind: 'list' });
        }}
      />
    );
  }

  if (view.kind === 'new') {
    return (
      <div className="flex flex-col gap-4">
        <button
          type="button"
          onClick={() => setView({ kind: 'list' })}
          className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-muted-foreground"
        >
          <ArrowLeft className="size-4" />
          {t('title')}
        </button>
        <h2 className="text-lg font-semibold">{t('newTicket')}</h2>
        <NewTicket
          tripId={tripId}
          onDone={(created) => {
            setNotice(true);
            setView({ kind: 'thread', id: created.id });
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-secondary text-primary">
          <Headset className="size-6" />
        </span>
        <div className="flex-1">
          <h1 className="text-xl font-bold">{t('title')}</h1>
          <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
        </div>
      </div>
      {notice ? <Alert variant="success">{t('sent')}</Alert> : null}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button size="lg" onClick={() => setView({ kind: 'new' })}>
          <Plus />
          {t('newTicket')}
        </Button>
        {supportPhone ? (
          <Button asChild size="lg" variant="outline">
            <a href={`tel:${localPhone(supportPhone)}`}>
              <Phone />
              {t('callInstead')}: {localPhone(supportPhone)}
            </a>
          </Button>
        ) : null}
      </div>
      {list.loading ? <LoadingBlock /> : null}
      {list.error ? <Alert variant="danger">{errorText(list.error)}</Alert> : null}
      {list.data && !list.data.length ? (
        <EmptyState icon={<MessageCircle className="size-5" />} title={t('empty')} />
      ) : null}
      <div className="flex flex-col gap-2">
        {list.data?.map((ticket) => (
          <button
            key={ticket.id}
            type="button"
            onClick={() => setView({ kind: 'thread', id: ticket.id })}
            className="text-left"
          >
            <Card className="flex flex-col gap-1 p-4 transition hover:border-primary/40">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{ticket.subject}</span>
                <TicketStatusBadge status={ticket.status} />
              </div>
              {ticket.lastMessage ? (
                <span className="line-clamp-1 text-sm text-muted-foreground">
                  {ticket.lastMessage}
                </span>
              ) : null}
              <span className="text-[11px] text-muted-foreground">
                {ticket.code} · {dateTime(ticket.updatedAt, locale)}
              </span>
            </Card>
          </button>
        ))}
      </div>
    </div>
  );
}
