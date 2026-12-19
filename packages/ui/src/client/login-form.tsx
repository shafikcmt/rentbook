'use client';

import {
  normalizeBdPhone,
  type AuthTokens,
  type MeDto,
  type OtpRequestResult,
} from '@rentbook/types';
import { ArrowRight, Phone, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../components/button';
import { Alert } from '../components/feedback';
import { Field, Input } from '../components/form';
import { api } from './api';
import { useAuth } from './auth';
import { useErrorText } from './error-text';
import { useAction } from './hooks';

/**
 * Phone + OTP login used by every RentBook web app. One account for web and mobile.
 * `askName` shows a name field for first-time customers.
 */
export function LoginForm({
  askName = false,
  referralCode,
  onPhoneReady,
  onDone,
  submitLabel,
  header,
  initialPhone,
}: {
  askName?: boolean;
  referralCode?: string;
  /** Called once a valid number is entered (lead capture) */
  onPhoneReady?: (phone: string, name: string) => void;
  onDone?: (me: MeDto, isNew: boolean) => void;
  submitLabel?: string;
  header?: ReactNode;
  /** Pre-fill the number, e.g. from a driver's invite link (?phone=) */
  initialPhone?: string | null;
}) {
  const t = useTranslations('auth');
  const errorText = useErrorText();
  const { signIn } = useAuth();
  const [phone, setPhone] = useState(() =>
    initialPhone && normalizeBdPhone(initialPhone) ? initialPhone : '',
  );
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [devCode, setDevCode] = useState<string>();
  const [wait, setWait] = useState(0);
  const [phoneError, setPhoneError] = useState<string>();
  const action = useAction();
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(id);
  }, [wait]);

  const sendCode = async () => {
    const normalized = normalizeBdPhone(phone);
    if (!normalized) {
      setPhoneError(t('invalidPhone'));
      return;
    }
    setPhoneError(undefined);
    onPhoneReady?.(normalized, name);
    const res = await action.run(() =>
      api<OtpRequestResult>('/auth/otp/request', { body: { phone }, auth: false }),
    );
    if (res) {
      setDevCode(res.devCode);
      setStep('code');
      setWait(45);
      setTimeout(() => codeRef.current?.focus(), 50);
    }
  };

  const verify = async () => {
    const res = await action.run(() =>
      api<AuthTokens & { me: MeDto; isNew: boolean }>('/auth/otp/verify', {
        body: { phone, code, name: name || undefined, ref: referralCode || undefined },
        auth: false,
      }),
    );
    if (res) {
      signIn({ accessToken: res.accessToken, refreshToken: res.refreshToken, me: res.me });
      onDone?.(res.me, res.isNew);
    }
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void (step === 'phone' ? sendCode() : verify());
      }}
    >
      {header}
      {step === 'phone' ? (
        <>
          {askName ? (
            <Field label={t('name')}>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('namePlaceholder')}
                autoComplete="name"
                required
                minLength={2}
                maxLength={60}
              />
            </Field>
          ) : null}
          <Field label={t('phone')} error={phoneError}>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="01XXXXXXXXX"
                className="pl-10 text-lg tracking-wide"
                required
              />
            </div>
          </Field>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{t('codeSentTo', { phone })}</p>
          {devCode ? <Alert variant="warning">{t('devCode', { code: devCode })}</Alert> : null}
          <Field label={t('code')}>
            <Input
              ref={codeRef}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="••••"
              className="text-center text-2xl font-semibold tracking-[0.5em]"
              required
              minLength={4}
            />
          </Field>
          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              className="font-medium text-muted-foreground underline-offset-4 hover:underline"
              onClick={() => {
                setStep('phone');
                setCode('');
              }}
            >
              {t('changeNumber')}
            </button>
            <button
              type="button"
              disabled={wait > 0 || action.busy}
              className="font-medium text-primary disabled:text-muted-foreground"
              onClick={() => void sendCode()}
            >
              {wait > 0 ? t('resendIn', { seconds: wait }) : t('resend')}
            </button>
          </div>
        </>
      )}

      {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}

      <Button type="submit" size="lg" className="w-full" disabled={action.busy}>
        {step === 'phone' ? t('sendCode') : (submitLabel ?? t('verify'))}
        {step === 'phone' ? <ArrowRight /> : <ShieldCheck />}
      </Button>
    </form>
  );
}
