'use client';

import { normalizeBdPhone, type PartnerProfileDto } from '@rentbook/types';
import { Alert, Button, Card, cn, LoadingBlock } from '@rentbook/ui';
import {
  forgetLastLogin,
  Hotline,
  localPhone,
  LoginForm,
  useApi,
  useAuth,
  useErrorText,
  type ApiState,
} from '@rentbook/ui/client';
import { ArrowLeft, Clock, ShieldAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { LocaleSwitcher } from './locale-switcher';

const ProfileContext = createContext<ApiState<PartnerProfileDto> | null>(null);

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile outside PartnerGate');
  return ctx;
}

/**
 * For the pages before approval, which have no menu: shows which number is logged in and a way
 * out, so a wrong number never traps anyone in the form. The draft stays saved for that number.
 */
export function SwitchAccount({ className }: { className?: string }) {
  const t = useTranslations('auth');
  const { me, signOut } = useAuth();
  if (!me) return null;
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-x-3 rounded-2xl border border-border bg-card px-4 py-2 text-sm',
        className,
      )}
    >
      <span className="text-muted-foreground">
        {t('loggedInAs', { phone: localPhone(me.phone) })}
      </span>
      <button
        type="button"
        onClick={() => {
          forgetLastLogin();
          // The login form opens right here; an old invite's ?phone= must not fill it again.
          window.history.replaceState(null, '', window.location.pathname);
          signOut();
        }}
        className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary"
      >
        <ArrowLeft className="size-4" />
        {t('switchAccount')}
      </button>
    </div>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-muted/40">
      <div className="flex justify-end p-4">
        <LocaleSwitcher />
      </div>
      <div className="mx-auto max-w-md px-4 pb-10">{children}</div>
    </div>
  );
}

/**
 * Decides what an owner/driver sees: login → sign-up form → waiting for approval → panel.
 */
export function PartnerGate({ children }: { children: ReactNode }) {
  const t = useTranslations();
  const errorText = useErrorText();
  const { me, loading, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const profile = useApi<PartnerProfileDto>(me ? `/partner/profile?u=${me.id}` : null);
  const roles = profile.data?.me.roles ?? me?.roles ?? [];
  const isPartner = roles.includes('OWNER') || roles.includes('DRIVER');
  const onApply = pathname.startsWith('/apply');

  // A driver's invite link (?phone=) is for that number: if this browser is logged in as
  // someone else (often the admin testing the link), log out so the driver can log in.
  const linkPhone =
    typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('phone');
  const otherAccount =
    !!me &&
    !!linkPhone &&
    normalizeBdPhone(linkPhone) !== null &&
    normalizeBdPhone(linkPhone) !== me.phone;
  useEffect(() => {
    if (otherAccount) signOut();
  }, [otherAccount, signOut]);

  const approved = isPartner && profile.data?.me.status === 'ACTIVE';
  useEffect(() => {
    if (otherAccount) return;
    if (profile.data && !isPartner && !onApply) router.replace('/apply');
    // Already approved (e.g. added by an admin): no sign-up form, straight to the panel.
    if (approved && onApply) router.replace('/');
  }, [profile.data, isPartner, approved, onApply, otherAccount, router]);

  if (loading || otherAccount) return <LoadingBlock />;
  if (!me) {
    return (
      <Centered>
        <div className="mb-6 flex items-center gap-2 text-lg font-bold">
          <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground">
            R
          </span>
          {t('partner.title')}
        </div>
        <Card className="p-6">
          <h1 className="text-xl font-bold">{t('auth.title')}</h1>
          <p className="mb-5 mt-1 text-sm text-muted-foreground">{t('auth.subtitle')}</p>
          <LoginForm
            initialPhone={
              typeof window === 'undefined'
                ? null
                : new URLSearchParams(window.location.search).get('phone')
            }
            onDone={() => {
              // They chose this number themselves: drop the invite's ?phone= or the check
              // above would log them straight out again.
              window.history.replaceState(null, '', window.location.pathname);
              void profile.reload();
            }}
          />
        </Card>
        <Hotline audience="partner" className="mt-4" />
      </Centered>
    );
  }
  if (profile.loading || !profile.data) {
    return profile.error ? (
      <Centered>
        <Alert
          variant="danger"
          action={<Button onClick={() => void profile.reload()}>{t('common.retry')}</Button>}
        >
          {errorText(profile.error)}
        </Alert>
        <SwitchAccount className="mt-4" />
      </Centered>
    ) : (
      <LoadingBlock />
    );
  }

  const ctx = <ProfileContext.Provider value={profile}>{children}</ProfileContext.Provider>;
  if (onApply) return ctx;
  if (!isPartner) return <LoadingBlock />;

  if (profile.data.me.status !== 'ACTIVE') {
    const rejected = profile.data.rejectReason;
    return (
      <Centered>
        <Card className="flex flex-col items-center gap-3 p-8 text-center">
          <span
            className={`grid size-14 place-items-center rounded-full ${rejected ? 'bg-red-500/10 text-red-700' : 'bg-amber-500/15 text-amber-700'}`}
          >
            {rejected ? <ShieldAlert className="size-7" /> : <Clock className="size-7" />}
          </span>
          <h1 className="text-xl font-bold">
            {rejected ? t('partner.pending.rejectedTitle') : t('partner.pending.title')}
          </h1>
          <p className="text-sm text-muted-foreground">
            {rejected
              ? t('partner.pending.rejectedBody', { reason: rejected })
              : t('partner.pending.body')}
          </p>
          <div className="mt-2 flex gap-2">
            <Button variant="outline" onClick={() => void profile.reload()}>
              {t('common.retry')}
            </Button>
            {rejected ? (
              <Button asChild>
                <Link href="/apply">{t('partner.pending.fix')}</Link>
              </Button>
            ) : null}
          </div>
        </Card>
        <SwitchAccount className="mt-4" />
        <Hotline audience="partner" className="mt-4" />
      </Centered>
    );
  }
  return ctx;
}
