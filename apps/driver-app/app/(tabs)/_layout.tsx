import { colors, useI18n } from '@rentbook/mobile';
import { Tabs } from 'expo-router';
import { Text } from 'react-native';

const icon = (emoji: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;
  };

export default function TabsLayout() {
  const { m } = useI18n();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarStyle: { height: 64, paddingBottom: 8, paddingTop: 6 },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: m.partner.home, tabBarIcon: icon('🏠') }} />
      <Tabs.Screen name="trips" options={{ title: m.partner.trips, tabBarIcon: icon('🧾') }} />
      <Tabs.Screen name="wallet" options={{ title: m.partner.wallet, tabBarIcon: icon('👛') }} />
      <Tabs.Screen name="account" options={{ title: m.driver.account, tabBarIcon: icon('👤') }} />
    </Tabs>
  );
}
