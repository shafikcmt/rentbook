'use client';

import type { MapApiTestDto, MapApiViewDto } from '@rentbook/types';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  LoadingBlock,
  Segmented,
  StatCard,
} from '@rentbook/ui';
import { api, MiniBars, number, useAction, useApi, useErrorText } from '@rentbook/ui/client';
import { MapPin } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { AdminShell } from '@/components/admin-shell';

function Usage({ data }: { data: MapApiViewDto }) {
  const t = useTranslations('mapApi');
  const locale = useLocale();
  const n = (v: number) => number(v, locale);
  const share = data.monthlyLimit ? Math.min(1, data.used / data.monthlyLimit) : 1;
  const full = data.left === 0;
  const day = (d: string) =>
    new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(`${d}T00:00:00Z`));
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t('used')} value={n(data.used)} />
        <StatCard label={t('left')} value={n(data.left)} className={full ? 'text-red-700' : ''} />
        <StatCard label={t('today')} value={n(data.today)} />
        <StatCard label={t('failed')} value={n(data.failed)} />
      </div>
      <Card className="flex flex-col gap-3 p-5">
        <div className="text-sm font-medium">
          {t('ofLimit', { used: n(data.used), limit: n(data.monthlyLimit) })}
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-muted">
          <div
            className={`h-full rounded-full ${share >= 0.8 ? 'bg-destructive' : 'bg-primary'}`}
            style={{ width: `${share * 100}%` }}
          />
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          {data.byKind.map((k) => (
            <li key={k.kind}>
              {t(`kinds.${k.kind}`)}: <b className="text-foreground">{n(k.calls)}</b>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="p-5">
        <h2 className="mb-4 font-semibold">{t('daily')}</h2>
        {data.days.length ? (
          <MiniBars
            data={data.days.map((d) => ({ label: day(d.date), value: d.calls }))}
            format={n}
          />
        ) : (
          <EmptyState icon={<MapPin className="size-5" />} title={t('noCalls')} />
        )}
      </Card>
    </div>
  );
}

function SettingsForm({
  data,
  onSaved,
  reload,
}: {
  data: MapApiViewDto;
  onSaved: (d: MapApiViewDto) => void;
  reload: () => void;
}) {
  const t = useTranslations('mapApi');
  const locale = useLocale();
  const errorText = useErrorText();
  const save = useAction();
  const test = useAction();
  const [enabled, setEnabled] = useState(data.enabled || !data.keyHint);
  const [apiKey, setApiKey] = useState('');
  const [limit, setLimit] = useState(String(data.monthlyLimit));
  const [saved, setSaved] = useState(false);
  const [result, setResult] = useState<MapApiTestDto | null>(null);
  const monthlyLimit = Number(limit);
  const limitOk = limit.trim() !== '' && Number.isInteger(monthlyLimit) && monthlyLimit >= 0;

  const submit = async () => {
    setSaved(false);
    setResult(null);
    const res = await save.run(() =>
      api<MapApiViewDto>('/admin/map', {
        method: 'PUT',
        body: { enabled, monthlyLimit, apiKey: apiKey.trim() || undefined },
      }),
    );
    if (res) {
      setApiKey('');
      setSaved(true);
      onSaved(res);
    }
  };
  const runTest = async () => {
    setResult(null);
    const res = await test.run(() =>
      api<MapApiTestDto>('/admin/map/test', { method: 'POST', body: {} }),
    );
    if (res) setResult(res);
    reload();
  };
  const resultText = (r: MapApiTestDto) =>
    r.ok
      ? t('testOk', { count: number(r.found, locale) })
      : r.error === 'OFF'
        ? t('testOff')
        : r.error === 'LIMIT'
          ? t('limitReached')
          : r.error
            ? t('testFailed', { error: r.error })
            : t('testEmpty');

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <h2 className="font-semibold">{t('settings')}</h2>
      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="min-w-0 flex-1">
          <div className="font-medium">{t('enabled')}</div>
          <div className="text-xs text-muted-foreground">{t('enabledHint')}</div>
        </div>
        <Segmented
          value={enabled ? 'on' : 'off'}
          onChange={(v) => setEnabled(v === 'on')}
          className="w-44"
          options={[
            { value: 'on', label: t('turnOn') },
            { value: 'off', label: t('turnOff') },
          ]}
        />
      </Card>
      <Card className="grid gap-4 p-5 sm:grid-cols-2">
        <Field
          label={t('apiKey')}
          hint={data.keyHint ? t('apiKeySaved', { hint: data.keyHint }) : undefined}
          error={data.keyUnreadable ? t('apiKeyUnreadable') : undefined}
        >
          <Input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={data.keyHint ? '••••••••' : ''}
            autoComplete="new-password"
            spellCheck={false}
          />
        </Field>
        <Field label={t('limit')} hint={t('limitHint')}>
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            className="tabular-nums"
          />
        </Field>
      </Card>
      {save.error ? <Alert variant="danger">{errorText(save.error)}</Alert> : null}
      {saved ? <Alert variant="success">{t('saved')} ✓</Alert> : null}
      <Button type="submit" size="lg" disabled={save.busy || !limitOk}>
        {t('save')}
      </Button>
      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">{t('testHint')}</p>
        <Button
          type="button"
          variant="outline"
          disabled={test.busy || !data.keyHint}
          onClick={() => void runTest()}
        >
          {t('test')}
        </Button>
      </Card>
      {test.error ? <Alert variant="danger">{errorText(test.error)}</Alert> : null}
      {result ? (
        <Alert variant={result.ok ? 'success' : 'danger'}>{resultText(result)}</Alert>
      ) : null}
    </form>
  );
}

function MapPage() {
  const t = useTranslations('mapApi');
  const errorText = useErrorText();
  const view = useApi<MapApiViewDto>('/admin/map');
  if (view.loading) return <LoadingBlock />;
  if (view.error || !view.data) return <Alert variant="danger">{errorText(view.error)}</Alert>;
  const data = view.data;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        {data.active === 'off' ? (
          <Alert variant="warning">{t('off')}</Alert>
        ) : data.left === 0 ? (
          <Alert variant="danger">{t('limitReached')}</Alert>
        ) : (
          <Alert variant="success">{data.active === 'env' ? t('onEnv') : t('on')}</Alert>
        )}
        {data.lastError ? (
          <Alert variant="danger">{t('lastError', { error: data.lastError })}</Alert>
        ) : null}
      </div>
      <Usage data={data} />
      <SettingsForm data={data} onSaved={view.setData} reload={() => void view.reload()} />
    </div>
  );
}

export default function MapApiPage() {
  const t = useTranslations('mapApi');
  return (
    <AdminShell title={t('title')}>
      <MapPage />
    </AdminShell>
  );
}
