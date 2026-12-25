import { Sparkles } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ActiveTripBanner } from '@/components/active-trip-banner';
import { BookingFlow } from '@/components/booking/booking-flow';
import {
  FaqSection,
  PartnerSection,
  StepsSection,
  VehiclesSection,
  WhySection,
} from '@/components/landing-sections';
import { PageShell } from '@/components/page-shell';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();

  return (
    <PageShell>
      <section className="relative">
        <div className="pointer-events-none absolute inset-x-0 -top-40 -z-10 h-[32rem] bg-[radial-gradient(ellipse_at_top,var(--color-secondary),transparent_70%)]" />
        <div className="mx-auto grid max-w-6xl items-start gap-5 px-4 sm:gap-8 py-5 sm:py-8 lg:grid-cols-2 lg:items-center lg:py-16">
          <div>
            <span className="hidden items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground sm:inline-flex">
              <Sparkles className="size-3.5" />
              {t('web.heroBadge')}
            </span>
            <h1 className="text-2xl font-bold leading-tight tracking-tight sm:mt-4 sm:text-5xl">
              {t('web.heroTitle')}
            </h1>
            <p className="mt-1.5 max-w-lg text-sm text-muted-foreground sm:mt-3 sm:text-lg">
              {t('web.heroSubtitle')}
            </p>
          </div>
          <div className="min-w-0">
            <ActiveTripBanner />
            <BookingFlow />
          </div>
        </div>
      </section>
      <VehiclesSection />
      <StepsSection />
      <WhySection />
      <FaqSection />
      <PartnerSection />
    </PageShell>
  );
}
