import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { RequireLogin } from '@/components/require-login';
import { SiteHeaderClientless } from '@/components/simple-header';
import { getPublicSettings } from '@/lib/settings';
import { SupportView } from './support-view';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'support' });
  return { title: t('title'), robots: { index: false } };
}

export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<{ trip?: string }>;
}) {
  const [{ trip }, settings] = await Promise.all([searchParams, getPublicSettings()]);
  return (
    <div className="min-h-dvh bg-muted/40 pb-24">
      <SiteHeaderClientless />
      <RequireLogin>
        <div className="mx-auto max-w-xl px-4 py-6">
          <SupportView
            tripId={typeof trip === 'string' ? trip.slice(0, 40) : undefined}
            supportPhone={settings.support_phone ?? null}
          />
        </div>
      </RequireLogin>
    </div>
  );
}
