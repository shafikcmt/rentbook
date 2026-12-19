import {
  Badge,
  Button,
  Card,
  config,
  Field,
  Muted,
  Screen,
  Segmented,
  Title,
  unregisterPush,
  useAuth,
  useI18n,
  vehicleEmoji,
} from '@rentbook/mobile';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Text, View } from 'react-native';
import { stopBackgroundLocation } from '@/location';
import { FleetDriverCard } from '@/fleet';
import { useProfile } from '@/profile';

export default function AccountScreen() {
  const { m, locale, setLocale } = useI18n();
  const { signOut } = useAuth();
  const router = useRouter();
  const p = useProfile().data!;
  return (
    <Screen>
      <Title sub={p.me.phone.replace('+88', '')}>{p.me.name}</Title>
      {p.fleetOwner ? <FleetDriverCard owner={p.fleetOwner} /> : null}
      {p.me.roles.includes('OWNER') ? (
        <Button title={`👥 ${m.fleet.open}`} onPress={() => router.push('/fleet')} />
      ) : null}
      <Text style={{ fontSize: 17, fontWeight: '700' }}>{m.partner.vehicles}</Text>
      {p.vehicles.map((v) => (
        <Card key={v.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={{ fontSize: 26 }}>{vehicleEmoji[v.type]}</Text>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontWeight: '700' }}>{v.registrationNumber}</Text>
            <Muted style={{ fontSize: 12 }}>
              {[v.brand, v.model, v.color].filter(Boolean).join(' ')}
            </Muted>
          </View>
          <Badge
            label={m.partner.vehicleStatus[v.status]}
            tone={
              v.status === 'ACTIVE' ? 'primary' : v.status === 'REJECTED' ? 'danger' : 'warning'
            }
          />
        </Card>
      ))}
      {p.fleetOwner ? null : (
        <Button
          variant="outline"
          title={m.driver.manageOnWeb}
          onPress={() =>
            void WebBrowser.openBrowserAsync(`${config().partnerUrl}/${locale}/vehicles`)
          }
        />
      )}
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
        title={`🛟 ${m.support.title}`}
        onPress={() => router.push('/support')}
      />
      <Button
        variant="danger"
        title={m.common.logout}
        onPress={async () => {
          await unregisterPush();
          await stopBackgroundLocation();
          await signOut();
        }}
      />
    </Screen>
  );
}
