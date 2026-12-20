'use client';

import {
  isValidPassword,
  normalizeBdPhone,
  PASSWORD_MIN,
  type AuthStartResult,
  type AuthTokens,
  type MeDto,
  type OtpPurpose,
  type OtpRequestResult,
  type SocialLoginResult,
  type SocialProvider,
} from '@rentbook/types';
import { ArrowRight, LogIn, Mail, Phone, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../components/button';
import { Alert } from '../components/feedback';
import { Field, Input } from '../components/form';
import { api } from './api';
import { useAuth } from './auth';
import { useErrorText } from './error-text';
import { useAction } from './hooks';
import { SocialLogin } from './social-login';

type LoginResult = AuthTokens & { me: MeDto; isNew: boolean };

const LAST_LOGIN_KEY = 'rentbook.lastLogin';

/** The number (or email) used last time on this device, so it is filled in next time. */
function lastLogin(): string {
  try {
    return typeof window === 'undefined' ? '' : (localStorage.getItem(LAST_LOGIN_KEY) ?? '');
  } catch {
    return '';
  }
}

interface PasswordCredentialCtor {
  new (data: { id: string; password: string; name?: string }): Credential;
}

/**
 * Ask the browser to save the login (Chrome/Edge/Android show "Save password?"), so next time
 * it is filled in by itself. Other browsers save it from the form's autocomplete fields.
 */
function savePassword(id: string, password: string, name?: string) {
  const Ctor = (window as unknown as { PasswordCredential?: PasswordCredentialCtor })
    .PasswordCredential;
  if (!Ctor || !navigator.credentials) return;
  navigator.credentials.store(new Ctor({ id, password, name: name || id })).catch(() => undefined);
}

/** Why the SMS code screen is showing: new account, older account without a password, or reset. */
type CodeMode = 'new' | 'first' | 'reset';

/**
 * Login used by every RentBook web app. One account for web and mobile.
 *
 * 1. Mobile number. 2a. Has a password: type it, done (no SMS).
 * 2b. No password yet (new account, or added by an admin/owner): one SMS code + set a password.
 * "Forgot password?" sends one SMS code to set a new one.
 * Also: log in by email + password, or "Continue with Google / Facebook" (the first time,
 * the mobile number is added once so trips can work).
 *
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
  const tc = useTranslations('common');
  const errorText = useErrorText();
  const { signIn } = useAuth();
  const [phone, setPhone] = useState(() =>
    initialPhone && normalizeBdPhone(initialPhone) ? initialPhone : lastLogin(),
  );
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'phone' | 'password' | 'code'>('phone');
  const [codeMode, setCodeMode] = useState<CodeMode>('new');
  const [devCode, setDevCode] = useState<string>();
  const [wait, setWait] = useState(0);
  const [phoneError, setPhoneError] = useState<string>();
  const [byEmail, setByEmail] = useState(() => phone.includes('@'));
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string>();
  const [social, setSocial] = useState<{ token: string; name: string; email: string | null }>();
  const [passwordError, setPasswordError] = useState<string>();
  const action = useAction();
  const codeRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(id);
  }, [wait]);

  const finish = (res: LoginResult) => {
    try {
      localStorage.setItem(LAST_LOGIN_KEY, phone.trim());
    } catch {
      // private mode: nothing to remember
    }
    if (password) savePassword(phone.trim(), password, res.me.name);
    signIn({ accessToken: res.accessToken, refreshToken: res.refreshToken, me: res.me });
    onDone?.(res.me, res.isNew);
  };

  const sendCode = async (mode: CodeMode) => {
    const purpose: OtpPurpose = mode === 'reset' ? 'reset' : 'signup';
    const res = await action.run(() =>
      api<OtpRequestResult>('/auth/otp/request', { body: { phone, purpose }, auth: false }),
    );
    if (res) {
      setDevCode(res.devCode);
      setSentTo(res.sentTo);
      setCodeMode(mode);
      setStep('code');
      setCode('');
      setPassword('');
      setWait(45);
      setTimeout(() => codeRef.current?.focus(), 50);
    }
  };

  const start = async () => {
    if (byEmail) {
      if (!phone.includes('@')) return;
    } else {
      const normalized = normalizeBdPhone(phone);
      if (!normalized) {
        setPhoneError(t('invalidPhone'));
        return;
      }
      onPhoneReady?.(normalized, name);
    }
    setPhoneError(undefined);
    const res = await action.run(() =>
      api<AuthStartResult>('/auth/start', { body: { phone }, auth: false }),
    );
    if (!res) return;
    if (res.hasPassword) {
      setStep('password');
      setPassword('');
      setTimeout(() => passwordRef.current?.focus(), 50);
    } else {
      await sendCode(res.exists ? 'first' : 'new');
    }
  };

  const login = async () => {
    const res = await action.run(() =>
      api<LoginResult>('/auth/login', {
        body: { phone, password, socialToken: social?.token },
        auth: false,
      }),
    );
    if (res) finish(res);
  };

  const verify = async () => {
    if (!isValidPassword(password)) {
      setPasswordError(t('passwordTooShort', { min: PASSWORD_MIN }));
      return;
    }
    setPasswordError(undefined);
    const res = await action.run(() =>
      api<LoginResult>('/auth/otp/verify', {
        body: {
          phone,
          code,
          password,
          name: name || social?.name || undefined,
          email: email.trim() || social?.email || undefined,
          ref: referralCode || undefined,
          socialToken: social?.token,
        },
        auth: false,
      }),
    );
    if (res) finish(res);
  };

  const socialLogin = async (provider: SocialProvider, token: string) => {
    const res = await action.run(() =>
      api<SocialLoginResult>('/auth/social', { body: { provider, token }, auth: false }),
    );
    if (!res) return;
    if (res.needsPhone) {
      // First time with this Google/Facebook account: add the mobile number once.
      setSocial({ token: res.socialToken, name: res.name, email: res.email });
      if (!name && res.name) setName(res.name);
      setByEmail(false);
      setPhone('');
      backToPhone();
    } else {
      finish(res);
    }
  };

  const backToPhone = () => {
    setStep('phone');
    setCode('');
    setPassword('');
    setPasswordError(undefined);
  };

  const passwordInput = (isNew: boolean) => (
    <Field
      label={isNew ? t('newPassword') : t('password')}
      error={passwordError}
      hint={isNew ? t('passwordHint') : undefined}
    >
      <div className="relative">
        <Input
          ref={isNew ? undefined : passwordRef}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          type={showPassword ? 'text' : 'password'}
          name="password"
          autoComplete={isNew ? 'new-password' : 'current-password'}
          placeholder={isNew ? t('newPasswordPlaceholder') : t('passwordPlaceholder')}
          className="pr-20 text-lg"
          required
          minLength={isNew ? PASSWORD_MIN : 1}
          maxLength={100}
        />
        <button
          type="button"
          className="absolute right-1 top-1/2 min-h-11 -translate-y-1/2 px-3 text-sm font-medium text-primary"
          onClick={() => setShowPassword((v) => !v)}
        >
          {showPassword ? t('hidePassword') : t('showPassword')}
        </button>
      </div>
    </Field>
  );

  const changeNumber = (
    <button
      type="button"
      className="min-h-11 font-medium text-muted-foreground underline-offset-4 hover:underline"
      onClick={backToPhone}
    >
      {t('changeNumber')}
    </button>
  );

  const submit = () => {
    if (step === 'phone') return start();
    if (step === 'password') return login();
    return verify();
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {header}
      {step !== 'phone' ? (
        // Lets the browser's password manager pair the password with this number.
        <input type="text" name="username" autoComplete="username" value={phone} readOnly hidden />
      ) : null}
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
          {social ? (
            <Alert variant="info">{t('linkSocial', { name: social.name || '🙂' })}</Alert>
          ) : null}
          <Field label={byEmail ? t('email') : t('phone')} error={phoneError}>
            <div className="relative">
              {byEmail ? (
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              ) : (
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              )}
              <Input
                key={byEmail ? 'email' : 'phone'}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                type={byEmail ? 'email' : 'tel'}
                inputMode={byEmail ? 'email' : 'tel'}
                name="username"
                autoComplete="username"
                placeholder={byEmail ? t('emailPlaceholder') : '01XXXXXXXXX'}
                className="pl-10 text-lg tracking-wide"
                required
              />
            </div>
          </Field>
          {social ? null : (
            <button
              type="button"
              className="-mt-2 min-h-11 self-start text-sm font-medium text-primary"
              onClick={() => {
                setByEmail((v) => !v);
                setPhone('');
                setPhoneError(undefined);
              }}
            >
              {byEmail ? t('phone') : t('email')} →
            </button>
          )}
        </>
      ) : step === 'password' ? (
        <>
          <p className="text-sm text-muted-foreground">{t('welcomeBack', { phone })}</p>
          {passwordInput(false)}
          <div className="flex items-center justify-between text-sm">
            {changeNumber}
            <button
              type="button"
              disabled={action.busy}
              className="min-h-11 font-medium text-primary disabled:text-muted-foreground"
              onClick={() => void sendCode('reset')}
            >
              {t('forgotPassword')}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {codeMode === 'new'
              ? t('newAccount', { phone: sentTo ?? phone })
              : codeMode === 'first'
                ? t('firstPassword', { phone: sentTo ?? phone })
                : t('resetPassword', { phone: sentTo ?? phone })}
          </p>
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
          {codeMode === 'new' && !askName ? (
            <Field label={t('name')}>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('namePlaceholder')}
                autoComplete="name"
                maxLength={60}
              />
            </Field>
          ) : null}
          {codeMode === 'new' && !social?.email ? (
            <Field label={t('email')} optional={tc('optional')}>
              <Input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder={t('emailPlaceholder')}
                maxLength={100}
              />
            </Field>
          ) : null}
          {passwordInput(true)}
          <div className="flex items-center justify-between text-sm">
            {changeNumber}
            <button
              type="button"
              disabled={wait > 0 || action.busy}
              className="min-h-11 font-medium text-primary disabled:text-muted-foreground"
              onClick={() => void sendCode(codeMode)}
            >
              {wait > 0 ? t('resendIn', { seconds: wait }) : t('resend')}
            </button>
          </div>
        </>
      )}

      {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}

      <Button type="submit" size="lg" className="w-full" disabled={action.busy}>
        {step === 'phone'
          ? t('continue')
          : step === 'password'
            ? (submitLabel ?? t('login'))
            : (submitLabel ?? (codeMode === 'new' ? t('createAccount') : t('savePassword')))}
        {step === 'phone' ? <ArrowRight /> : step === 'password' ? <LogIn /> : <ShieldCheck />}
      </Button>

      {step === 'phone' && !social ? (
        <SocialLogin disabled={action.busy} onToken={(p, token) => void socialLogin(p, token)} />
      ) : null}
    </form>
  );
}
