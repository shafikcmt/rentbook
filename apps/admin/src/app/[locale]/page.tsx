import { formatTaka, type VehicleType } from '@rentbook/types';
import { Badge, Card, CardDescription, CardHeader, CardTitle, StatCard } from '@rentbook/ui';
import {
  Banknote,
  Car,
  LayoutDashboard,
  Route,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AppShell } from '@/components/app-shell';

// Sample rows (poisha) mirroring apps/api/prisma/seed.ts until the API is wired up.
const sampleFares: Array<{
  vehicleType: VehicleType;
  baseFare: number;
  perKm: number;
  minFare: number;
  maxFare: number;
  waitingPerHour: number;
  commissionPct: number;
}> = [
  {
    vehicleType: 'BIKE',
    baseFare: 3000,
    perKm: 1500,
    minFare: 5000,
    maxFare: 150000,
    waitingPerHour: 6000,
    commissionPct: 10,
  },
  {
    vehicleType: 'CAR',
    baseFare: 8000,
    perKm: 3500,
    minFare: 20000,
    maxFare: 1200000,
    waitingPerHour: 20000,
    commissionPct: 12,
  },
  {
    vehicleType: 'MICROBUS',
    baseFare: 12000,
    perKm: 4500,
    minFare: 40000,
    maxFare: 1500000,
    waitingPerHour: 25000,
    commissionPct: 12,
  },
  {
    vehicleType: 'PICKUP',
    baseFare: 25000,
    perKm: 5000,
    minFare: 60000,
    maxFare: 2000000,
    waitingPerHour: 25000,
    commissionPct: 12,
  },
  {
    vehicleType: 'TRUCK',
    baseFare: 60000,
    perKm: 8000,
    minFare: 150000,
    maxFare: 4000000,
    waitingPerHour: 40000,
    commissionPct: 12,
  },
];

export default async function AdminDashboard({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const lang = locale === 'en' ? 'en' : 'bn';

  const nav = [
    { label: t('admin.dashboard'), href: '#', icon: LayoutDashboard, active: true },
    { label: t('admin.trips'), href: '#trips', icon: Route },
    { label: t('admin.fares'), href: '#fares', icon: Banknote },
    { label: t('admin.users'), href: '#users', icon: Users },
    { label: t('admin.vehicles'), href: '#vehicles', icon: Car },
    { label: t('admin.wallets'), href: '#wallets', icon: Wallet },
    { label: t('admin.settings'), href: '#settings', icon: Settings },
  ];

  return (
    <AppShell title={t('admin.title')} nav={nav}>
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold tracking-tight">{t('admin.dashboard')}</h2>
        <Badge variant="muted">{t('admin.sampleData')}</Badge>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label={t('admin.activeTrips')} value="0" icon={<Route className="size-4" />} />
        <StatCard label={t('admin.onlineDrivers')} value="0" icon={<Car className="size-4" />} />
        <StatCard
          label={t('admin.todayRevenue')}
          value={formatTaka(0, lang)}
          icon={<Banknote className="size-4" />}
        />
        <StatCard
          label={t('admin.pendingApprovals')}
          value="0"
          icon={<ShieldCheck className="size-4" />}
        />
      </div>

      <Card id="fares" className="mt-8 overflow-hidden">
        <CardHeader>
          <CardTitle>{t('admin.fareTitle')}</CardTitle>
          <CardDescription>{t('admin.fareHint')}</CardDescription>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">{t('admin.vehicle')}</th>
                <th className="px-5 py-3 font-medium">{t('admin.baseFare')}</th>
                <th className="px-5 py-3 font-medium">{t('admin.perKm')}</th>
                <th className="px-5 py-3 font-medium">{t('admin.minFare')}</th>
                <th className="px-5 py-3 font-medium">{t('admin.maxFare')}</th>
                <th className="px-5 py-3 font-medium">{t('admin.waiting')}</th>
                <th className="px-5 py-3 font-medium">{t('admin.commission')}</th>
              </tr>
            </thead>
            <tbody>
              {sampleFares.map((fare) => (
                <tr key={fare.vehicleType} className="border-t border-border">
                  <td className="px-5 py-3 font-medium">{t(`vehicles.${fare.vehicleType}`)}</td>
                  <td className="px-5 py-3 tabular-nums">{formatTaka(fare.baseFare, lang)}</td>
                  <td className="px-5 py-3 tabular-nums">{formatTaka(fare.perKm, lang)}</td>
                  <td className="px-5 py-3 tabular-nums">{formatTaka(fare.minFare, lang)}</td>
                  <td className="px-5 py-3 tabular-nums">{formatTaka(fare.maxFare, lang)}</td>
                  <td className="px-5 py-3 tabular-nums">
                    {formatTaka(fare.waitingPerHour, lang)}
                  </td>
                  <td className="px-5 py-3 tabular-nums">{fare.commissionPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </AppShell>
  );
}
