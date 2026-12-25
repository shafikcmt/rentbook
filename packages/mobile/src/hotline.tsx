import { Linking, Text, View } from 'react-native';
import { useApi } from './hooks';
import { useI18n } from './i18n';
import { colors } from './theme';
import { Button, Card, Muted } from './ui';

/** "Call us" card with the hotline from Admin → Settings. Hidden until a number is set. */
export function Hotline({ audience }: { audience: 'customer' | 'partner' }) {
  const { m, f, num } = useI18n();
  const { data } = useApi<{ support_phone?: string; whatsapp_phone?: string }>('/settings/public');
  const phone = data?.support_phone;
  const whatsapp = data?.whatsapp_phone;
  if (!phone && !whatsapp) return null;
  // One digit at a time: a number formatter would drop the leading zero.
  const shown = phone?.replace(/\d/g, (d) => num(Number(d)));
  return (
    <Card>
      <View style={{ gap: 2 }}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
          🎧 {m.hotline.title}
        </Text>
        <Muted>{m.hotline[audience]}</Muted>
      </View>
      {phone ? (
        <Button
          title={`📞 ${f(m.hotline.call, { phone: shown ?? phone })}`}
          onPress={() => void Linking.openURL(`tel:${phone}`)}
        />
      ) : null}
      {whatsapp ? (
        <Button
          variant="outline"
          title={`💬 ${m.hotline.whatsapp}`}
          onPress={() => void Linking.openURL(`https://wa.me/88${whatsapp}`)}
        />
      ) : null}
    </Card>
  );
}
