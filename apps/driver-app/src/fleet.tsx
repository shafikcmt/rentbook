import { Button, Card, Muted, useI18n } from '@rentbook/mobile';
import { Linking, Text, View } from 'react-native';

/** Driver who drives an owner's vehicle: who the owner is and that money goes through them. */
export function FleetDriverCard({ owner }: { owner: { name: string; phone: string } }) {
  const { m, f } = useI18n();
  const local = owner.phone.replace('+88', '');
  return (
    <Card>
      <Text style={{ fontSize: 17, fontWeight: '700' }}>
        👥 {f(m.fleet.drivesFor, { name: owner.name })}
      </Text>
      <Muted>{m.fleet.drivesForBody}</Muted>
      <View>
        <Button
          variant="outline"
          title={`📞 ${m.fleet.callOwner} · ${local}`}
          onPress={() => void Linking.openURL(`tel:${local}`)}
        />
      </View>
    </Card>
  );
}
