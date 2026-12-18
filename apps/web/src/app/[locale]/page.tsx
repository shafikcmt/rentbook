import { VehicleType } from '@rentbook/types';
import { Button, Card } from '@rentbook/ui';
import { BadgeCheck, Clock, MapPinned, Scale, Sparkles } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { BookingCard } from '@/components/booking-card';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { vehicleIcons } from '@/components/vehicle-icons';

const PARTNER_URL = process.env.NEXT_PUBLIC_PARTNER_URL ?? 'http://localhost:3002';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();

  const steps = ['one', 'two', 'three'] as const;
  const why = [
    { key: 'fair', icon: Scale },
    { key: 'verified', icon: BadgeCheck },
    { key: 'local', icon: MapPinned },
    { key: 'wait', icon: Clock },
  ] as const;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <a href="#" className="flex items-center gap-2 text-lg font-bold">
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              R
            </span>
            {t('common.appName')}
          </a>
          <nav className="flex items-center gap-2">
            <a href="#how" className="hidden px-3 text-sm font-medium sm:inline">
              {t('web.howItWorks')}
            </a>
            <LocaleSwitcher />
            <Button asChild size="sm">
              <a href="#book">{t('common.bookNow')}</a>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero + booking */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-x-0 -top-40 -z-10 h-[32rem] bg-[radial-gradient(ellipse_at_top,var(--color-secondary),transparent_70%)]" />
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 lg:grid-cols-2 lg:py-20">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
                <Sparkles className="size-3.5" />
                {t('web.heroBadge')}
              </span>
              <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
                {t('web.heroTitle')}
              </h1>
              <p className="mt-4 max-w-lg text-lg text-muted-foreground">{t('web.heroSubtitle')}</p>
            </div>
            <BookingCard />
          </div>
        </section>

        {/* Vehicles */}
        <section className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {t('web.vehiclesTitle')}
          </h2>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {Object.values(VehicleType).map((type) => {
              const Icon = vehicleIcons[type];
              return (
                <Card key={type} className="p-5 transition hover:-translate-y-0.5 hover:shadow-md">
                  <span className="grid size-11 place-items-center rounded-xl bg-secondary text-primary">
                    <Icon className="size-5" />
                  </span>
                  <div className="mt-3 font-semibold">{t(`vehicles.${type}`)}</div>
                  <div className="text-sm text-muted-foreground">
                    {t(`web.vehicleHints.${type}`)}
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="bg-muted/60 py-14">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('web.stepsTitle')}</h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {steps.map((step, i) => (
                <li key={step} className="rounded-2xl bg-card p-6 shadow-sm">
                  <span className="grid size-9 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {i + 1}
                  </span>
                  <h3 className="mt-4 font-semibold">{t(`web.steps.${step}.title`)}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t(`web.steps.${step}.body`)}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Why */}
        <section className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('web.whyTitle')}</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {why.map(({ key, icon: Icon }) => (
              <div key={key}>
                <Icon className="size-6 text-primary" />
                <h3 className="mt-3 font-semibold">{t(`web.why.${key}.title`)}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{t(`web.why.${key}.body`)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Partner CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-16">
          <div className="flex flex-col items-start gap-5 rounded-3xl bg-foreground p-8 text-background sm:p-10 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl">
              <h2 className="text-2xl font-bold">{t('web.partnerTitle')}</h2>
              <p className="mt-2 text-background/70">{t('web.partnerBody')}</p>
            </div>
            <Button
              asChild
              size="lg"
              className="bg-accent text-accent-foreground hover:bg-accent/90"
            >
              <a href={PARTNER_URL}>{t('web.becomePartner')}</a>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-6 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} {t('common.appName')} · {t('web.footer')}
      </footer>
    </div>
  );
}
