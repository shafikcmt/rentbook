import { formatTaka, isWalletOverLimit } from '@rentbook/types';
import { Badge, Button, Card, CardHeader, CardTitle, StatCard } from '@rentbook/ui';
import { Banknote, Car, Gavel, LayoutDashboard, MapPin, Route, Star, Wallet } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AppShell } from '@/components/app-shell';

// Sample data (poisha) until the API is wired up.
const wallet = { balance: -42000, negativeLimit: 100000 };
const openRequests = [
  {
    id: 'RB-7K3Q',
    from: 'Dhaka, Mohakhali',
    to: 'Chattogram, GEC',
    vehicle: 'CAR',
    min: 600000,
    max: 900000,
  },
  {
    id: 'RB-9P2L',
    from: 'Gazipur, Tongi',
    to: 'Sylhet, Zindabazar',
    vehicle: 'PICKUP',
    min: 1100000,
    max: 1600000,
  },
] as const;

export default async function PartnerDashboard({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const lang = locale === 'en' ? 'en' : 'bn';
  const overLimit = isWalletOverLimit(wallet.balance, wallet.negativeLimit);

  const nav = [
    { label: t('admin.dashboard'), href: '#', icon: LayoutDashboard, active: true },
    { label: t('partner.bids'), href: '#bids', icon: Gavel },
    { label: t('partner.trips'), href: '#trips', icon: Route },
    { label: t('partner.wallet'), href: '#wallet', icon: Wallet },
    { label: t('partner.vehicles'), href: '#vehicles', icon: Car },
  ];

  return (
    <AppShell title={t('partner.title')} nav={nav}>
      <Card id="wallet" className="overflow-hidden">
        <div className="flex flex-col gap-4 bg-gradient-to-br from-primary to-emerald-700 p-6 text-primary-foreground sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-sm opacity-80">{t('partner.walletBalance')}</div>
            <div className="mt-1 text-3xl font-bold tabular-nums">
              {formatTaka(wallet.balance, lang)}
            </div>
            <div className="mt-1 text-xs opacity-80">
              {t('partner.dueLimit')}: {formatTaka(-wallet.negativeLimit, lang)}
            </div>
          </div>
          <Button className="bg-white text-primary hover:bg-white/90">
            {t('partner.payDues')}
          </Button>
        </div>
        {overLimit ? (
          <div className="bg-destructive/10 px-6 py-3 text-sm text-destructive">
            {t('partner.blockedWarning')}
          </div>
        ) : null}
      </Card>

      <div className="mt-6 grid grid-cols-3 gap-4">
        <StatCard label={t('partner.todayTrips')} value="0" icon={<Route className="size-4" />} />
        <StatCard
          label={t('partner.todayEarnings')}
          value={formatTaka(0, lang)}
          icon={<Banknote className="size-4" />}
        />
        <StatCard label={t('partner.rating')} value="5.0" icon={<Star className="size-4" />} />
      </div>

      <Card id="bids" className="mt-8">
        <CardHeader>
          <CardTitle>{t('partner.openRequests')}</CardTitle>
        </CardHeader>
        <ul className="divide-y divide-border">
          {openRequests.map((req) => (
            <li
              key={req.id}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Badge>{t(`vehicles.${req.vehicle}`)}</Badge>
                  <span className="text-xs text-muted-foreground">{req.id}</span>
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-sm font-medium">
                  <MapPin className="size-4 text-primary" />
                  {req.from} → {req.to}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {t('partner.bidRange')}: {formatTaka(req.min, lang)} – {formatTaka(req.max, lang)}
                </div>
              </div>
              <Button size="sm">{t('partner.placeBid')}</Button>
            </li>
          ))}
        </ul>
      </Card>
    </AppShell>
  );
}
