'use client';

import type {
  Paged,
  SmsBalanceDto,
  SmsGatewayViewDto,
  SmsLogDto,
  SmsPurpose,
  SmsSummaryDto,
} from '@rentbook/types';
import { SMS_PURPOSES } from '@rentbook/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  LoadingBlock,
  Segmented,
  Select,
  Sheet,
  StatCard,
} from '@rentbook/ui';
import {
  api,
  dateTime,
  localPhone,
  MiniBars,
  money,
  number,
  ShareBars,
  useAction,
  useApi,
  useErrorText,
} from '@rentbook/ui/client';
import { MessageSquareText, Plus, Send, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { MoneyInput } from '@/components/money-input';

type Tab = 'report' | 'logs' | 'gateway';
const LOG_PAGE = 50;
const statusTone = { SENT: 'success', FAILED: 'danger', TEST: 'muted' } as const;

/** Banner on top: test mode (danger) or which sender is live. */
function ModeBanner({ gateway, onSetUp }: { gateway: SmsGatewayViewDto; onSetUp: () => void }) {
  const t = useTranslations('sms');
  if (gateway.active === 'console') {
    return (
      <Alert
        variant="danger"
        action={
          <Button size="sm" onClick={onSetUp}>
            {t('setUp')}
          </Button>
        }
      >
        {t('testMode')}
      </Alert>
    );
  }
  return (
    <Alert variant="success">
      {gateway.active === 'gateway' ? t('liveFrom', { sender: gateway.senderId }) : t('liveEnv')}
    </Alert>
  );
}

function PeriodPicker({
  value,
  months,
  onChange,
}: {
  value: string;
  months: string[];
  onChange: (v: string) => void;
}) {
  const t = useTranslations('sms');
  const locale = useLocale();
  const label = (m: string) =>
    new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${m}-01T00:00:00Z`));
  return (
    <Field label={t('period')} className="max-w-xs">
      <Select value={value} onChange={(e) => onChange(e.target.value)}>
        {months.map((m) => (
          <option key={m} value={m}>
            {label(m)}
          </option>
        ))}
        <option value="all">{t('allTime')}</option>
      </Select>
    </Field>
  );
}

function RechargeSheet({ open, onClose }: { open: boolean; onClose: (saved: boolean) => void }) {
  const t = useTranslations('sms');
  const errorText = useErrorText();
  const action = useAction();
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState('');
  const save = async () => {
    const ok = await action.run(() =>
      api('/admin/sms/recharges', { body: { amount, note: note.trim() || undefined } }),
    );
    if (ok) {
      setAmount(0);
      setNote('');
      onClose(true);
    }
  };
  return (
    <Sheet open={open} onClose={() => onClose(false)} title={t('addRecharge')}>
      <div className="flex flex-col gap-4">
        <Field label={t('rechargeAmount')}>
          <MoneyInput value={amount} onChange={setAmount} />
        </Field>
        <Field label={t('rechargeNote')}>
          <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
        </Field>
        {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
        <Button size="lg" disabled={action.busy || amount < 1} onClick={() => void save()}>
          {t('addRecharge')}
        </Button>
      </div>
    </Sheet>
  );
}

function Ledger({ data, onChange }: { data: SmsSummaryDto; onChange: () => void }) {
  const t = useTranslations('sms');
  const locale = useLocale();
  const errorText = useErrorText();
  const action = useAction();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const { spent, recharged, due } = data.ledger;
  const remove = async (id: string) => {
    const ok = await action.run(() => api(`/admin/sms/recharges/${id}`, { method: 'DELETE' }));
    setRemoving(null);
    if (ok) onChange();
  };
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{t('ledgerTitle')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('ledgerHint')}</p>
        </div>
        <Button size="sm" onClick={() => setAdding(true)}>
          <Plus className="size-4" />
          {t('addRecharge')}
        </Button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-muted/60 p-3">
          <div className="text-xs text-muted-foreground">{t('spent')}</div>
          <div className="mt-1 text-lg font-bold tabular-nums">{money(spent, locale)}</div>
        </div>
        <div className="rounded-xl bg-muted/60 p-3">
          <div className="text-xs text-muted-foreground">{t('recharged')}</div>
          <div className="mt-1 text-lg font-bold tabular-nums">{money(recharged, locale)}</div>
        </div>
        <div
          className={
            due > 0 ? 'rounded-xl bg-amber-500/10 p-3' : 'rounded-xl bg-emerald-500/10 p-3'
          }
        >
          <div className="text-xs text-muted-foreground">{t('due')}</div>
          <div className="mt-1 text-lg font-bold tabular-nums">
            {money(Math.max(0, due), locale)}
          </div>
          {due < 0 ? (
            <div className="text-xs text-muted-foreground">
              {t('ahead', { amount: money(-due, locale) })}
            </div>
          ) : null}
        </div>
      </div>
      {action.error ? (
        <Alert variant="danger" className="mt-3">
          {errorText(action.error)}
        </Alert>
      ) : null}
      <ul className="mt-4 divide-y divide-border text-sm">
        {data.recharges.length === 0 ? (
          <li className="py-2 text-muted-foreground">{t('noRecharges')}</li>
        ) : null}
        {data.recharges.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-2 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="font-medium tabular-nums">{money(r.amount, locale)}</div>
              <div className="text-xs text-muted-foreground">
                {dateTime(r.createdAt, locale)}
                {r.by ? ` · ${r.by}` : ''}
                {r.note ? ` · ${r.note}` : ''}
              </div>
            </div>
            {removing === r.id ? (
              <div className="flex items-center gap-2">
                <span className="text-xs">
                  {t('removeConfirm', { amount: money(r.amount, locale) })}
                </span>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={action.busy}
                  onClick={() => void remove(r.id)}
                >
                  {t('removeRecharge')}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setRemoving(null)}>
                  ✕
                </Button>
              </div>
            ) : (
              <button
                type="button"
                className="grid size-11 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
                aria-label={t('removeRecharge')}
                onClick={() => setRemoving(r.id)}
              >
                <Trash2 className="size-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <RechargeSheet
        open={adding}
        onClose={(saved) => {
          setAdding(false);
          if (saved) onChange();
        }}
      />
    </Card>
  );
}

function Report({ period, setPeriod }: { period: string; setPeriod: (p: string) => void }) {
  const t = useTranslations('sms');
  const locale = useLocale();
  const errorText = useErrorText();
  const { data, error, loading, reload } = useApi<SmsSummaryDto>(
    `/admin/sms/summary?period=${period}`,
  );
  const balance = useApi<SmsBalanceDto>('/admin/sms/balance');
  const n = (v: number) => number(v, locale, 0);
  if (loading) return <LoadingBlock />;
  if (error || !data) return <Alert variant="danger">{errorText(error)}</Alert>;
  return (
    <div className="flex flex-col gap-4">
      <PeriodPicker value={data.period} months={data.months} onChange={setPeriod} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label={t('sent')} value={n(data.totals.sms)} />
        <StatCard label={t('parts')} value={n(data.totals.parts)} hint={t('partsHint')} />
        <StatCard
          label={t('cost')}
          value={money(data.totals.cost, locale)}
          hint={t('costHint', { rate: money(data.rate, locale) })}
        />
        <StatCard
          label={t('balance')}
          value={
            balance.data?.balance != null ? money(balance.data.balance, locale) : t('balanceNa')
          }
          hint={data.totals.failed ? `${t('failed')}: ${n(data.totals.failed)}` : undefined}
        />
      </div>

      <Ledger data={data} onChange={() => void reload()} />

      {data.days.length ? (
        <Card className="p-4">
          <h2 className="mb-3 text-sm font-semibold">{t('perDay')}</h2>
          <MiniBars
            data={data.days.map((d) => ({
              label: number(Number(d.date.slice(8, 10)), locale),
              value: d.sms,
              title: `${d.date}: ${n(d.sms)} SMS · ${money(d.cost, locale)}`,
            }))}
          />
        </Card>
      ) : null}

      <Card className="p-4">
        <h2 className="mb-3 text-sm font-semibold">{t('byPurpose')}</h2>
        {data.byPurpose.length ? (
          <ShareBars
            rows={data.byPurpose.map((p) => ({
              label: t(`purpose.${p.purpose}`),
              value: p.sms,
              extra: money(p.cost, locale),
            }))}
            format={n}
          />
        ) : (
          <p className="text-sm text-muted-foreground">{t('emptyLogs')}</p>
        )}
      </Card>
    </div>
  );
}

function LogPage({
  query,
  page,
  isLast,
  onMore,
}: {
  query: string;
  page: number;
  isLast: boolean;
  onMore: () => void;
}) {
  const t = useTranslations('sms');
  const locale = useLocale();
  const errorText = useErrorText();
  const { data, error, loading } = useApi<Paged<SmsLogDto>>(
    `/admin/sms/logs?${query}&page=${page}`,
  );
  if (loading) return <LoadingBlock />;
  if (error || !data) return <Alert variant="danger">{errorText(error)}</Alert>;
  if (page === 1 && data.items.length === 0) {
    return <EmptyState icon={<MessageSquareText className="size-5" />} title={t('emptyLogs')} />;
  }
  return (
    <>
      <Card className="divide-y divide-border">
        {data.items.map((s) => (
          <div key={s.id} className="flex flex-col gap-1 p-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium tabular-nums">{localPhone(s.phone)}</span>
              <Badge variant="muted">{t(`purpose.${s.purpose}`)}</Badge>
              <Badge variant={statusTone[s.status]}>{t(`status.${s.status}`)}</Badge>
              <span className="ml-auto font-semibold tabular-nums">{money(s.cost, locale)}</span>
            </div>
            <p className="break-words text-muted-foreground">{s.message}</p>
            <div className="text-xs text-muted-foreground">
              {dateTime(s.createdAt, locale)} ·{' '}
              {t('partsCount', { count: number(s.parts, locale) })}
              {s.error ? ` · ${s.error}` : ''}
            </div>
          </div>
        ))}
      </Card>
      {isLast && page * LOG_PAGE < data.total ? (
        <Button variant="outline" onClick={onMore}>
          {t('more')}
        </Button>
      ) : null}
    </>
  );
}

function Logs({ period, months }: { period: string; months: string[] }) {
  const t = useTranslations('sms');
  const [selected, setSelected] = useState(period);
  const [purpose, setPurpose] = useState<SmsPurpose | ''>('');
  const [pages, setPages] = useState(1);
  const query = `period=${selected}&purpose=${purpose}`;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        <PeriodPicker
          value={selected}
          months={months}
          onChange={(v) => {
            setSelected(v);
            setPages(1);
          }}
        />
        <Field label={t('byPurpose')} className="max-w-xs">
          <Select
            value={purpose}
            onChange={(e) => {
              setPurpose(e.target.value as SmsPurpose | '');
              setPages(1);
            }}
          >
            <option value="">{t('allPurposes')}</option>
            {SMS_PURPOSES.map((p) => (
              <option key={p} value={p}>
                {t(`purpose.${p}`)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {Array.from({ length: pages }, (_, i) => (
        <LogPage
          key={`${query}-${i + 1}`}
          query={query}
          page={i + 1}
          isLast={i + 1 === pages}
          onMore={() => setPages(pages + 1)}
        />
      ))}
    </div>
  );
}

function TestSms() {
  const t = useTranslations('sms');
  const errorText = useErrorText();
  const action = useAction();
  const [phone, setPhone] = useState('');
  const [result, setResult] = useState<SmsLogDto | null>(null);
  const send = async () => {
    setResult(null);
    const res = await action.run(() => api<SmsLogDto>('/admin/sms/test', { body: { phone } }));
    if (res) setResult(res);
  };
  return (
    <Card className="p-5">
      <h2 className="mb-4 flex items-center gap-2 font-semibold">
        <Send className="size-4 text-primary" />
        {t('testTitle')}
      </h2>
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('testPhone')} className="min-w-48 flex-1">
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="tel"
            placeholder="01XXXXXXXXX"
          />
        </Field>
        <Button disabled={action.busy || phone.trim().length < 11} onClick={() => void send()}>
          {t('testSend')}
        </Button>
      </div>
      {action.error ? (
        <Alert variant="danger" className="mt-3">
          {errorText(action.error)}
        </Alert>
      ) : null}
      {result ? (
        <Alert
          variant={
            result.status === 'FAILED' ? 'danger' : result.status === 'TEST' ? 'warning' : 'success'
          }
          className="mt-3"
        >
          {result.status === 'FAILED'
            ? t('testFailed', { error: result.error ?? '' })
            : result.status === 'TEST'
              ? t('testMode')
              : t('testOk')}
        </Alert>
      ) : null}
    </Card>
  );
}

function GatewayForm({
  initial,
  onSaved,
}: {
  initial: SmsGatewayViewDto;
  onSaved: (g: SmsGatewayViewDto) => void;
}) {
  const t = useTranslations('sms');
  const errorText = useErrorText();
  const action = useAction();
  const [form, setForm] = useState({
    enabled: initial.enabled,
    apiUrl: initial.apiUrl,
    senderId: initial.senderId,
    phoneFormat: initial.phoneFormat,
    apiKey: '',
    rate: String(initial.rate / 100),
  });
  const [saved, setSaved] = useState(false);
  const rate = Math.round(Number(form.rate) * 100);
  const save = async () => {
    setSaved(false);
    const res = await action.run(() =>
      api<SmsGatewayViewDto>('/admin/sms/gateway', {
        method: 'PUT',
        body: { ...form, apiKey: form.apiKey.trim() || undefined, rate },
      }),
    );
    if (res) {
      setForm({ ...form, apiKey: '' });
      setSaved(true);
      onSaved(res);
    }
  };
  const keyHint = initial.keyUnreadable
    ? t('apiKeyUnreadable')
    : initial.keyHint
      ? t('apiKeySaved', { hint: initial.keyHint })
      : undefined;
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <p className="text-sm text-muted-foreground">{t('gatewayIntro')}</p>
      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="min-w-0 flex-1">
          <div className="font-medium">{t('enabled')}</div>
          <div className="text-xs text-muted-foreground">{t('enabledHint')}</div>
        </div>
        <Segmented
          value={form.enabled ? 'on' : 'off'}
          onChange={(v) => setForm({ ...form, enabled: v === 'on' })}
          className="w-44"
          options={[
            { value: 'on', label: t('on') },
            { value: 'off', label: t('off') },
          ]}
        />
      </Card>
      <Card className="grid gap-4 p-5 sm:grid-cols-2">
        <Field label={t('apiUrl')} hint={t('apiUrlHint')} className="sm:col-span-2">
          <Input
            value={form.apiUrl}
            onChange={(e) => setForm({ ...form, apiUrl: e.target.value.trim() })}
            inputMode="url"
            spellCheck={false}
            autoComplete="off"
          />
        </Field>
        <Field label={t('senderId')}>
          <Input
            value={form.senderId}
            onChange={(e) => setForm({ ...form, senderId: e.target.value.trim() })}
            placeholder="8809617XXXXXX"
            autoComplete="off"
          />
        </Field>
        <Field label={t('phoneFormat')}>
          <Select
            value={form.phoneFormat}
            onChange={(e) =>
              setForm({ ...form, phoneFormat: e.target.value as SmsGatewayViewDto['phoneFormat'] })
            }
          >
            <option value="8801">8801XXXXXXXXX</option>
            <option value="01">01XXXXXXXXX</option>
            <option value="+8801">+8801XXXXXXXXX</option>
          </Select>
        </Field>
        <Field
          label={t('apiKey')}
          hint={keyHint}
          className="sm:col-span-2"
          error={initial.keyUnreadable ? keyHint : undefined}
        >
          <Input
            type="password"
            value={form.apiKey}
            onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
            placeholder={initial.keyHint ? '••••••••' : ''}
            autoComplete="new-password"
            spellCheck={false}
          />
        </Field>
        <Field label={t('rate')} hint={t('rateHint')}>
          <Input
            type="number"
            inputMode="decimal"
            step="0.01"
            min={0}
            value={form.rate}
            onChange={(e) => setForm({ ...form, rate: e.target.value })}
            className="tabular-nums"
          />
        </Field>
      </Card>
      <p className="text-xs text-muted-foreground">{t('whitelistHint')}</p>
      {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
      {saved ? <Alert variant="success">{t('save')} ✓</Alert> : null}
      <Button
        type="submit"
        size="lg"
        disabled={action.busy || !form.senderId || !Number.isFinite(rate) || rate < 0}
      >
        {t('save')}
      </Button>
    </form>
  );
}

function SmsPage() {
  const t = useTranslations('sms');
  const errorText = useErrorText();
  const [tab, setTab] = useState<Tab>('report');
  const [period, setPeriod] = useState('');
  const gateway = useApi<SmsGatewayViewDto>('/admin/sms/gateway');
  const months = useApi<SmsSummaryDto>(tab === 'logs' ? `/admin/sms/summary?period=all` : null);
  return (
    <div className="flex flex-col gap-4">
      {gateway.data ? (
        <ModeBanner gateway={gateway.data} onSetUp={() => setTab('gateway')} />
      ) : null}
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'report', label: t('tabs.report') },
          { value: 'logs', label: t('tabs.logs') },
          { value: 'gateway', label: t('tabs.gateway') },
        ]}
      />
      {tab === 'report' ? <Report period={period} setPeriod={setPeriod} /> : null}
      {tab === 'logs' ? (
        months.data ? (
          <Logs period={period || months.data.months[0] || 'all'} months={months.data.months} />
        ) : (
          <LoadingBlock />
        )
      ) : null}
      {tab === 'gateway' ? (
        gateway.loading ? (
          <LoadingBlock />
        ) : gateway.error || !gateway.data ? (
          <Alert variant="danger">{errorText(gateway.error)}</Alert>
        ) : (
          <>
            <GatewayForm initial={gateway.data} onSaved={gateway.setData} />
            <TestSms />
          </>
        )
      ) : null}
    </div>
  );
}

export default function SmsRoute() {
  const t = useTranslations('sms');
  return (
    <AdminShell title={t('title')}>
      <div className="mx-auto max-w-3xl">
        <SmsPage />
      </div>
    </AdminShell>
  );
}
