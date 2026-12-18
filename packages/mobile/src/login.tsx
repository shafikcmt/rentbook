import {
  normalizeBdPhone,
  type AuthTokens,
  type MeDto,
  type OtpRequestResult,
} from '@rentbook/types';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { api } from './api';
import { useAuth } from './auth';
import { useAction } from './hooks';
import { useErrorText, useI18n } from './i18n';
import { colors } from './theme';
import { Banner, Button, Field, Input, Muted, Screen } from './ui';

/** Phone + OTP login. One account for the website and both apps. */
export function LoginScreen({ title, subtitle }: { title?: string; subtitle?: string }) {
  const { m, f, locale, setLocale } = useI18n();
  const { signIn } = useAuth();
  const errorText = useErrorText();
  const action = useAction();
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [devCode, setDevCode] = useState<string | null>(null);
  const normalized = normalizeBdPhone(phone);

  const send = async () => {
    if (!normalized) return;
    const res = await action.run(() =>
      api<OtpRequestResult>('/auth/otp/request', { body: { phone: normalized } }),
    );
    if (res) {
      setDevCode(res.devCode ?? null);
      setStep('code');
    }
  };

  const verify = async () => {
    const res = await action.run(() =>
      api<AuthTokens & { me: MeDto; isNew: boolean }>('/auth/otp/verify', {
        body: { phone: normalized, code, name: name.trim() || undefined },
      }),
    );
    if (res) await signIn(res);
  };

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
          <Field label={m.auth.phone}>
            <Input
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="01XXXXXXXXX"
              maxLength={14}
              autoFocus
            />
          </Field>
          {phone.length >= 11 && !normalized ? <Muted>{m.auth.invalidPhone}</Muted> : null}
          <Button
            size="lg"
            title={m.auth.sendCode}
            disabled={!normalized}
            busy={action.busy}
            onPress={() => void send()}
          />
        </View>
      ) : (
        <View style={{ gap: 14, marginTop: 8 }}>
          <Muted>{f(m.auth.codeSentTo, { phone })}</Muted>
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
          <Field label={`${m.auth.name} (${m.common.optional})`}>
            <Input value={name} onChangeText={setName} placeholder={m.auth.namePlaceholder} />
          </Field>
          <Button
            size="lg"
            title={m.auth.verify}
            disabled={code.length < 4}
            busy={action.busy}
            onPress={() => void verify()}
          />
          <Button variant="ghost" title={m.auth.changeNumber} onPress={() => setStep('phone')} />
        </View>
      )}
      {action.error ? <Banner tone="danger">{errorText(action.error)}</Banner> : null}
    </Screen>
  );
}
