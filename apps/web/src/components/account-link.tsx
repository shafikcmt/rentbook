'use client';

import { useAuth } from '@rentbook/ui/client';
import { CircleUserRound, ListChecks } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

/** "My trips" when logged in, "Log in" otherwise. */
export function AccountLink() {
  const t = useTranslations();
  const { me, loading } = useAuth();
  if (loading) return <span className="inline-block h-9 w-20" />;
  return me ? (
    <Link
      href="/trips"
      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-secondary px-3 text-sm font-medium text-secondary-foreground"
    >
      <ListChecks className="size-4" />
      {t('trip.myTrips')}
    </Link>
  ) : (
    <Link
      href="/login"
      className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium hover:bg-muted"
    >
      <CircleUserRound className="size-4" />
      {t('common.login')}
    </Link>
  );
}
