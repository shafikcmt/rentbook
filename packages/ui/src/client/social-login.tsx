'use client';

import type { SocialProvider } from '@rentbook/types';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useApi } from './hooks';

/* Minimal types for the two provider SDKs (loaded from their CDNs only when turned on). */
interface GoogleId {
  initialize(opts: { client_id: string; callback: (r: { credential?: string }) => void }): void;
  renderButton(el: HTMLElement, opts: Record<string, string | number>): void;
}
interface FacebookSdk {
  init(opts: { appId: string; version: string; cookie?: boolean; xfbml?: boolean }): void;
  login(
    cb: (r: { authResponse?: { accessToken?: string } | null }) => void,
    opts: { scope: string },
  ): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
    FB?: FacebookSdk;
  }
}

const loaded = new Map<string, Promise<void>>();
function loadScript(src: string): Promise<void> {
  let p = loaded.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(src));
      document.head.appendChild(s);
    });
    loaded.set(src, p);
  }
  return p;
}

/**
 * "Continue with Google / Facebook". Each button shows only when the admin has filled in its
 * ID (Admin → Settings → Google and Facebook login). Calls `onToken` with the provider token.
 */
export function SocialLogin({
  onToken,
  disabled,
}: {
  onToken: (provider: SocialProvider, token: string) => void;
  disabled?: boolean;
}) {
  const t = useTranslations('auth');
  const { data } = useApi<{ google_client_id?: string; fb_login_app_id?: string }>(
    '/settings/public',
  );
  const googleId = data?.google_client_id;
  const fbAppId = data?.fb_login_app_id;
  const googleRef = useRef<HTMLDivElement>(null);
  const onTokenRef = useRef(onToken);
  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);
  const [fbReady, setFbReady] = useState(false);

  useEffect(() => {
    if (!googleId) return;
    let cancelled = false;
    loadScript('https://accounts.google.com/gsi/client')
      .then(() => {
        const el = googleRef.current;
        if (cancelled || !el || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: googleId,
          callback: (r) => r.credential && onTokenRef.current('google', r.credential),
        });
        window.google.accounts.id.renderButton(el, {
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          width: Math.min(el.clientWidth || 320, 400),
          locale: document.documentElement.lang || 'bn',
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [googleId]);

  useEffect(() => {
    if (!fbAppId) return;
    loadScript('https://connect.facebook.net/en_US/sdk.js')
      .then(() => {
        window.FB?.init({ appId: fbAppId, version: 'v21.0', cookie: false, xfbml: false });
        setFbReady(true);
      })
      .catch(() => undefined);
  }, [fbAppId]);

  if (!googleId && !fbAppId) return null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {t('or')}
        <span className="h-px flex-1 bg-border" />
      </div>
      {googleId ? <div ref={googleRef} className="flex min-h-11 justify-center" /> : null}
      {fbAppId ? (
        <button
          type="button"
          disabled={disabled || !fbReady}
          onClick={() =>
            window.FB?.login(
              (r) => {
                const token = r.authResponse?.accessToken;
                if (token) onTokenRef.current('facebook', token);
              },
              { scope: 'public_profile,email' },
            )
          }
          // Facebook brand blue is required by their login button guidelines.
          className="flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#1877F2] px-4 text-sm font-semibold text-white disabled:opacity-60"
        >
          <svg viewBox="0 0 24 24" className="size-5 fill-current" aria-hidden>
            <path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.41 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z" />
          </svg>
          {t('facebook')}
        </button>
      ) : null}
    </div>
  );
}
