import {
  api,
  Button,
  Card,
  colors,
  config,
  EmergencyContactCard,
  Field,
  Input,
  Muted,
  Screen,
  Segmented,
  Title,
  unregisterPush,
  useAction,
  useAuth,
  useI18n,
} from '@rentbook/mobile';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Share, Text, View } from 'react-native';

export default function AccountScreen() {
  const { m, f, money, locale, setLocale } = useI18n();
  const { me, signOut, reload } = useAuth();
  const router = useRouter();
  const [name, setName] = useState(me?.name ?? '');
  const [copied, setCopied] = useState(false);
  const save = useAction();
  if (!me) return null;
  const code = me.referralCode ?? '';
  const amount = money(me.referralDiscount);
  const link = `${config().webUrl}/${locale}?ref=${code}`;

  return (
    <Screen>
      <Title sub={me.phone.replace('+88', '')}>{m.account.title}</Title>
      {me.firstRideDiscount > 0 ? (
        <Card style={{ backgroundColor: colors.successSoft, borderColor: colors.successSoft }}>
          <Text style={{ color: colors.successText, fontWeight: '700' }}>
            🎁 {f(m.account.discountReady, { amount: money(me.firstRideDiscount) })}
          </Text>
        </Card>
      ) : null}

      <Card>
        <Field label={m.auth.name}>
          <Input value={name} onChangeText={setName} maxLength={60} />
        </Field>
        <Button
          title={m.common.save}
          busy={save.busy}
          disabled={name.trim().length < 2 || name === me.name}
          onPress={async () => {
            const ok = await save.run(() => api('/auth/me', { method: 'PATCH', body: { name } }));
            if (ok) await reload();
          }}
        />
      </Card>

      <EmergencyContactCard me={me} onSaved={() => void reload()} />

      {code ? (
        <Card>
          <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
            {m.account.referralTitle}
          </Text>
          <Muted>{f(m.account.referralBody, { amount })}</Muted>
          <View
            style={{
              backgroundColor: colors.background,
              borderRadius: 14,
              padding: 14,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Text style={{ fontSize: 24, fontWeight: '800', letterSpacing: 3 }}>{code}</Text>
            <Button
              size="sm"
              variant="outline"
              title={copied ? m.common.copied : m.common.copy}
              onPress={async () => {
                await Clipboard.setStringAsync(code);
                setCopied(true);
              }}
            />
          </View>
          <Button
            variant="secondary"
            title={m.common.share}
            onPress={() =>
              void Share.share({ message: f(m.account.shareText, { code, amount, url: link }) })
            }
          />
        </Card>
      ) : null}

      <Card>
        <Field label={m.common.language}>
          <Segmented
            value={locale}
            onChange={setLocale}
            options={[
              { value: 'bn', label: 'বাংলা' },
              { value: 'en', label: 'English' },
            ]}
          />
        </Field>
      </Card>

      <Button
        variant="outline"
        title={`🏢 ${me.business ? me.business.name : m.business.title}`}
        onPress={() => void Linking.openURL(`${config().webUrl}/${locale}/business`)}
      />
      <Button
        variant="outline"
        title={`🛟 ${m.support.title}`}
        onPress={() => router.push('/support')}
      />
      <Button
        variant="ghost"
        title={m.common.privacy}
        onPress={() => void Linking.openURL(`${config().webUrl}/${locale}/privacy`)}
      />
      <Button
        variant="danger"
        title={m.common.logout}
        onPress={async () => {
          await unregisterPush();
          await signOut();
        }}
      />
    </Screen>
  );
}
