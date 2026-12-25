'use client';

import { Alert, Button, Card, Field, Input, LoadingBlock, Segmented } from '@rentbook/ui';
import { api, ApiError, useAction, useApi, useErrorText } from '@rentbook/ui/client';
import {
  BarChart3,
  KeyRound,
  Megaphone,
  Phone,
  Search,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { AdminShell } from '@/components/admin-shell';

type Values = Record<string, string>;

const SECTIONS: Array<{
  key: 'google' | 'meta' | 'other' | 'verify' | 'login' | 'contact' | 'business';
  icon: ReactNode;
  fields: Array<{ key: string; placeholder: string }>;
}> = [
  {
    key: 'google',
    icon: <BarChart3 className="size-4" />,
    fields: [
      { key: 'gtm_id', placeholder: 'GTM-XXXXXXX' },
      { key: 'ga4_id', placeholder: 'G-XXXXXXXXXX' },
      { key: 'google_ads_id', placeholder: 'AW-123456789' },
      { key: 'google_ads_lead_label', placeholder: 'AbCdEfGhIj' },
    ],
  },
  {
    key: 'meta',
    icon: <Megaphone className="size-4" />,
    fields: [
      { key: 'fb_pixel_id', placeholder: '1234567890123456' },
      { key: 'fb_capi_token', placeholder: 'EAAB…' },
      { key: 'fb_test_event_code', placeholder: 'TEST12345' },
    ],
  },
  {
    key: 'other',
    icon: <Sparkles className="size-4" />,
    fields: [
      { key: 'clarity_id', placeholder: 'abcd1234ef' },
      { key: 'tiktok_pixel_id', placeholder: 'C1234567890ABCDEFGHI' },
    ],
  },
  {
    key: 'verify',
    icon: <Search className="size-4" />,
    fields: [
      { key: 'google_verification', placeholder: '' },
      { key: 'bing_verification', placeholder: '' },
      { key: 'fb_domain_verification', placeholder: '' },
    ],
  },
  {
    key: 'login',
    icon: <KeyRound className="size-4" />,
    fields: [
      { key: 'google_client_id', placeholder: '1234567890-abc123.apps.googleusercontent.com' },
      { key: 'fb_login_app_id', placeholder: '1234567890123456' },
      { key: 'fb_app_secret', placeholder: 'abcdef0123456789…' },
    ],
  },
  {
    key: 'contact',
    icon: <Phone className="size-4" />,
    fields: [
      { key: 'support_phone', placeholder: '01XXXXXXXXX' },
      { key: 'whatsapp_phone', placeholder: '01XXXXXXXXX' },
      { key: 'safety_phone', placeholder: '01XXXXXXXXX' },
    ],
  },
  {
    key: 'business',
    icon: <SlidersHorizontal className="size-4" />,
    fields: [
      { key: 'referral_discount', placeholder: '5000' },
      { key: 'default_negative_limit', placeholder: '100000' },
      { key: 'long_trip_km', placeholder: '60' },
      { key: 'driver_fixed_km', placeholder: '30' },
      { key: 'driver_bid_km', placeholder: '500' },
    ],
  },
];

function SettingsForm({ initial }: { initial: Values }) {
  const t = useTranslations();
  const errorText = useErrorText();
  const [values, setValues] = useState<Values>(initial);
  const [saved, setSaved] = useState(false);
  const action = useAction();
  const invalid = action.error instanceof ApiError ? (action.error.fields ?? []) : [];

  const save = async () => {
    setSaved(false);
    const res = await action.run(() => api<Values>('/settings', { method: 'PATCH', body: values }));
    if (res) {
      setValues(res);
      setSaved(true);
    }
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <p className="text-sm text-muted-foreground">{t('admin.settingsHint')}</p>
      <Card className="flex items-center justify-between gap-3 p-4">
        <span className="font-medium">{t('admin.trackingEnabled')}</span>
        <Segmented
          value={values.tracking_enabled === '0' ? '0' : '1'}
          onChange={(v) => setValues({ ...values, tracking_enabled: v })}
          className="w-48"
          options={[
            { value: '1', label: t('admin.active') },
            { value: '0', label: t('admin.inactive') },
          ]}
        />
      </Card>
      {SECTIONS.map((section) => (
        <Card key={section.key} className="p-5">
          <h2 className="mb-4 flex items-center gap-2 font-semibold">
            <span className="text-primary">{section.icon}</span>
            {t(`admin.sections.${section.key}`)}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {section.fields.map((f) => (
              <Field
                key={f.key}
                label={t(`admin.fields.${f.key as 'gtm_id'}`)}
                error={invalid.includes(f.key) ? '✕' : undefined}
              >
                <Input
                  value={values[f.key] ?? ''}
                  onChange={(e) => setValues({ ...values, [f.key]: e.target.value.trim() })}
                  placeholder={f.placeholder}
                  autoComplete="off"
                  spellCheck={false}
                />
              </Field>
            ))}
          </div>
        </Card>
      ))}
      {action.error ? (
        <Alert variant="danger">
          {invalid.length
            ? t('admin.invalidFields', {
                fields: invalid.map((k) => t(`admin.fields.${k as 'gtm_id'}`)).join(', '),
              })
            : errorText(action.error)}
        </Alert>
      ) : null}
      {saved ? <Alert variant="success">{t('common.saved')}</Alert> : null}
      <Button
        type="submit"
        size="lg"
        disabled={action.busy}
        className="sticky bottom-20 md:bottom-4"
      >
        {t('common.save')}
      </Button>
    </form>
  );
}

function Settings() {
  const errorText = useErrorText();
  const { data, error, loading } = useApi<Values>('/settings');
  if (loading) return <LoadingBlock />;
  if (error || !data) return <Alert variant="danger">{errorText(error)}</Alert>;
  return <SettingsForm initial={data} />;
}

export default function SettingsPage() {
  const t = useTranslations('admin');
  return (
    <AdminShell title={t('settingsTitle')}>
      <div className="mx-auto max-w-3xl">
        <Settings />
      </div>
    </AdminShell>
  );
}
