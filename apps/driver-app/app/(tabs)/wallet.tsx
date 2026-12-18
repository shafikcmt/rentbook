import {
  api,
  Banner,
  Button,
  Card,
  colors,
  Field,
  Input,
  Loading,
  Muted,
  Row,
  Screen,
  Sheet,
  Title,
  useAction,
  useApi,
  useErrorText,
  useI18n,
} from '@rentbook/mobile';
import type { WalletDto } from '@rentbook/types';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';
import { useProfile } from '@/profile';

export default function WalletScreen() {
  const { m, f, money, dateTime } = useI18n();
  const errorText = useErrorText();
  const profile = useProfile();
  const { data, error, loading, refreshing, reload } = useApi<WalletDto>('/partner/wallet', {
    interval: 30_000,
  });
  const action = useAction();
  const [open, setOpen] = useState(false);
  const [taka, setTaka] = useState('');
  const [result, setResult] = useState<string | null>(null);

  const pay = async () => {
    const amount = Math.round(Number(taka) * 100);
    const res = await action.run(() =>
      api<{ url: string }>('/partner/wallet/pay', { body: { amount, returnTo: 'app' } }),
    );
    if (!res) return;
    setOpen(false);
    const out = await WebBrowser.openAuthSessionAsync(res.url, 'rentbook-partner://');
    if (out.type === 'success') setResult(new URL(out.url).searchParams.get('payment'));
    await reload();
    await profile.reload();
  };

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void reload()} />}
    >
      <Title>{m.partner.wallet}</Title>
      {result === 'success' ? <Banner tone="success">{m.partner.paySuccess}</Banner> : null}
      {result === 'cancelled' ? <Banner tone="warning">{m.partner.payCancelled}</Banner> : null}
      {result === 'failed' ? <Banner tone="danger">{m.partner.payFailed}</Banner> : null}
      {loading ? <Loading /> : null}
      {error ? <Banner tone="danger">{errorText(error)}</Banner> : null}
      {data ? (
        <>
          <Card>
            <Muted>{m.partner.walletBalance}</Muted>
            <Text
              style={{
                fontSize: 32,
                fontWeight: '800',
                color: data.balance < 0 ? colors.danger : colors.text,
              }}
            >
              {money(data.balance)}
            </Text>
            <Row label={m.partner.due} value={money(data.due)} />
            <Row label={m.partner.dueLimit} value={money(data.negativeLimit)} />
            {data.isBlocked ? <Banner tone="danger">{m.partner.blockedWarning}</Banner> : null}
            <Button
              size="lg"
              variant="bkash"
              title={m.partner.payDues}
              onPress={() => {
                setTaka(String(Math.max(10, Math.ceil(data.due / 100))));
                setOpen(true);
              }}
            />
            <Muted style={{ fontSize: 12 }}>{m.partner.walletHow}</Muted>
          </Card>
          <Text style={{ fontSize: 17, fontWeight: '700' }}>{m.partner.transactions}</Text>
          {data.transactions.map((tx) => (
            <Card key={tx.id} style={{ padding: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '600' }}>
                    {m.partner.tx[tx.type]}
                    {tx.status === 'PENDING'
                      ? ` · ${m.partner.txPending}`
                      : tx.status === 'FAILED'
                        ? ` · ${m.partner.txFailed}`
                        : ''}
                  </Text>
                  <Muted style={{ fontSize: 12 }}>
                    {tx.tripCode ? `${tx.tripCode} · ` : ''}
                    {dateTime(tx.createdAt)}
                  </Muted>
                </View>
                <Text
                  style={{
                    fontWeight: '800',
                    color: tx.amount < 0 ? colors.danger : colors.primaryDark,
                  }}
                >
                  {tx.amount > 0 ? '+' : ''}
                  {money(tx.amount)}
                </Text>
              </View>
            </Card>
          ))}
        </>
      ) : null}

      <Sheet open={open} onClose={() => setOpen(false)} title={m.partner.payTitle}>
        <Field label={m.partner.payAmount}>
          <Input value={taka} onChangeText={setTaka} keyboardType="number-pad" maxLength={6} />
        </Field>
        <Muted>{m.partner.payHint}</Muted>
        {action.error ? <Banner tone="danger">{errorText(action.error)}</Banner> : null}
        <Button
          size="lg"
          variant="bkash"
          title={f(m.trip.payNow, { amount: money(Math.round(Number(taka) * 100) || 0) })}
          disabled={!(Number(taka) >= 10)}
          busy={action.busy}
          onPress={() => void pay()}
        />
      </Sheet>
    </Screen>
  );
}
