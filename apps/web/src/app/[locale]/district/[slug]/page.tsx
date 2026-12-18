import { DISTRICTS, findDistrict } from '@rentbook/types';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { BookingFlow } from '@/components/booking/booking-flow';
import { FaqSection, VehiclesSection, WhySection } from '@/components/landing-sections';
import { PageShell } from '@/components/page-shell';
import { ViewContent } from '@/components/view-content';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { POPULAR_DESTINATIONS } from '@/lib/site';

type Params = { locale: string; slug: string };

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => DISTRICTS.map((d) => ({ locale, slug: d.slug })));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const d = findDistrict(slug);
  if (!d) return {};
  const t = await getTranslations({ locale });
  const district = locale === 'en' ? d.name : d.nameBn;
  return {
    title: t('web.districtPage.title', { district }),
    description: t('web.districtPage.subtitle', { district }),
    alternates: {
      canonical: `/${locale}/district/${slug}`,
      languages: { bn: `/bn/district/${slug}`, en: `/en/district/${slug}` },
    },
  };
}

export default async function DistrictPage({ params }: { params: Promise<Params> }) {
  const { locale, slug } = await params;
  const d = findDistrict(slug);
  if (!d) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  const name = (x: { name: string; nameBn: string }) => (locale === 'en' ? x.name : x.nameBn);
  const district = name(d);
  const routes = POPULAR_DESTINATIONS.filter((s) => s !== slug)
    .slice(0, 5)
    .map((s) => findDistrict(s)!);
  const neighbours = DISTRICTS.filter((x) => x.division === d.division && x.slug !== slug);

  return (
    <PageShell>
      <ViewContent name={`district:${slug}`} />
      <section className="mx-auto grid max-w-6xl items-start gap-8 px-4 py-8 lg:grid-cols-2 lg:items-center lg:py-14">
        <div>
          <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
            {t('web.districtPage.title', { district })}
          </h1>
          <p className="mt-3 max-w-lg text-base text-muted-foreground sm:text-lg">
            {t('web.districtPage.subtitle', { district })}
          </p>
          <div className="mt-6">
            <div className="text-sm font-semibold">
              {t('web.districtPage.popular', { district })}
            </div>
            <ul className="mt-2 flex flex-wrap gap-2">
              {routes.map((r) => (
                <li key={r.slug} className="rounded-full bg-muted px-3 py-1.5 text-sm">
                  {district} → {name(r)}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <BookingFlow
          defaultPickup={{ address: district, lat: d.lat, lng: d.lng }}
          source={`landing:district-${slug}`}
        />
      </section>
      <VehiclesSection />
      <WhySection />
      <FaqSection />
      <section className="mx-auto max-w-6xl px-4 pb-14">
        <h2 className="text-lg font-semibold">{t('web.districtPage.otherDistricts')}</h2>
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {neighbours.map((n) => (
            <li key={n.slug}>
              <Link
                href={`/district/${n.slug}`}
                className="inline-block rounded-full border border-border px-3 py-1.5 hover:bg-muted"
              >
                {name(n)}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </PageShell>
  );
}
