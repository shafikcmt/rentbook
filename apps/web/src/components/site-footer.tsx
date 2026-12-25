import { DISTRICTS, VehicleType } from '@rentbook/types';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getPublicSettings } from '@/lib/settings';
import { PARTNER_URL, slugOfVehicle } from '@/lib/site';

const FOOTER_DISTRICTS = [
  'dhaka',
  'chattogram',
  'sylhet',
  'rajshahi',
  'khulna',
  'barishal',
  'rangpur',
  'mymensingh',
  'cumilla',
  'gazipur',
  'narayanganj',
  'bogura',
];

export async function SiteFooter() {
  const t = await getTranslations();
  const locale = await getLocale();
  const { support_phone } = await getPublicSettings();
  const districts = DISTRICTS.filter((d) => FOOTER_DISTRICTS.includes(d.slug));
  return (
    <footer className="border-t border-border bg-muted/40 pb-24 pt-10 text-sm sm:pb-10">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:grid-cols-3">
        <div>
          <div className="flex items-center gap-2 text-base font-bold">
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
              R
            </span>
            {t('common.appName')}
          </div>
          <p className="mt-2 text-muted-foreground">{t('common.tagline')}</p>
          <a href={PARTNER_URL} className="mt-3 inline-block font-medium text-primary">
            {t('web.becomePartner')} →
          </a>
          {support_phone ? (
            <a
              href={`tel:${support_phone}`}
              className="mt-3 flex min-h-11 items-center font-semibold"
            >
              {t('hotline.title')}: {support_phone}
            </a>
          ) : null}
        </div>
        <div>
          <div className="font-semibold">{t('web.vehiclesTitle')}</div>
          <ul className="mt-2 space-y-1.5">
            {Object.values(VehicleType).map((type) => (
              <li key={type}>
                <Link
                  href={`/vehicle/${slugOfVehicle(type)}`}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {t(`vehicles.${type}`)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="font-semibold">{t('web.allDistricts')}</div>
          <ul className="mt-2 grid grid-cols-2 gap-1.5">
            {districts.map((d) => (
              <li key={d.slug}>
                <Link
                  href={`/district/${d.slug}`}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {locale === 'en' ? d.name : d.nameBn}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mx-auto mt-8 flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 text-muted-foreground">
        <span>
          © {new Date().getFullYear()} {t('common.appName')} · {t('web.footer')}
        </span>
        <span className="flex gap-4">
          <Link href="/privacy" className="hover:text-foreground">
            {t('common.privacy')}
          </Link>
          <Link href="/terms" className="hover:text-foreground">
            {t('common.terms')}
          </Link>
        </span>
      </div>
    </footer>
  );
}
