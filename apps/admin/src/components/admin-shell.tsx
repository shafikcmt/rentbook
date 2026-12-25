'use client';

import { Card, LoadingBlock } from '@rentbook/ui';
import { LoginForm, useAuth } from '@rentbook/ui/client';
import {
  BarChart3,
  Banknote,
  BanknoteArrowUp,
  Building2,
  LayoutDashboard,
  MapPin,
  MapPinned,
  MessageSquareText,
  Siren,
  LifeBuoy,
  PhoneCall,
  Route,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { AppShell, type NavGroup } from './app-shell';
import { LocaleSwitcher } from './locale-switcher';

export function AdminShell({ title, children }: { title?: string; children: ReactNode }) {
  const t = useTranslations();
  const { me, loading, signOut } = useAuth();
  const nav: NavGroup[] = [
    {
      title: t('admin.navDaily'),
      items: [
        { label: t('admin.dashboard'), href: '/', icon: LayoutDashboard },
        { label: t('admin.trips'), href: '/trips', icon: Route },
        { label: t('admin.approvals'), href: '/approvals', icon: ShieldCheck },
        { label: t('ops.safety'), href: '/safety', icon: Siren },
        { label: t('admin.support'), href: '/support', icon: LifeBuoy },
      ],
    },
    {
      title: t('admin.navPeople'),
      items: [
        { label: t('admin.partners'), href: '/partners', icon: Users },
        { label: t('ops.businesses'), href: '/businesses', icon: Building2 },
        { label: t('admin.leads'), href: '/leads', icon: PhoneCall },
      ],
    },
    {
      title: t('admin.navMoney'),
      items: [
        { label: t('admin.wallets'), href: '/wallets', icon: Wallet },
        { label: t('ops.payouts'), href: '/payouts', icon: BanknoteArrowUp },
        { label: t('admin.fares'), href: '/fares', icon: Banknote },
        { label: t('ops.routes'), href: '/routes', icon: MapPinned },
      ],
    },
    {
      title: t('admin.navSetup'),
      items: [
        { label: t('ops.analytics'), href: '/analytics', icon: BarChart3 },
        { label: t('sms.nav'), href: '/sms', icon: MessageSquareText },
        { label: t('mapApi.nav'), href: '/map', icon: MapPin },
        { label: t('admin.settings'), href: '/settings', icon: Settings },
      ],
    },
  ];

  if (loading) return <LoadingBlock />;
  const isAdmin = me?.roles.some((r) => r === 'SUPER_ADMIN' || r === 'ADMIN');
  if (!me || !isAdmin) {
    return (
      <div className="min-h-dvh bg-muted/40">
        <div className="flex justify-end p-4">
          <LocaleSwitcher />
        </div>
        <div className="mx-auto max-w-md px-4">
          <div className="mb-6 flex items-center gap-2 text-lg font-bold">
            <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground">
              R
            </span>
            {t('admin.title')}
          </div>
          <Card className="p-6">
            {me ? (
              <div className="flex flex-col gap-4">
                <p className="text-sm">{t('admin.adminOnly')}</p>
                <button type="button" onClick={signOut} className="font-medium text-primary">
                  {t('common.logout')}
                </button>
              </div>
            ) : (
              <>
                <h1 className="text-xl font-bold">{t('auth.title')}</h1>
                <p className="mb-5 mt-1 text-sm text-muted-foreground">{t('auth.subtitle')}</p>
                <LoginForm />
              </>
            )}
          </Card>
        </div>
      </div>
    );
  }
  return (
    <AppShell title={title ?? t('admin.title')} nav={nav}>
      {children}
    </AppShell>
  );
}
