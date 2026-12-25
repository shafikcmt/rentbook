import type { Metadata, Viewport } from 'next';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { Hind_Siliguri, Inter } from 'next/font/google';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { ContactButtons } from '@/components/contact-buttons';
import { MobileTabs } from '@/components/mobile-tabs';
import { Providers } from '@/components/providers';
import { GtmNoScript, TrackingScripts } from '@/components/tracking-scripts';
import { routing } from '@/i18n/routing';
import { getPublicSettings } from '@/lib/settings';
import { SITE_URL } from '@/lib/site';
import '../globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans-loaded' });
const hind = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-bangla',
});

export const viewport: Viewport = {
  themeColor: '#16a273',
  width: 'device-width',
  initialScale: 1,
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const s = await getPublicSettings();
  const bn = locale !== 'en';
  const title = bn
    ? 'রেন্টবুক: বাইক, কার, পিকআপ ও ট্রাক বুকিং'
    : 'RentBook: Bike, car, pickup & truck booking';
  const description = bn
    ? 'বাংলাদেশের যেকোনো জায়গায় বাইক, কার, মাইক্রোবাস, পিকআপ আর ট্রাক বুক করুন। ছোট ট্রিপে ফিক্সড ভাড়া, লম্বা রুটে ন্যায্য বিড।'
    : 'Book bikes, cars, microbuses, pickups and trucks anywhere in Bangladesh. Fixed fares for short trips, fair bidding for long routes.';
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: bn ? '%s | রেন্টবুক' : '%s | RentBook' },
    description,
    applicationName: 'RentBook',
    alternates: {
      canonical: `/${locale}`,
      languages: { bn: '/bn', en: '/en', 'x-default': '/bn' },
    },
    openGraph: {
      type: 'website',
      siteName: 'RentBook',
      locale: bn ? 'bn_BD' : 'en_US',
      title,
      description,
      url: `/${locale}`,
    },
    twitter: { card: 'summary_large_image', title, description },
    robots: { index: true, follow: true },
    verification: {
      google: s.google_verification,
      other: {
        ...(s.bing_verification ? { 'msvalidate.01': s.bing_verification } : {}),
        ...(s.fb_domain_verification
          ? { 'facebook-domain-verification': s.fb_domain_verification }
          : {}),
      },
    },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const settings = await getPublicSettings();

  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'RentBook',
    url: SITE_URL,
    logo: `${SITE_URL}/icon.svg`,
    areaServed: { '@type': 'Country', name: 'Bangladesh' },
    ...(settings.support_phone
      ? {
          contactPoint: {
            '@type': 'ContactPoint',
            telephone: `+88${settings.support_phone}`,
            contactType: 'customer service',
            availableLanguage: ['bn', 'en'],
          },
        }
      : {}),
  };

  return (
    <html lang={locale} className={`${inter.variable} ${hind.variable}`}>
      <body className="min-h-dvh">
        <GtmNoScript s={settings} />
        <TrackingScripts s={settings} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
        <NextIntlClientProvider>
          <Providers>
            {children}
            <MobileTabs phone={settings.support_phone} whatsapp={settings.whatsapp_phone} />
            <ContactButtons phone={settings.support_phone} whatsapp={settings.whatsapp_phone} />
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
