'use client';

import type { ChatDto, ChatMessageDto } from '@rentbook/types';
import { MessageCircle, Send } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../components/button';
import { Alert, LoadingBlock, Sheet } from '../components/feedback';
import { Input } from '../components/form';
import { cn } from '../lib/utils';
import { api } from './api';
import { useErrorText } from './error-text';
import { dateTime } from './format';
import { useAction, useApi } from './hooks';

function Bubbles({ messages, viewer }: { messages: ChatMessageDto[]; viewer?: 'staff' }) {
  const t = useTranslations('chat');
  const locale = useLocale();
  return (
    <div className="flex flex-col gap-2">
      {messages.map((m) => {
        const mine = viewer ? m.senderRole === 'driver' : m.mine;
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
                {viewer ? `${m.senderName} · ${t(m.senderRole)}` : m.mine ? t('you') : m.senderName}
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

/** Read-only chat for the admin trip view. */
export function ChatLog({ chat }: { chat: ChatDto }) {
  const t = useTranslations('ops');
  if (!chat.messages.length) return <p className="text-sm text-muted-foreground">{t('noChat')}</p>;
  return <Bubbles messages={chat.messages} viewer="staff" />;
}

function ChatPanel({ tripId, role }: { tripId: string; role: 'customer' | 'driver' }) {
  const t = useTranslations('chat');
  const errorText = useErrorText();
  const { data, error, loading, setData } = useApi<ChatDto>(`/chat/${tripId}`, { interval: 4000 });
  const action = useAction();
  const [body, setBody] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const count = data?.messages.length ?? 0;
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [count]);

  const send = async (text: string) => {
    if (!text.trim() || !data) return;
    const sent = await action.run(() =>
      api<ChatMessageDto>(`/chat/${tripId}`, { body: { body: text.trim() } }),
    );
    if (sent) {
      setData({ ...data, messages: [...data.messages, sent] });
      setBody('');
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void send(body);
  };
  const quick = Object.values(
    (role === 'customer' ? t.raw('quickCustomer') : t.raw('quickDriver')) as Record<string, string>,
  );

  return (
    <div className="flex flex-col gap-3">
      {loading ? <LoadingBlock /> : null}
      {error ? <Alert variant="danger">{errorText(error)}</Alert> : null}
      {data ? (
        <>
          <div className="max-h-[50dvh] min-h-32 overflow-y-auto pr-1">
            {data.messages.length ? (
              <Bubbles messages={data.messages} />
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">{t('empty')}</p>
            )}
            <div ref={end} />
          </div>
          {data.canSend ? (
            <>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {quick.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={action.busy}
                    onClick={() => void send(q)}
                    className="min-h-9 shrink-0 rounded-full border border-border bg-background px-3 text-xs font-medium hover:border-primary/50"
                  >
                    {q}
                  </button>
                ))}
              </div>
              <form onSubmit={submit} className="flex gap-2">
                <Input
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={t('placeholder')}
                  maxLength={1000}
                  className="flex-1"
                />
                <Button type="submit" disabled={action.busy || !body.trim()} aria-label={t('send')}>
                  <Send />
                </Button>
              </form>
            </>
          ) : (
            <p className="text-center text-xs text-muted-foreground">{t('closed')}</p>
          )}
          {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
        </>
      ) : null}
    </div>
  );
}

/** "Message" button with an unread badge that opens the trip chat in a sheet. */
export function TripChatButton({
  tripId,
  role,
  otherName,
  unread = 0,
  onClosed,
  className,
}: {
  tripId: string;
  role: 'customer' | 'driver';
  otherName: string;
  unread?: number;
  onClosed?: () => void;
  className?: string;
}) {
  const t = useTranslations('chat');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        size="lg"
        className={cn('relative', className)}
        onClick={() => setOpen(true)}
        aria-label={t('open')}
      >
        <MessageCircle />
        <span className="hidden sm:inline">{t('open')}</span>
        {unread > 0 ? (
          <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-[11px] font-bold text-white">
            {unread}
          </span>
        ) : null}
      </Button>
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
          onClosed?.();
        }}
        title={t('with', { name: otherName })}
      >
        {open ? <ChatPanel tripId={tripId} role={role} /> : null}
      </Sheet>
    </>
  );
}
