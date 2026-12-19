import {
  api,
  Banner,
  Button,
  Card,
  colors,
  Field,
  Input,
  Loading,
  gatewayColor,
  Muted,
  PayMethodPicker,
  Row,
  Screen,
  Segmented,
  Sheet,
  Title,
  useAction,
  useApi,
  useErrorText,
  useI18n,
} from '@rentbook/mobile';
import {
  canRequestPayout,
  MIN_PAYOUT,
  type EarningsReportDto,
  type PaymentGateway,
  type PayoutDto,
  type WalletDto,
} from '@rentbook/types';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';
import { FleetDriverCard } from '@/fleet';
import { useProfile } from '@/profile';

type Period = EarningsReportDto['period'];

function EarningsCard() {
  const { m, money, num } = useI18n();
  const [period, setPeriod] = useState<Period>('week');
  const { data } = useApi<EarningsReportDto>(`/partner/reports?period=${period}`);
  return (
    <Card>
      <Text style={{ fontSize: 17, fontWeight: '700' }}>📊 {m.reports.title}</Text>
      <Segmented
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'today', label: m.reports.today },
          { value: 'week', label: m.reports.week },
          { value: 'month', label: m.reports.month },
        ]}
      />
      {data ? (
        data.trips ? (
          <>
            <Text style={{ fontSize: 28, fontWeight: '800', color: colors.primaryDark }}>
              {money(data.net)}
            </Text>
            <Muted style={{ fontSize: 12 }}>{m.reports.net}</Muted>
            <Row label={m.reports.trips} value={num(data.trips)} />
            <Row label={m.reports.gross} value={money(data.gross)} />
            <Row label={m.reports.commission} value={`−${money(data.commission)}`} />
            <Row
              label={`${m.reports.cash} / ${m.reports.online}`}
              value={`${num(data.cashTrips)} / ${num(data.onlineTrips)}`}
            />
          </>
        ) : (
          <Muted>{m.reports.none}</Muted>
        )
      ) : (
        <Loading />
      )}
    </Card>
  );
}

function PayoutsCard({ wallet, onChange }: { wallet: WalletDto; onChange: () => void }) {
  const { m, f, money, dateTime } = useI18n();
  const errorText = useErrorText();
  const { me } = useProfile().data!;
  const list = useApi<PayoutDto[]>('/partner/payouts');
  const action = useAction();
  const [open, setOpen] = useState(false);
  const [taka, setTaka] = useState('');
  const [method, setMethod] = useState<'bkash' | 'nagad'>('bkash');
  const [account, setAccount] = useState(me.phone.replace('+88', ''));
  const [done, setDone] = useState(false);
  const amount = Math.round(Number(taka) * 100) || 0;
  const can = canRequestPayout(amount, wallet.balance, wallet.pendingPayouts);

  const request = async () => {
    const ok = await action.run(() =>
      api('/partner/payouts', { body: { amount, method, account: account.trim() } }),
    );
    if (!ok) return;
    setOpen(false);
    setDone(true);
    await list.reload();
    onChange();
  };

  return (
    <Card>
      <Text style={{ fontSize: 17, fontWeight: '700' }}>💸 {m.payouts.title}</Text>
      <Muted style={{ fontSize: 12 }}>{m.payouts.hint}</Muted>
      <Row strong label={m.payouts.available} value={money(wallet.available)} />
      {wallet.pendingPayouts ? (
        <Row label={m.payouts.pending} value={money(wallet.pendingPayouts)} />
      ) : null}
      {done ? <Banner tone="success">{m.payouts.requested}</Banner> : null}
      {wallet.available >= MIN_PAYOUT ? (
        <Button
          title={m.payouts.request}
          onPress={() => {
            setTaka(String(Math.floor(wallet.available / 100)));
            setOpen(true);
          }}
        />
      ) : (
        <Muted style={{ fontSize: 12 }}>
          {m.payouts.nothing} {f(m.payouts.min, { amount: money(MIN_PAYOUT) })}
        </Muted>
      )}
      {list.data?.length ? (
        <View style={{ gap: 6 }}>
          <Muted style={{ fontSize: 12 }}>{m.payouts.history}</Muted>
          {list.data.slice(0, 5).map((p) => (
            <View
              key={p.id}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '600' }}>
                  {money(p.amount)} · {m.payouts.status[p.status]}
                </Text>
                <Muted style={{ fontSize: 12 }}>
                  {p.method ? m.pay[p.method as PaymentGateway] : ''} {p.account ?? ''} ·{' '}
                  {dateTime(p.createdAt)}
                </Muted>
              </View>
              {p.status === 'PENDING' ? (
                <Button
                  size="sm"
                  variant="ghost"
                  title={m.payouts.cancel}
                  onPress={async () => {
                    const ok = await action.run(() =>
                      api(`/partner/payouts/${p.id}/cancel`, { body: {} }),
                    );
                    if (ok) {
                      await list.reload();
                      onChange();
                    }
                  }}
                />
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      <Sheet open={open} onClose={() => setOpen(false)} title={m.payouts.title}>
        <Field label={m.payouts.amount}>
          <Input value={taka} onChangeText={setTaka} keyboardType="number-pad" maxLength={6} />
        </Field>
        <Muted style={{ fontSize: 12 }}>
          {f(m.payouts.min, { amount: money(MIN_PAYOUT) })} · {m.payouts.available}{' '}
          {money(wallet.available)}
        </Muted>
        <Field label={m.payouts.method}>
          <Segmented
            value={method}
            onChange={setMethod}
            options={[
              { value: 'bkash', label: m.pay.bkash },
              { value: 'nagad', label: m.pay.nagad },
            ]}
          />
        </Field>
        <Field label={m.payouts.account}>
          <Input
            value={account}
            onChangeText={setAccount}
            keyboardType="phone-pad"
            maxLength={14}
            placeholder="01XXXXXXXXX"
          />
        </Field>
        {action.error ? <Banner tone="danger">{errorText(action.error)}</Banner> : null}
        <Button
          size="lg"
          title={m.payouts.request}
          disabled={!can}
          busy={action.busy}
          onPress={() => void request()}
        />
      </Sheet>
    </Card>
  );
}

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
  const [method, setMethod] = useState<PaymentGateway>('bkash');

  const pay = async () => {
    const amount = Math.round(Number(taka) * 100);
    const res = await action.run(() =>
      api<{ url: string }>('/partner/wallet/pay', { body: { amount, returnTo: 'app', method } }),
    );
    if (!res) return;
    setOpen(false);
    const out = await WebBrowser.openAuthSessionAsync(res.url, 'rentbook-partner://');
    if (out.type === 'success') setResult(new URL(out.url).searchParams.get('payment'));
    await reload();
    await profile.reload();
  };

  const owner = profile.data?.fleetOwner;
  if (owner) {
    // Fleet drivers: the owner's wallet pays commission and receives online earnings.
    return (
      <Screen>
        <Title>{m.partner.wallet}</Title>
        <FleetDriverCard owner={owner} />
        <EarningsCard />
      </Screen>
    );
  }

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
          <PayoutsCard
            wallet={data}
            onChange={() => {
              void reload();
              void profile.reload();
            }}
          />
          <EarningsCard />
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
        <PayMethodPicker value={method} onChange={setMethod} />
        {action.error ? <Banner tone="danger">{errorText(action.error)}</Banner> : null}
        <Button
          size="lg"
          style={{ backgroundColor: gatewayColor[method] }}
          title={f(m.pay.payWith, {
            amount: money(Math.round(Number(taka) * 100) || 0),
            method: m.pay[method],
          })}
          disabled={!(Number(taka) >= 10)}
          busy={action.busy}
          onPress={() => void pay()}
        />
      </Sheet>
    </Screen>
  );
}
