'use client';

import { Car, House, LifeBuoy, Route, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { AppShell } from './app-shell';
import { PartnerGate } from './partner-context';

export function PartnerShell({ title, children }: { title?: string; children: ReactNode }) {
  const t = useTranslations('partner');
  const nav = [
    { label: t('home'), href: '/', icon: House },
    { label: t('trips'), href: '/trips', icon: Route },
    { label: t('wallet'), href: '/wallet', icon: Wallet },
    { label: t('vehicles'), href: '/vehicles', icon: Car },
    { label: t('support'), href: '/support', icon: LifeBuoy },
  ];
  return (
    <PartnerGate>
      <AppShell title={title ?? t('title')} nav={nav}>
        {children}
      </AppShell>
    </PartnerGate>
  );
}
