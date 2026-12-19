import {
  api,
  Badge,
  config,
  Banner,
  Button,
  Card,
  colors,
  Field,
  Input,
  Loading,
  Muted,
  Screen,
  Sheet,
  Title,
  useAction,
  useApi,
  useErrorText,
  useI18n,
  vehicleEmoji,
} from '@rentbook/mobile';
import {
  localBdPhone,
  partnerLoginLink,
  whatsappLink,
  type FleetDto,
  type FleetStatDto,
  type VehicleDto,
} from '@rentbook/types';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, RefreshControl, Share, Text, View } from 'react-native';
import { useProfile } from '@/profile';

function Stats({ today, month }: { today: FleetStatDto; month: FleetStatDto }) {
  const { m, f, money, num } = useI18n();
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      {[
        { label: m.fleet.today, s: today },
        { label: m.fleet.month, s: month },
      ].map(({ label, s }) => (
        <View key={label} style={{ flex: 1 }}>
          <Muted style={{ fontSize: 12 }}>{label}</Muted>
          <Text style={{ fontSize: 16, fontWeight: '700' }}>{money(s.earnings)}</Text>
          <Muted style={{ fontSize: 12 }}>{f(m.fleet.trips, { count: num(s.trips) })}</Muted>
        </View>
      ))}
    </View>
  );
}

/** Owner's fleet: who drives which vehicle, earnings per vehicle and driver, add drivers. */
export default function FleetScreen() {
  const { m, f, locale } = useI18n();
  const router = useRouter();
  const owner = useProfile().data?.me.name ?? '';
  const [sharing, setSharing] = useState<{ name: string; phone: string } | null>(null);
  const shareText = sharing
    ? f(m.invite.fleetMessage, {
        name: sharing.name,
        owner,
        phone: localBdPhone(sharing.phone),
        link: partnerLoginLink(config().partnerUrl, locale, sharing.phone),
      })
    : '';
  const errorText = useErrorText();
  const fleet = useApi<FleetDto>('/partner/fleet', { interval: 30_000 });
  const action = useAction();
  const [assigning, setAssigning] = useState<VehicleDto | null>(null);
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', phone: '', licenseNumber: '' });

  const run = async (fn: () => Promise<FleetDto>) => {
    const res = await action.run(fn);
    if (res) fleet.setData(res);
    return res;
  };
  const assign = async (vehicleId: string, driverId: string | null) => {
    const res = await run(() =>
      api<FleetDto>(`/partner/fleet/vehicles/${vehicleId}/driver`, { body: { driverId } }),
    );
    if (res) setAssigning(null);
  };
  const invite = async () => {
    const res = await run(() =>
      api<FleetDto>('/partner/fleet/drivers', {
        body: {
          name: form.name.trim(),
          phone: form.phone.trim(),
          licenseNumber: form.licenseNumber.trim(),
        },
      }),
    );
    if (res) {
      setInviting(false);
      setSharing({ name: form.name.trim(), phone: form.phone.trim() });
      setForm({ name: '', phone: '', licenseNumber: '' });
    }
  };
  const remove = async (id: string) => {
    const res = await run(() =>
      api<FleetDto>(`/partner/fleet/drivers/${id}`, { method: 'DELETE' }),
    );
    if (res) setRemoving(null);
  };

  const data = fleet.data;
  const current = assigning
    ? data?.vehicles.find((v) => v.vehicle.id === assigning.id)?.driver
    : null;

  return (
    <Screen
      refreshControl={
        <RefreshControl refreshing={fleet.refreshing} onRefresh={() => void fleet.reload()} />
      }
    >
      <Button
        variant="ghost"
        title={`← ${m.driver.account}`}
        onPress={() => router.back()}
        style={{ alignSelf: 'flex-start' }}
      />
      <Title sub={m.fleet.intro}>{m.fleet.title}</Title>
      {fleet.loading && !data ? <Loading /> : null}
      {fleet.error && !data ? <Banner tone="danger">{errorText(fleet.error)}</Banner> : null}
      {action.error && !assigning && !inviting ? (
        <Banner tone="danger">{errorText(action.error)}</Banner>
      ) : null}
      {data ? (
        <>
          <Card>
            <Stats today={data.today} month={data.month} />
          </Card>

          <Text style={{ fontSize: 17, fontWeight: '700' }}>{m.fleet.vehicles}</Text>
          {data.vehicles.map(({ vehicle, driver, today, month }) => (
            <Card key={vehicle.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={{ fontSize: 26 }}>{vehicleEmoji[vehicle.type]}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700' }}>{vehicle.registrationNumber}</Text>
                  <Muted style={{ fontSize: 13 }}>
                    {m.fleet.drivers}:{' '}
                    {driver ? driver.name || driver.phone.replace('+88', '') : m.fleet.noDriver}
                  </Muted>
                </View>
              </View>
              <Stats today={today} month={month} />
              <Button
                variant="outline"
                title={m.fleet.change}
                onPress={() => setAssigning(vehicle)}
              />
            </Card>
          ))}

          <Text style={{ fontSize: 17, fontWeight: '700' }}>{m.fleet.drivers}</Text>
          <Button title={`＋ ${m.fleet.addDriver}`} onPress={() => setInviting(true)} />
          {data.drivers.length === 0 ? <Muted>{m.fleet.noDrivers}</Muted> : null}
          {data.drivers.map((d) => {
            const phone = d.phone.replace('+88', '');
            const name = d.isMe ? m.fleet.me : d.name || phone;
            return (
              <Card key={d.id}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontWeight: '700', flex: 1 }}>{name}</Text>
                  {d.status !== 'ACTIVE' ? (
                    <Badge tone="warning" label={m.fleet.waiting} />
                  ) : d.vehicle ? (
                    <Badge
                      tone={d.isOnline ? 'primary' : 'muted'}
                      label={d.isOnline ? m.fleet.online : m.fleet.offline}
                    />
                  ) : null}
                </View>
                <Muted style={{ fontSize: 13 }}>
                  {d.vehicle ? d.vehicle.registrationNumber : m.fleet.noDriver}
                  {d.isMe ? '' : ` · ${phone}`}
                </Muted>
                <Stats today={d.today} month={d.month} />
                {d.isMe ? null : removing === d.id ? (
                  <>
                    <Text style={{ color: colors.danger }}>
                      {f(m.fleet.removeConfirm, { name })}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Button
                        variant="outline"
                        title={m.common.cancel}
                        onPress={() => setRemoving(null)}
                        style={{ flex: 1 }}
                      />
                      <Button
                        variant="danger"
                        title={m.fleet.remove}
                        busy={action.busy}
                        onPress={() => void remove(d.id)}
                        style={{ flex: 1 }}
                      />
                    </View>
                  </>
                ) : (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button
                      variant="outline"
                      title={`📞 ${phone}`}
                      onPress={() => void Linking.openURL(`tel:${phone}`)}
                      style={{ flex: 1 }}
                    />
                    <Button
                      variant="outline"
                      title={m.invite.sendLink}
                      onPress={() => setSharing({ name: d.name, phone: d.phone })}
                    />
                    <Button
                      variant="ghost"
                      title={m.fleet.remove}
                      onPress={() => setRemoving(d.id)}
                    />
                  </View>
                )}
              </Card>
            );
          })}
        </>
      ) : null}

      <Sheet
        open={!!assigning}
        onClose={() => setAssigning(null)}
        title={f(m.fleet.chooseDriver, { reg: assigning?.registrationNumber ?? '' })}
      >
        {[
          ...(data?.drivers ?? []).map((d) => ({
            id: d.id as string | null,
            label: d.isMe ? m.fleet.me : d.name || d.phone.replace('+88', ''),
            hint: d.status !== 'ACTIVE' ? m.fleet.waiting : d.vehicle?.registrationNumber,
          })),
          { id: null, label: m.fleet.nobody, hint: undefined },
        ].map((c) => {
          const selected = (current?.id ?? null) === c.id;
          return (
            <Pressable
              key={c.id ?? 'none'}
              accessibilityRole="button"
              disabled={action.busy}
              onPress={() => assigning && void assign(assigning.id, c.id)}
              style={{
                minHeight: 52,
                justifyContent: 'center',
                paddingHorizontal: 14,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: selected ? colors.primary : colors.border,
                backgroundColor: selected ? colors.primarySoft : colors.card,
              }}
            >
              <Text style={{ fontWeight: '600' }}>
                {selected ? '✓ ' : ''}
                {c.label}
              </Text>
              {c.hint ? <Muted style={{ fontSize: 12 }}>{c.hint}</Muted> : null}
            </Pressable>
          );
        })}
        {action.error && assigning ? (
          <Banner tone="danger">{errorText(action.error)}</Banner>
        ) : null}
      </Sheet>

      <Sheet open={!!sharing} onClose={() => setSharing(null)} title={m.invite.title}>
        <Muted>{f(m.invite.body, { name: sharing?.name ?? '' })}</Muted>
        <Card>
          <Text>{shareText}</Text>
        </Card>
        <Button
          title={`💬 ${m.invite.whatsapp}`}
          onPress={() => sharing && void Linking.openURL(whatsappLink(sharing.phone, shareText))}
        />
        <Button
          variant="outline"
          title={m.invite.share}
          onPress={() => void Share.share({ message: shareText })}
        />
      </Sheet>

      <Sheet open={inviting} onClose={() => setInviting(false)} title={m.fleet.addDriver}>
        <Muted>{m.fleet.addDriverHelp}</Muted>
        <Field label={m.fleet.name}>
          <Input
            value={form.name}
            onChangeText={(name) => setForm({ ...form, name })}
            maxLength={60}
          />
        </Field>
        <Field label={m.fleet.phone}>
          <Input
            value={form.phone}
            onChangeText={(phone) => setForm({ ...form, phone })}
            keyboardType="phone-pad"
            placeholder="01XXXXXXXXX"
            maxLength={14}
          />
        </Field>
        <Field label={m.fleet.licenseNumber}>
          <Input
            value={form.licenseNumber}
            onChangeText={(licenseNumber) => setForm({ ...form, licenseNumber })}
            maxLength={30}
          />
        </Field>
        {action.error && inviting ? <Banner tone="danger">{errorText(action.error)}</Banner> : null}
        <Button
          title={m.fleet.addDriver}
          busy={action.busy}
          disabled={
            form.name.trim().length < 2 ||
            form.phone.trim().length < 11 ||
            form.licenseNumber.trim().length < 4
          }
          onPress={() => void invite()}
        />
      </Sheet>
    </Screen>
  );
}
