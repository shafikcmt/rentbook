'use client';

import type { AdminSosDto, FraudFlagDto } from '@rentbook/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingBlock,
  Segmented,
  Sheet,
  Textarea,
} from '@rentbook/ui';
import { api, dateTime, localPhone, useAction, useApi, useErrorText } from '@rentbook/ui/client';
import { Flag, MapPin, Phone, ShieldCheck, Siren } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';

function SosCard({ alert, onDone }: { alert: AdminSosDto; onDone: () => void }) {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const action = useAction();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const isOpen = alert.status === 'OPEN';
  const resolve = async () => {
    const ok = await action.run(() =>
      api(`/admin/sos/${alert.id}/resolve`, { body: { note: note || undefined } }),
    );
    if (ok) {
      setOpen(false);
      onDone();
    }
  };
  return (
    <Card className={`p-4 ${isOpen ? 'border-destructive bg-destructive/5' : ''}`}>
      <div className="flex flex-wrap items-start gap-3">
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-xl ${isOpen ? 'bg-destructive text-white' : 'bg-muted text-muted-foreground'}`}
        >
          <Siren className="size-5" />
        </span>
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-semibold">
            {t('ops.pressedBy', { name: alert.user.name, role: t(`ops.role.${alert.role}`) })}
          </div>
          <div className="text-xs text-muted-foreground">
            {alert.trip.code} · {dateTime(alert.createdAt, locale)}
          </div>
          <div className="mt-1">
            {alert.trip.pickupAddress} → {alert.trip.dropAddress}
          </div>
          {alert.otherParty ? (
            <div className="mt-1 text-xs text-muted-foreground">
              {t('ops.otherParty')}: {alert.otherParty.name} · {localPhone(alert.otherParty.phone)}
            </div>
          ) : null}
          {alert.note ? <p className="mt-2 rounded-lg bg-muted p-2 text-xs">{alert.note}</p> : null}
        </div>
        {!isOpen ? <Badge variant="muted">{t('ops.resolved')}</Badge> : null}
      </div>
      <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-border pt-3">
        <Button asChild size="sm" variant="destructive">
          <a href={`tel:${localPhone(alert.user.phone)}`}>
            <Phone />
            {localPhone(alert.user.phone)}
          </a>
        </Button>
        {alert.lat != null && alert.lng != null ? (
          <Button asChild size="sm" variant="outline">
            <a
              href={`https://maps.google.com/?q=${alert.lat},${alert.lng}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MapPin />
              {t('ops.openMap')}
            </a>
          </Button>
        ) : null}
        {isOpen ? (
          <Button size="sm" onClick={() => setOpen(true)}>
            <ShieldCheck />
            {t('ops.resolve')}
          </Button>
        ) : null}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('ops.resolve')}>
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t('ops.resolveNote')}
          maxLength={300}
        />
        {action.error ? (
          <Alert variant="danger" className="mt-3">
            {errorText(action.error)}
          </Alert>
        ) : null}
        <Button
          size="lg"
          className="mt-4 w-full"
          disabled={action.busy}
          onClick={() => void resolve()}
        >
          {t('ops.resolve')}
        </Button>
      </Sheet>
    </Card>
  );
}

function FlagCard({ flag, onDone }: { flag: FraudFlagDto; onDone: () => void }) {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const action = useAction();
  const known = [
    'START_FAR_FROM_PICKUP',
    'COMPLETE_FAR_FROM_DROP',
    'TOO_FAST',
    'MANY_CANCELS',
    'MANY_RELEASES',
  ];
  const kindLabel = known.includes(flag.kind)
    ? t(`ops.flagKind.${flag.kind as 'TOO_FAST'}`)
    : flag.kind;
  const resolve = async () => {
    const ok = await action.run(() => api(`/admin/flags/${flag.id}/resolve`, { body: {} }));
    if (ok) onDone();
  };
  const block = async () => {
    const ok = await action.run(() =>
      api(`/admin/users/${flag.user.id}/status`, { body: { status: 'BLOCKED' } }),
    );
    if (ok) await resolve();
  };
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-amber-800">
          <Flag className="size-5" />
        </span>
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-semibold">{kindLabel}</div>
          <div className="text-xs text-muted-foreground">
            {flag.user.name || '—'} · {localPhone(flag.user.phone)} ·{' '}
            {dateTime(flag.createdAt, locale)}
          </div>
          <div className="mt-1 text-xs">{flag.detail}</div>
        </div>
        {flag.user.status === 'BLOCKED' ? <Badge variant="danger">{t('ops.blocked')}</Badge> : null}
      </div>
      {action.error ? (
        <Alert variant="danger" className="mt-3">
          {errorText(action.error)}
        </Alert>
      ) : null}
      {!flag.resolved ? (
        <div className="mt-3 flex justify-end gap-2 border-t border-border pt-3">
          {flag.user.status !== 'BLOCKED' ? (
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive"
              disabled={action.busy}
              onClick={() => void block()}
            >
              {t('ops.blockUser')}
            </Button>
          ) : null}
          <Button size="sm" variant="outline" disabled={action.busy} onClick={() => void resolve()}>
            {t('ops.resolve')}
          </Button>
        </div>
      ) : null}
    </Card>
  );
}

function Safety() {
  const t = useTranslations('ops');
  const errorText = useErrorText();
  const params = useSearchParams();
  const [tab, setTab] = useState<'sos' | 'sosAll' | 'flags'>(
    params.get('tab') === 'flags' ? 'flags' : 'sos',
  );
  const sos = useApi<AdminSosDto[]>(
    tab === 'flags' ? null : `/admin/sos${tab === 'sos' ? '?status=OPEN' : ''}`,
    { interval: 15_000 },
  );
  const flags = useApi<FraudFlagDto[]>(tab === 'flags' ? '/admin/flags' : null);
  const state = tab === 'flags' ? flags : sos;
  return (
    <div className="flex flex-col gap-4">
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'sos', label: t('sosOpen') },
          { value: 'sosAll', label: t('sosAll') },
          { value: 'flags', label: t('flags') },
        ]}
      />
      {state.loading ? <LoadingBlock /> : null}
      {state.error ? <Alert variant="danger">{errorText(state.error)}</Alert> : null}
      {tab !== 'flags' && sos.data ? (
        sos.data.length ? (
          sos.data.map((a) => <SosCard key={a.id} alert={a} onDone={() => void sos.reload()} />)
        ) : (
          <EmptyState icon={<ShieldCheck className="size-5" />} title={t('emptySos')} />
        )
      ) : null}
      {tab === 'flags' && flags.data ? (
        flags.data.length ? (
          flags.data.map((f) => <FlagCard key={f.id} flag={f} onDone={() => void flags.reload()} />)
        ) : (
          <EmptyState icon={<ShieldCheck className="size-5" />} title={t('emptyFlags')} />
        )
      ) : null}
    </div>
  );
}

export default function SafetyPage() {
  const t = useTranslations('ops');
  return (
    <AdminShell title={t('safety')}>
      <div className="mx-auto max-w-3xl">
        <Suspense>
          <Safety />
        </Suspense>
      </div>
    </AdminShell>
  );
}
