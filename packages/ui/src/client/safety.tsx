'use client';

import { isInBangladesh } from '@rentbook/types';
import type { MeDto, ShareLinkDto, SosResultDto } from '@rentbook/types';
import { Check, Copy, PhoneCall, Share2, ShieldAlert, Siren } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Button } from '../components/button';
import { Card } from '../components/card';
import { Alert, Sheet } from '../components/feedback';
import { Field, Input } from '../components/form';
import { cn } from '../lib/utils';
import { api } from './api';
import { useErrorText } from './error-text';
import { localPhone } from './format';
import { useAction } from './hooks';

function currentPoint(): Promise<{ lat: number; lng: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => {
        // Helpers must not be sent to another country because of a VPN.
        const here = { lat: p.coords.latitude, lng: p.coords.longitude };
        resolve(isInBangladesh(here) ? here : null);
      },
      () => resolve(null),
      { timeout: 5000, maximumAge: 60_000 },
    );
  });
}

/** Red SOS button for an active trip: call 999, or alert the RentBook team + emergency contact. */
export function SosButton({ tripId, className }: { tripId: string; className?: string }) {
  const t = useTranslations('safety');
  const errorText = useErrorText();
  const action = useAction();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<SosResultDto | null>(null);
  const alertTeam = async () => {
    const point = await currentPoint();
    const res = await action.run(() =>
      api<SosResultDto>('/safety/sos', { body: { tripId, ...(point ?? {}) } }),
    );
    if (res) setResult(res);
  };
  return (
    <>
      <Button
        variant="destructive"
        size="lg"
        className={cn('font-bold', className)}
        onClick={() => setOpen(true)}
      >
        <Siren />
        {t('sos')}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('sosTitle')}>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">{t('sosHint')}</p>
          <Button asChild variant="destructive" size="lg">
            <a href="tel:999">
              <PhoneCall />
              {t('call999')}
            </a>
          </Button>
          {result ? (
            <Alert variant="success" title={t('alerted')}>
              {result.contactNotified ? t('contactAlerted') : null}
            </Alert>
          ) : (
            <Button
              variant="outline"
              size="lg"
              disabled={action.busy}
              onClick={() => void alertTeam()}
              className="border-destructive/40 text-destructive"
            >
              <ShieldAlert />
              {t('alertTeam')}
            </Button>
          )}
          {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
        </div>
      </Sheet>
    </>
  );
}

/** Share a live link to the trip with family (native share sheet or copy). */
export function ShareTripButton({
  tripId,
  shared,
  onChange,
  className,
}: {
  tripId: string;
  shared?: boolean;
  onChange?: () => void;
  className?: string;
}) {
  const t = useTranslations('share');
  const errorText = useErrorText();
  const action = useAction();
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState<ShareLinkDto | null>(null);
  const [copied, setCopied] = useState(false);

  const start = async () => {
    setOpen(true);
    const res = await action.run(() => api<ShareLinkDto>(`/trips/${tripId}/share`, { body: {} }));
    if (!res) return;
    setLink(res);
    onChange?.();
    if (typeof navigator !== 'undefined' && navigator.share) {
      await navigator
        .share({ title: 'RentBook', text: t('message', { url: res.url }), url: res.url })
        .catch(() => undefined);
    }
  };
  const copy = async () => {
    if (!link) return;
    await navigator.clipboard?.writeText(link.url).catch(() => undefined);
    setCopied(true);
  };
  const stop = async () => {
    const ok = await action.run(() => api(`/trips/${tripId}/share`, { method: 'DELETE' }));
    if (ok) {
      setLink(null);
      setOpen(false);
      onChange?.();
    }
  };
  return (
    <>
      <Button variant="outline" size="lg" className={className} onClick={() => void start()}>
        <Share2 />
        {shared ? t('sharing') : t('button')}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('title')}>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">{t('hint')}</p>
          {link ? (
            <>
              <div className="break-all rounded-xl bg-muted p-3 text-sm">{link.url}</div>
              <Button size="lg" onClick={() => void copy()}>
                {copied ? <Check /> : <Copy />}
                {copied ? t('copied') : t('copy')}
              </Button>
              <Button variant="ghost" disabled={action.busy} onClick={() => void stop()}>
                {t('stop')}
              </Button>
            </>
          ) : null}
          {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
        </div>
      </Sheet>
    </>
  );
}

/** Set or change the trusted person who gets an SMS on SOS. */
export function EmergencyContactCard({ me, onSaved }: { me: MeDto; onSaved?: () => void }) {
  const t = useTranslations('safety');
  const tc = useTranslations('common');
  const errorText = useErrorText();
  const action = useAction();
  const [name, setName] = useState(me.emergencyContact?.name ?? '');
  const [phone, setPhone] = useState(
    me.emergencyContact ? localPhone(me.emergencyContact.phone) : '',
  );
  const [saved, setSaved] = useState(false);
  const save = async (clear = false) => {
    setSaved(false);
    const ok = await action.run(() =>
      api('/safety/contact', {
        method: 'PUT',
        body: clear ? { name: '', phone: '' } : { name, phone },
      }),
    );
    if (ok) {
      if (clear) {
        setName('');
        setPhone('');
      }
      setSaved(true);
      onSaved?.();
    }
  };
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
          <ShieldAlert className="size-5" />
        </span>
        <div>
          <h2 className="font-semibold">{t('contactTitle')}</h2>
          <p className="text-xs text-muted-foreground">{t('contactHint')}</p>
        </div>
      </div>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void save();
        }}
        className="grid gap-3 sm:grid-cols-2"
      >
        <Field label={t('contactName')}>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
        </Field>
        <Field label={t('contactPhone')}>
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="tel"
            placeholder="01XXXXXXXXX"
            maxLength={14}
            required
          />
        </Field>
        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit" disabled={action.busy} className="flex-1">
            {saved ? <Check /> : null}
            {saved ? t('contactSaved') : tc('save')}
          </Button>
          {me.emergencyContact ? (
            <Button
              type="button"
              variant="ghost"
              disabled={action.busy}
              onClick={() => void save(true)}
            >
              {t('removeContact')}
            </Button>
          ) : null}
        </div>
      </form>
      {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
    </Card>
  );
}
