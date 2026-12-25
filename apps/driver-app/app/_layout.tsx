import '@/setup';
import {
  AuthProvider,
  Banner,
  Button,
  Hotline,
  config,
  I18nProvider,
  Loading,
  LoginScreen,
  Muted,
  onNotificationTap,
  registerForPush,
  Screen,
  Title,
  useAuth,
  useErrorText,
  useI18n,
} from '@rentbook/mobile';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProfileProvider, useProfile } from '@/profile';

/** Not a partner yet, or waiting for approval: sign-up with papers happens on the website. */
function NotReady() {
  const { m, f, locale } = useI18n();
  const { me, signOut } = useAuth();
  const profile = useProfile();
  const p = profile.data;
  const applied = !!p?.vehicles.length;
  const rejected = p?.rejectReason;
  return (
    <Screen>
      <Title sub={applied ? m.partner.pending.body : m.driver.signupBody}>
        {rejected
          ? m.partner.pending.rejectedTitle
          : applied
            ? m.partner.pending.title
            : m.driver.signupTitle}
      </Title>
      {rejected ? (
        <Banner tone="danger">{f(m.partner.pending.rejectedBody, { reason: rejected })}</Banner>
      ) : null}
      {!applied || rejected ? (
        <Button
          size="lg"
          title={rejected ? m.partner.pending.fix : m.driver.openSignup}
          onPress={() => void WebBrowser.openBrowserAsync(`${config().partnerUrl}/${locale}/apply`)}
        />
      ) : null}
      <Button
        variant="outline"
        title={m.driver.checkAgain}
        busy={profile.refreshing}
        onPress={() => void profile.reload()}
      />
      {me ? <Muted>{f(m.auth.loggedInAs, { phone: me.phone.replace(/^\+88/, '') })}</Muted> : null}
      <Button
        variant="outline"
        title={`← ${m.auth.switchAccount}`}
        onPress={() => void signOut()}
      />
      <Hotline audience="partner" />
    </Screen>
  );
}

function PartnerGate() {
  const profile = useProfile();
  const errorText = useErrorText();
  const { m } = useI18n();
  const router = useRouter();
  const ready =
    profile.data?.me.status === 'ACTIVE' &&
    profile.data.me.roles.some((r) => r === 'OWNER' || r === 'DRIVER');

  useEffect(() => {
    if (!ready) return;
    void registerForPush();
    return onNotificationTap((data) => {
      if (data.tripId) router.push(`/trips/${data.tripId}`);
      else if (data.requestId) router.push('/');
      else if (data.ticketId) router.push('/support');
    });
  }, [ready, router]);

  if (profile.loading) return <Loading />;
  if (profile.error && !profile.data) {
    return (
      <Screen>
        <Banner
          tone="danger"
          action={<Button title={m.common.retry} onPress={() => void profile.reload()} />}
        >
          {errorText(profile.error)}
        </Banner>
      </Screen>
    );
  }
  if (!ready) return <NotReady />;
  return <Stack screenOptions={{ headerShown: false }} />;
}

function Gate() {
  const { me, loading } = useAuth();
  const { m } = useI18n();
  if (loading) return <Loading />;
  if (!me)
    return <LoginScreen title={m.partner.title} subtitle={m.auth.subtitle} audience="partner" />;
  return (
    <ProfileProvider>
      <PartnerGate />
    </ProfileProvider>
  );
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
