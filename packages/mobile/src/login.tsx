import {
  isValidPassword,
  normalizeBdPhone,
  PASSWORD_MIN,
  type AuthStartResult,
  type AuthTokens,
  type MeDto,
  type OtpPurpose,
  type OtpRequestResult,
} from '@rentbook/types';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { api } from './api';
import { useAuth } from './auth';
import { useAction } from './hooks';
import { useErrorText, useI18n } from './i18n';
import { colors } from './theme';
import { Banner, Button, Field, Input, Muted, Screen } from './ui';

type LoginResult = AuthTokens & { me: MeDto; isNew: boolean };
type CodeMode = 'new' | 'first' | 'reset';

/**
 * Mobile number (or email) + password. One SMS code only at sign-up, for the first login of
 * an account an admin/owner added, or for "forgot password". Same account as the website.
 */
export function LoginScreen({ title, subtitle }: { title?: string; subtitle?: string }) {
  const { m, f, locale, setLocale } = useI18n();
  const { signIn } = useAuth();
  const errorText = useErrorText();
  const action = useAction();
  const [phone, setPhone] = useState('');
  const [byEmail, setByEmail] = useState(false);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'phone' | 'password' | 'code'>('phone');
  const [codeMode, setCodeMode] = useState<CodeMode>('new');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const normalized = normalizeBdPhone(phone);
  const id = byEmail ? phone.trim() : normalized;

  const sendCode = async (mode: CodeMode) => {
    if (!id) return;
    const purpose: OtpPurpose = mode === 'reset' ? 'reset' : 'signup';
    const res = await action.run(() =>
      api<OtpRequestResult>('/auth/otp/request', { body: { phone: id, purpose } }),
    );
    if (res) {
      setDevCode(res.devCode ?? null);
      setSentTo(res.sentTo ?? null);
      setCodeMode(mode);
      setCode('');
      setPassword('');
      setStep('code');
    }
  };

  const start = async () => {
    if (!id) return;
    const res = await action.run(() =>
      api<AuthStartResult>('/auth/start', { body: { phone: id } }),
    );
    if (!res) return;
    if (res.hasPassword) {
      setPassword('');
      setStep('password');
    } else {
      await sendCode(res.exists ? 'first' : 'new');
    }
  };

  const login = async () => {
    const res = await action.run(() =>
      api<LoginResult>('/auth/login', { body: { phone: id, password } }),
    );
    if (res) await signIn(res);
  };

  const verify = async () => {
    const res = await action.run(() =>
      api<LoginResult>('/auth/otp/verify', {
        body: { phone: id, code, password, name: name.trim() || undefined },
      }),
    );
    if (res) await signIn(res);
  };

  const backToPhone = () => {
    setStep('phone');
    setCode('');
    setPassword('');
  };

  const passwordField = (isNew: boolean) => (
    <Field
      label={isNew ? m.auth.newPassword : m.auth.password}
      hint={isNew ? m.auth.passwordHint : undefined}
    >
      <View>
        <Input
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoComplete={isNew ? 'new-password' : 'current-password'}
          textContentType={isNew ? 'newPassword' : 'password'}
          placeholder={isNew ? m.auth.newPasswordPlaceholder : m.auth.passwordPlaceholder}
          maxLength={100}
          style={{ paddingRight: 70 }}
        />
        <Pressable
          onPress={() => setShowPassword((v) => !v)}
          style={{
            position: 'absolute',
            right: 0,
            top: 0,
            bottom: 0,
            minWidth: 64,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: colors.primary, fontWeight: '600' }}>
            {showPassword ? m.auth.hidePassword : m.auth.showPassword}
          </Text>
        </Pressable>
      </View>
    </Field>
  );

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: colors.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 20 }}>R</Text>
          </View>
          <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text }}>
            {m.common.appName}
          </Text>
        </View>
        <Button
          size="sm"
          variant="outline"
          title={locale === 'bn' ? 'English' : 'বাংলা'}
          onPress={() => setLocale(locale === 'bn' ? 'en' : 'bn')}
        />
      </View>

      <View style={{ marginTop: 24, gap: 6 }}>
        <Text style={{ fontSize: 26, fontWeight: '800', color: colors.text, lineHeight: 34 }}>
          {title ?? m.auth.title}
        </Text>
        <Muted>{subtitle ?? m.auth.subtitle}</Muted>
      </View>

      {step === 'phone' ? (
        <View style={{ gap: 14, marginTop: 8 }}>
          <Field label={byEmail ? m.auth.email : m.auth.phone}>
            <Input
              key={byEmail ? 'email' : 'phone'}
              value={phone}
              onChangeText={setPhone}
              keyboardType={byEmail ? 'email-address' : 'phone-pad'}
              autoComplete="username"
              textContentType="username"
              autoCapitalize="none"
              placeholder={byEmail ? m.auth.emailPlaceholder : '01XXXXXXXXX'}
              maxLength={byEmail ? 100 : 14}
              autoFocus
            />
          </Field>
          {!byEmail && phone.length >= 11 && !normalized ? (
            <Muted>{m.auth.invalidPhone}</Muted>
          ) : null}
          <Button
            size="lg"
            title={m.auth.continue}
            disabled={byEmail ? !phone.includes('@') : !normalized}
            busy={action.busy}
            onPress={() => void start()}
          />
          <Button
            variant="ghost"
            title={`${byEmail ? m.auth.phone : m.auth.email} →`}
            onPress={() => {
              setByEmail((v) => !v);
              setPhone('');
            }}
          />
        </View>
      ) : step === 'password' ? (
        <View style={{ gap: 14, marginTop: 8 }}>
          <Muted>{f(m.auth.welcomeBack, { phone })}</Muted>
          {passwordField(false)}
          <Button
            size="lg"
            title={m.auth.login}
            disabled={!password}
            busy={action.busy}
            onPress={() => void login()}
          />
          <Button
            variant="ghost"
            title={m.auth.forgotPassword}
            onPress={() => void sendCode('reset')}
          />
          <Button variant="ghost" title={m.auth.changeNumber} onPress={backToPhone} />
        </View>
      ) : (
        <View style={{ gap: 14, marginTop: 8 }}>
          <Muted>
            {f(
              codeMode === 'new'
                ? m.auth.newAccount
                : codeMode === 'first'
                  ? m.auth.firstPassword
                  : m.auth.resetPassword,
              { phone: sentTo ?? phone },
            )}
          </Muted>
          {devCode ? <Banner tone="warning">{f(m.auth.devCode, { code: devCode })}</Banner> : null}
          <Field label={m.auth.code}>
            <Input
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              placeholder="••••"
              maxLength={6}
              autoFocus
            />
          </Field>
          {codeMode === 'new' ? (
            <Field label={`${m.auth.name} (${m.common.optional})`}>
              <Input value={name} onChangeText={setName} placeholder={m.auth.namePlaceholder} />
            </Field>
          ) : null}
          {passwordField(true)}
          {password && !isValidPassword(password) ? (
            <Muted>{f(m.auth.passwordTooShort, { min: PASSWORD_MIN })}</Muted>
          ) : null}
          <Button
            size="lg"
            title={codeMode === 'new' ? m.auth.createAccount : m.auth.savePassword}
            disabled={code.length < 4 || !isValidPassword(password)}
            busy={action.busy}
            onPress={() => void verify()}
          />
          <Button variant="ghost" title={m.auth.changeNumber} onPress={backToPhone} />
        </View>
      )}
      {action.error ? <Banner tone="danger">{errorText(action.error)}</Banner> : null}
    </Screen>
  );
}
