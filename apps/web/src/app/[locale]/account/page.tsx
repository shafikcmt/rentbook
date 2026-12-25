'use client';

import { Button, Card, Field, Input } from '@rentbook/ui';
import {
  api,
  EmergencyContactCard,
  localPhone,
  money,
  useAction,
  useAuth,
} from '@rentbook/ui/client';
import {
  Building2,
  ChevronRight,
  Copy,
  Gift,
  LifeBuoy,
  LogOut,
  Pencil,
  Share2,
  UserRound,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { RequireLogin } from '@/components/require-login';
import { SiteHeaderClientless } from '@/components/simple-header';
import { Link, useRouter } from '@/i18n/navigation';
import { SITE_URL } from '@/lib/site';

function Account() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const { me, signOut, reload } = useAuth();
  const [name, setName] = useState(me?.name ?? '');
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(!me?.name);
  const save = useAction();
  if (!me) return null;

  const code = me.referralCode ?? '';
  const amount = money(me.referralDiscount, locale);
  const link = `${SITE_URL}/${locale}?ref=${code}`;
  const text = t('account.shareText', { code, amount, url: link });

  const share = async () => {
    if (navigator.share) {
      await navigator.share({ text }).catch(() => undefined);
    } else {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    }
  };

  return (
    <div className="stagger flex flex-col gap-4">
      <h1 className="sr-only">{t('account.title')}</h1>
      <button
        type="button"
        onClick={() => setEditing((v) => !v)}
        aria-expanded={editing}
        className="flex items-center gap-4 rounded-3xl bg-gradient-to-br from-primary to-emerald-700 p-5 text-left text-primary-foreground shadow-lg shadow-primary/20 transition active:scale-[0.98]"
      >
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white/20 text-2xl font-bold">
          {(me.name ?? '').trim() ? (
            [...(me.name ?? '').trim()][0]
          ) : (
            <UserRound className="size-6" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-bold">
            {me.name || t('account.addName')}
          </span>
          <span className="block text-sm opacity-90">{localPhone(me.phone)}</span>
        </span>
        <Pencil className="size-5 shrink-0" />
      </button>
      {me.firstRideDiscount > 0 ? (
        <Card className="flex items-center gap-3 bg-emerald-500/10 p-4 text-sm font-medium text-emerald-800">
          <Gift className="size-5" />
          {t('account.discountReady', { amount: money(me.firstRideDiscount, locale) })}
        </Card>
      ) : null}
      {editing ? (
        <Card className="animate-rise p-5">
          <form
            className="flex flex-col gap-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await save.run(() => api('/auth/me', { method: 'PATCH', body: { name } }));
              if (!ok) return;
              await reload();
              setEditing(false);
            }}
          >
            <Field label={t('auth.name')}>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                minLength={2}
                maxLength={60}
                required
              />
            </Field>
            <Button type="submit" disabled={save.busy}>
              {t('common.save')}
            </Button>
          </form>
        </Card>
      ) : null}
      {code ? (
        <Card className="p-5">
          <h2 className="font-semibold">{t('account.referralTitle')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('account.referralBody', { amount })}
          </p>
          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-muted p-4">
            <div>
              <div className="text-xs text-muted-foreground">{t('account.yourCode')}</div>
              <div className="text-2xl font-bold tracking-widest">{code}</div>
            </div>
            <button
              type="button"
              className="grid size-11 place-items-center rounded-xl bg-card"
              onClick={async () => {
                await navigator.clipboard.writeText(code);
                setCopied(true);
              }}
              aria-label={t('common.copy')}
            >
              <Copy className="size-4" />
            </button>
          </div>
          <Button className="mt-3 w-full" variant="secondary" onClick={() => void share()}>
            <Share2 />
            {copied ? t('common.copied') : t('common.share')}
          </Button>
        </Card>
      ) : null}
      <EmergencyContactCard me={me} onSaved={() => void reload()} />
      <Link href="/business">
        <Card className="flex min-h-14 items-center gap-3 p-4">
          <Building2 className="size-5 shrink-0 text-primary" />
          <span className="flex-1">
            <span className="block font-medium">
              {me.business ? me.business.name : t('business.title')}
            </span>
            <span className="block text-xs text-muted-foreground">
              {me.business ? t(`business.status.${me.business.status}`) : t('business.subtitle')}
            </span>
          </span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </Card>
      </Link>
      <Link href="/support">
        <Card className="flex min-h-14 items-center gap-3 p-4 font-medium">
          <LifeBuoy className="size-5 text-primary" />
          <span className="flex-1">{t('support.title')}</span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </Card>
      </Link>
      <Button
        variant="outline"
        onClick={() => {
          signOut();
          router.push('/');
        }}
      >
        <LogOut />
        {t('common.logout')}
      </Button>
    </div>
  );
}

export default function AccountPage() {
  return (
    <div className="min-h-dvh bg-muted/40 pb-24">
      <SiteHeaderClientless />
      <RequireLogin>
        <div className="mx-auto max-w-xl px-4 py-6">
          <Account />
        </div>
      </RequireLogin>
    </div>
  );
}
