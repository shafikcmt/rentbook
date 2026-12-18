'use client';

import { Card, LoadingBlock } from '@rentbook/ui';
import { LoginForm, useAuth } from '@rentbook/ui/client';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { savedReferral, track } from '@/lib/tracking';

/** Shows the OTP login inline when the visitor is not logged in. */
export function RequireLogin({ children }: { children: ReactNode }) {
  const t = useTranslations('auth');
  const { me, loading } = useAuth();
  if (loading) return <LoadingBlock />;
  if (me) return <>{children}</>;
  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <Card className="p-6">
        <h1 className="text-xl font-bold">{t('title')}</h1>
        <p className="mb-5 mt-1 text-sm text-muted-foreground">{t('subtitle')}</p>
        <LoginForm
          askName
          referralCode={savedReferral()}
          onDone={(_me, isNew) => isNew && track('sign_up', { method: 'otp' })}
        />
      </Card>
    </div>
  );
}
