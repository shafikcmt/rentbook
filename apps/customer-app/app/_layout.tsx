import '@/setup';
import {
  AuthProvider,
  I18nProvider,
  Loading,
  LoginScreen,
  onNotificationTap,
  registerForPush,
  useAuth,
} from '@rentbook/mobile';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

function Gate() {
  const { me, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!me) return;
    void registerForPush();
    return onNotificationTap((data) => {
      if (data.tripId) router.push(`/trips/${data.tripId}`);
      else if (data.ticketId) router.push('/support');
    });
  }, [me, router]);

  if (loading) return <Loading />;
  if (!me) return <LoginScreen />;
  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <AuthProvider>
          <StatusBar style="dark" />
          <Gate />
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
