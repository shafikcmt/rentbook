'use client';

import type { AdminStatsDto } from '@rentbook/types';
import { Alert, LoadingBlock, StatCard } from '@rentbook/ui';
import { money, number, useApi, useErrorText } from '@rentbook/ui/client';
import {
  Ban,
  Banknote,
  BanknoteArrowUp,
  Building2,
  Flag,
  Siren,
  Car,
  CheckCircle2,
  Inbox,
  LifeBuoy,
  PhoneCall,
  Route,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { AdminShell } from '@/components/admin-shell';
import { Link } from '@/i18n/navigation';

function Dashboard() {
  const t = useTranslations('admin');
  const tOps = useTranslations('ops');
  const locale = useLocale();
  const errorText = useErrorText();
  const { data, error, loading } = useApi<AdminStatsDto>('/admin/stats', { interval: 15_000 });
  if (loading) return <LoadingBlock />;
  if (error || !data) return <Alert variant="danger">{errorText(error)}</Alert>;
  const n = (v: number) => number(v, locale, 0);

  const cards = [
    { label: t('todayTrips'), value: n(data.todayTrips), icon: Inbox, href: '/trips' },
    {
      label: t('openRequests'),
      value: n(data.openRequests),
      icon: Route,
      href: '/trips?status=OPEN',
    },
    {
      label: t('activeTrips'),
      value: n(data.activeTrips),
      icon: Car,
      href: '/trips?status=ACTIVE',
    },
    {
      label: t('todayCompleted'),
      value: n(data.todayCompleted),
      icon: CheckCircle2,
      href: '/trips?status=COMPLETED',
    },
    {
      label: t('todayRevenue'),
      value: money(data.todayCommission, locale),
      icon: Banknote,
      href: '/trips?status=COMPLETED',
    },
    { label: t('onlineDrivers'), value: n(data.onlineDrivers), icon: Car, href: '/partners' },
    {
      label: t('pendingApprovals'),
      value: n(data.pendingPartners + data.pendingVehicles),
      icon: ShieldCheck,
      href: '/approvals',
      alert: data.pendingPartners + data.pendingVehicles > 0,
    },
    {
      label: t('newLeads'),
      value: n(data.newLeads),
      icon: PhoneCall,
      href: '/leads',
      alert: data.newLeads > 0,
    },
    {
      label: t('openTickets'),
      value: n(data.openTickets),
      icon: LifeBuoy,
      href: '/support',
      alert: data.openTickets > 0,
    },
    {
      label: tOps('sosOpen'),
      value: n(data.openSos),
      icon: Siren,
      href: '/safety',
      alert: data.openSos > 0,
    },
    {
      label: tOps('flags'),
      value: n(data.openFlags),
      icon: Flag,
      href: '/safety?tab=flags',
      alert: data.openFlags > 0,
    },
    {
      label: tOps('payouts'),
      value: n(data.pendingPayouts),
      icon: BanknoteArrowUp,
      href: '/payouts',
      alert: data.pendingPayouts > 0,
    },
    {
      label: tOps('businesses'),
      value: n(data.pendingBusinesses),
      icon: Building2,
      href: '/businesses?status=PENDING',
      alert: data.pendingBusinesses > 0,
    },
    {
      label: t('totalDues'),
      value: money(data.totalDues, locale),
      icon: Wallet,
      href: '/wallets?filter=DUE',
    },
    {
      label: t('blockedWallets'),
      value: n(data.blockedWallets),
      icon: Ban,
      href: '/wallets?filter=BLOCKED',
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {data.openSos > 0 ? (
        <Link
          href="/safety"
          className="flex min-h-14 animate-pulse items-center gap-3 rounded-2xl bg-destructive px-4 py-3 font-semibold text-white"
        >
          <Siren className="size-5" />
          {tOps('sosOpen')}: {n(data.openSos)}
        </Link>
      ) : null}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {cards.map((c) => (
          <Link key={c.label} href={c.href}>
            <StatCard
              label={c.label}
              value={c.value}
              icon={<c.icon className="size-4" />}
              className={`h-full transition hover:shadow-md ${c.alert ? 'border-amber-400 bg-amber-50' : ''}`}
            />
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function AdminHome() {
  const t = useTranslations('admin');
  return (
    <AdminShell title={t('dashboard')}>
      <Dashboard />
    </AdminShell>
  );
}
