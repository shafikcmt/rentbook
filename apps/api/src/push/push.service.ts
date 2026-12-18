import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

export interface PushMessage {
  title: string;
  body: string;
  /** Opened by the app on tap, e.g. { tripId } */
  data?: Record<string, string>;
}

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const TOKEN_RE = /^(Expo|Exponent)PushToken\[[\w-]+\]$/;

/**
 * Push notifications through Expo's push service (free, works for Android and iOS builds).
 * Set EXPO_ACCESS_TOKEN only if "enhanced push security" is turned on in the Expo account.
 * Failures are logged and never break the request that triggered them.
 */
@Injectable()
export class PushService {
  private readonly log = new Logger(PushService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  isValidToken(token: string) {
    return TOKEN_RE.test(token);
  }

  async register(userId: string, token: string, app: string, platform?: string) {
    await this.prisma.pushToken.upsert({
      where: { token },
      create: { token, userId, app, platform },
      update: { userId, app, platform },
    });
  }

  async unregister(userId: string, token: string) {
    await this.prisma.pushToken.deleteMany({ where: { token, userId } });
  }

  /** Send to every device of these users (optionally only one app). */
  async toUsers(userIds: string[], msg: PushMessage, app?: 'customer' | 'driver') {
    if (!userIds.length) return;
    const tokens = await this.prisma.pushToken.findMany({
      where: { userId: { in: userIds }, ...(app ? { app } : {}) },
      select: { token: true },
    });
    await this.send(
      tokens.map((t) => t.token),
      msg,
    );
  }

  private async send(tokens: string[], msg: PushMessage) {
    if (!tokens.length) return;
    const accessToken = this.config.get<string>('EXPO_ACCESS_TOKEN');
    try {
      // Expo accepts up to 100 messages per request.
      for (let i = 0; i < tokens.length; i += 100) {
        const batch = tokens.slice(i, i + 100).map((to) => ({
          to,
          title: msg.title,
          body: msg.body,
          data: msg.data ?? {},
          sound: 'default',
          priority: 'high',
          channelId: 'trips',
        }));
        const res = await fetch(EXPO_PUSH_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify(batch),
          signal: AbortSignal.timeout(10_000),
        });
        const json = (await res.json().catch(() => null)) as {
          data?: { status: string; details?: { error?: string } }[];
        } | null;
        // Forget devices that uninstalled the app.
        const gone = (json?.data ?? [])
          .map((r, idx) => (r.details?.error === 'DeviceNotRegistered' ? batch[idx].to : null))
          .filter((t): t is string => !!t);
        if (gone.length) await this.prisma.pushToken.deleteMany({ where: { token: { in: gone } } });
      }
    } catch (error) {
      this.log.warn(`Push failed: ${(error as Error).message}`);
    }
  }
}
