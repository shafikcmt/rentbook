import { VehicleType } from '@rentbook/types';
import { Button, Card } from '@rentbook/ui';
import { BadgeCheck, Clock, MapPinned, Scale } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { PARTNER_URL, slugOfVehicle } from '@/lib/site';
import { vehicleIcons } from './vehicle-icons';

export async function VehiclesSection() {
  const t = await getTranslations();
  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('web.vehiclesTitle')}</h2>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Object.values(VehicleType).map((type) => {
          const Icon = vehicleIcons[type];
          return (
            <Link key={type} href={`/vehicle/${slugOfVehicle(type)}`}>
              <Card className="h-full p-5 transition hover:-translate-y-0.5 hover:shadow-md">
                <span className="grid size-11 place-items-center rounded-xl bg-secondary text-primary">
                  <Icon className="size-5" />
                </span>
                <div className="mt-3 font-semibold">{t(`vehicles.${type}`)}</div>
                <div className="text-sm text-muted-foreground">{t(`web.vehicleHints.${type}`)}</div>
              </Card>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export async function StepsSection() {
  const t = await getTranslations();
  const steps = ['one', 'two', 'three'] as const;
  return (
    <section id="how" className="scroll-mt-16 bg-muted/60 py-14">
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('web.stepsTitle')}</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step} className="rounded-2xl bg-card p-6 shadow-sm">
              <span className="grid size-9 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                {i + 1}
              </span>
              <h3 className="mt-4 font-semibold">{t(`web.steps.${step}.title`)}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{t(`web.steps.${step}.body`)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export async function WhySection() {
  const t = await getTranslations();
  const why = [
    { key: 'fair', icon: Scale },
    { key: 'verified', icon: BadgeCheck },
    { key: 'local', icon: MapPinned },
    { key: 'wait', icon: Clock },
  ] as const;
  return (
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
  );
}

const FAQ = ['1', '2', '3', '4'] as const;

/** FAQ with FAQPage structured data (rich results in Google). */
export async function FaqSection() {
  const t = await getTranslations('web');
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map((n) => ({
      '@type': 'Question',
      name: t(`faq.q${n}`),
      acceptedAnswer: { '@type': 'Answer', text: t(`faq.a${n}`) },
    })),
  };
  return (
    <section className="mx-auto max-w-3xl px-4 py-14">
      <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('faqTitle')}</h2>
      <div className="mt-6 divide-y divide-border rounded-2xl border border-border bg-card">
        {FAQ.map((n) => (
          <details key={n} className="group p-5">
            <summary className="cursor-pointer list-none font-semibold">{t(`faq.q${n}`)}</summary>
            <p className="mt-2 text-sm text-muted-foreground">{t(`faq.a${n}`)}</p>
          </details>
        ))}
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
    </section>
  );
}

export async function PartnerSection() {
  const t = await getTranslations();
  return (
    <section className="mx-auto max-w-6xl px-4 pb-16">
      <div className="flex flex-col items-start gap-5 rounded-3xl bg-foreground p-8 text-background sm:p-10 md:flex-row md:items-center md:justify-between">
        <div className="max-w-xl">
          <h2 className="text-2xl font-bold">{t('web.partnerTitle')}</h2>
          <p className="mt-2 text-background/70">{t('web.partnerBody')}</p>
        </div>
        <Button asChild size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90">
          <a href={PARTNER_URL}>{t('web.becomePartner')}</a>
        </Button>
      </div>
    </section>
  );
}
