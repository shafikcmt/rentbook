import type { MeDto, PaymentGateway, ShareLinkDto, SosResultDto } from '@rentbook/types';
import { useState } from 'react';
import { Linking, Pressable, Share, Text, View } from 'react-native';
import { api } from './api';
import { useAction } from './hooks';
import { useErrorText, useI18n } from './i18n';
import { colors, radius } from './theme';
import { Banner, Button, Card, Field, Input, Muted, Sheet } from './ui';

/** Red SOS button: call 999, or alert the RentBook team and the emergency contact. */
export function SosButton({ tripId }: { tripId: string }) {
  const { m } = useI18n();
  const errorText = useErrorText();
  const action = useAction();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<SosResultDto | null>(null);
  const alertTeam = async () => {
    const res = await action.run(() => api<SosResultDto>('/safety/sos', { body: { tripId } }));
    if (res) setResult(res);
  };
  return (
    <>
      <Button
        title={`🚨 ${m.safety.sos}`}
        onPress={() => setOpen(true)}
        style={{ flex: 1, backgroundColor: colors.danger }}
      />
      <Sheet open={open} onClose={() => setOpen(false)} title={m.safety.sosTitle}>
        <Muted>{m.safety.sosHint}</Muted>
        <Button
          size="lg"
          title={`📞 ${m.safety.call999}`}
          onPress={() => void Linking.openURL('tel:999')}
          style={{ backgroundColor: colors.danger }}
        />
        {result ? (
          <Banner tone="success" title={m.safety.alerted}>
            {result.contactNotified ? m.safety.contactAlerted : undefined}
          </Banner>
        ) : (
          <Button
            size="lg"
            variant="danger"
            title={m.safety.alertTeam}
            busy={action.busy}
            onPress={() => void alertTeam()}
          />
        )}
        {action.error ? <Banner tone="danger">{errorText(action.error)}</Banner> : null}
      </Sheet>
    </>
  );
}

/** Share a live link to the trip with family through the phone's share sheet. */
export function ShareTripButton({ tripId, shared }: { tripId: string; shared?: boolean }) {
  const { m, f } = useI18n();
  const errorText = useErrorText();
  const action = useAction();
  const share = async () => {
    const link = await action.run(() => api<ShareLinkDto>(`/trips/${tripId}/share`, { body: {} }));
    if (link) {
      await Share.share({ message: f(m.share.message, { url: link.url }) }).catch(() => undefined);
    }
  };
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Button
        variant="outline"
        title={`🔗 ${shared ? m.share.sharing : m.share.button}`}
        busy={action.busy}
        onPress={() => void share()}
      />
      {action.error ? <Banner tone="danger">{errorText(action.error)}</Banner> : null}
    </View>
  );
}

/** Set the trusted person who gets an SMS when SOS is pressed. */
export function EmergencyContactCard({ me, onSaved }: { me: MeDto; onSaved?: () => void }) {
  const { m } = useI18n();
  const errorText = useErrorText();
  const action = useAction();
  const [name, setName] = useState(me.emergencyContact?.name ?? '');
  const [phone, setPhone] = useState(me.emergencyContact?.phone.replace('+88', '') ?? '');
  const [saved, setSaved] = useState(false);
  const save = async (clear = false) => {
    setSaved(false);
    const ok = await action.run(() =>
      api('/safety/contact', {
        method: 'PUT',
        body: clear ? { name: '', phone: '' } : { name, phone },
      }),
    );
    if (ok) {
      if (clear) {
        setName('');
        setPhone('');
      }
      setSaved(true);
      onSaved?.();
    }
  };
  return (
    <Card>
      <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
        🛡️ {m.safety.contactTitle}
      </Text>
      <Muted style={{ fontSize: 13 }}>{m.safety.contactHint}</Muted>
      <Field label={m.safety.contactName}>
        <Input value={name} onChangeText={setName} maxLength={60} />
      </Field>
      <Field label={m.safety.contactPhone}>
        <Input
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="01XXXXXXXXX"
          maxLength={14}
        />
      </Field>
      {saved ? <Banner tone="success">{m.safety.contactSaved}</Banner> : null}
      {action.error ? <Banner tone="danger">{errorText(action.error)}</Banner> : null}
      <Button
        title={m.common.save}
        busy={action.busy}
        disabled={!name.trim() || !phone.trim()}
        onPress={() => void save()}
      />
      {me.emergencyContact ? (
        <Button variant="ghost" title={m.safety.removeContact} onPress={() => void save(true)} />
      ) : null}
    </Card>
  );
}

export const gatewayColor: Record<PaymentGateway, string> = {
  bkash: colors.bkash,
  nagad: '#ec1c24',
  card: '#1d4ed8',
};

/** bKash / Nagad / card tiles. */
export function PayMethodPicker({
  value,
  onChange,
}: {
  value: PaymentGateway;
  onChange: (v: PaymentGateway) => void;
}) {
  const { m } = useI18n();
  const items: Array<{ id: PaymentGateway; icon: string; hint?: string }> = [
    { id: 'bkash', icon: '📱' },
    { id: 'nagad', icon: '💳' },
    { id: 'card', icon: '🏦', hint: m.pay.cardHint },
  ];
  return (
    <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup">
      {items.map((it) => {
        const active = value === it.id;
        return (
          <Pressable
            key={it.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            onPress={() => onChange(it.id)}
            style={{
              flex: 1,
              minHeight: 64,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.md,
              borderWidth: 2,
              borderColor: active ? gatewayColor[it.id] : colors.border,
              backgroundColor: active ? colors.card : colors.background,
              padding: 6,
            }}
          >
            <Text style={{ fontSize: 18 }}>{it.icon}</Text>
            <Text
              style={{
                fontSize: 14,
                fontWeight: '700',
                color: active ? gatewayColor[it.id] : colors.muted,
              }}
            >
              {m.pay[it.id]}
            </Text>
            {it.hint ? <Text style={{ fontSize: 9, color: colors.muted }}>{it.hint}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
