import { BadRequestException, Logger } from '@nestjs/common';
import type { SocialProvider } from '@rentbook/types';

/** Who the Google / Facebook token belongs to. */
export interface SocialProfile {
  id: string;
  name: string;
  /** Lower-case; only when the provider says it is verified */
  email: string | null;
}

/** Short-lived token that carries a not-yet-linked social login to the phone step. */
export interface SocialPayload {
  typ: 'social';
  prov: SocialProvider;
  sid: string;
  name: string;
  email: string | null;
}

const log = new Logger('SocialLogin');

async function getJson(url: string): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch (e) {
    log.warn(`Request failed: ${(e as Error).message}`);
    return null;
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** Checks a Google Identity Services ID token (the "credential" from the Google button). */
export async function verifyGoogle(idToken: string, clientId: string): Promise<SocialProfile> {
  if (!clientId) throw new BadRequestException('SOCIAL_OFF');
  const info = await getJson(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
  );
  if (!info || info.aud !== clientId || !str(info.sub)) {
    throw new BadRequestException('SOCIAL_FAILED');
  }
  const verified = info.email_verified === true || info.email_verified === 'true';
  return {
    id: str(info.sub),
    name: str(info.name),
    email: verified && str(info.email) ? str(info.email).toLowerCase() : null,
  };
}

/** Checks a Facebook user access token belongs to our app, then reads the profile. */
export async function verifyFacebook(
  accessToken: string,
  appId: string,
  appSecret: string,
): Promise<SocialProfile> {
  if (!appId || !appSecret) throw new BadRequestException('SOCIAL_OFF');
  const token = encodeURIComponent(accessToken);
  const debug = await getJson(
    `https://graph.facebook.com/debug_token?input_token=${token}&access_token=${appId}|${appSecret}`,
  );
  const data = (debug?.data ?? {}) as Record<string, unknown>;
  if (data.is_valid !== true || str(data.app_id) !== appId) {
    throw new BadRequestException('SOCIAL_FAILED');
  }
  const me = await getJson(
    `https://graph.facebook.com/me?fields=id,name,email&access_token=${token}`,
  );
  if (!me || !str(me.id) || str(me.id) !== str(data.user_id)) {
    throw new BadRequestException('SOCIAL_FAILED');
  }
  return {
    id: str(me.id),
    name: str(me.name),
    email: str(me.email) ? str(me.email).toLowerCase() : null,
  };
}

/** "+8801768987779" → "+88017•••••779" */
export function maskPhone(phone: string): string {
  return phone.length > 9
    ? phone.slice(0, 6) + '•'.repeat(phone.length - 9) + phone.slice(-3)
    : phone;
}
