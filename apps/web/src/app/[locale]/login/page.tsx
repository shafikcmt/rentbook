'use client';

import { LoadingBlock } from '@rentbook/ui';
import { useAuth } from '@rentbook/ui/client';
import { useEffect } from 'react';
import { RequireLogin } from '@/components/require-login';
import { SiteHeaderClientless } from '@/components/simple-header';
import { useRouter } from '@/i18n/navigation';

export default function LoginPage() {
  const { me } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (me) router.replace('/trips');
  }, [me, router]);
  return (
    <div className="min-h-dvh bg-muted/40">
      <SiteHeaderClientless />
      {me ? <LoadingBlock /> : <RequireLogin>{null}</RequireLogin>}
    </div>
  );
}
