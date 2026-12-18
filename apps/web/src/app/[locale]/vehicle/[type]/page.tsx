import { money } from '@rentbook/ui/client';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { BookingFlow } from '@/components/booking/booking-flow';
import { FaqSection, StepsSection, WhySection } from '@/components/landing-sections';
import { PageShell } from '@/components/page-shell';
import { vehicleIcons } from '@/components/vehicle-icons';
import { ViewContent } from '@/components/view-content';
import { routing } from '@/i18n/routing';
import { getFares } from '@/lib/fares';
import { VEHICLE_SLUGS } from '@/lib/site';

type Params = { locale: string; type: string };

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    Object.keys(VEHICLE_SLUGS).map((type) => ({ locale, type })),
  );
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { locale, type } = await params;
  const vehicleType = VEHICLE_SLUGS[type];
  if (!vehicleType) return {};
  const t = await getTranslations({ locale });
  const vehicle = t(`vehicles.${vehicleType}`);
  return {
    title: t('web.vehiclePage.title', { vehicle }),
    description: t('web.vehiclePage.subtitle', { vehicle }),
    alternates: {
      canonical: `/${locale}/vehicle/${type}`,
      languages: { bn: `/bn/vehicle/${type}`, en: `/en/vehicle/${type}` },
    },
  };
}

export default async function VehiclePage({ params }: { params: Promise<Params> }) {
  const { locale, type } = await params;
  const vehicleType = VEHICLE_SLUGS[type];
  if (!vehicleType) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  const vehicle = t(`vehicles.${vehicleType}`);
  const fare = (await getFares()).find((f) => f.vehicleType === vehicleType && !f.fromArea);
  const Icon = vehicleIcons[vehicleType];

  return (
    <PageShell>
      <ViewContent name={`vehicle:${type}`} vehicleType={vehicleType} />
      <section className="mx-auto grid max-w-6xl items-start gap-8 px-4 py-8 lg:grid-cols-2 lg:items-center lg:py-14">
        <div>
          <span className="grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
            <Icon className="size-7" />
          </span>
          <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
            {t('web.vehiclePage.title', { vehicle })}
          </h1>
          <p className="mt-3 max-w-lg text-base text-muted-foreground sm:text-lg">
            {t('web.vehiclePage.subtitle', { vehicle })}
          </p>
          {fare ? (
            <div className="mt-5 flex flex-wrap gap-2 text-sm font-medium">
              <span className="rounded-full bg-primary/10 px-3 py-1.5 text-primary">
                {t('web.vehiclePage.startsFrom', { amount: money(fare.minFare, locale) })}
              </span>
              <span className="rounded-full bg-muted px-3 py-1.5">
                {t('web.vehiclePage.perKm', { amount: money(fare.perKm, locale) })}
              </span>
            </div>
          ) : null}
        </div>
        <BookingFlow defaultVehicle={vehicleType} source={`landing:vehicle-${type}`} />
      </section>
      <StepsSection />
      <WhySection />
      <FaqSection />
    </PageShell>
  );
}
