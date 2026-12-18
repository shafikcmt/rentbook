import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from './api';
import { config } from './config';
import { storage } from './storage';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const KEY = 'rentbook.pushToken';

/**
 * Ask for notification permission and register this phone with the API.
 * Needs a real device and an EAS project id (app.json → extra.eas.projectId) in builds.
 * Never throws: push is a nice-to-have, the apps also poll.
 */
export async function registerForPush(): Promise<string | null> {
  try {
    if (Platform.OS === 'web' || !Device.isDevice) return null;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('trips', {
        name: 'Trips',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
        vibrationPattern: [0, 250, 250, 250],
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return null;
    const projectId =
      (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas
        ?.projectId ?? Constants.easConfig?.projectId;
    const token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined))
      .data;
    await api('/push/register', { body: { token, app: config().app, platform: Platform.OS } });
    await storage.set(KEY, token);
    return token;
  } catch {
    return null;
  }
}

/** Call before logging out so this phone stops getting the old account's alerts. */
export async function unregisterPush() {
  const token = await storage.get(KEY);
  if (!token) return;
  await api('/push/unregister', { body: { token } }).catch(() => undefined);
  await storage.set(KEY, null);
}

/** Open the right screen when a notification is tapped. */
export function onNotificationTap(handler: (data: Record<string, string>) => void) {
  const sub = Notifications.addNotificationResponseReceivedListener((res) => {
    handler((res.notification.request.content.data ?? {}) as Record<string, string>);
  });
  return () => sub.remove();
}
