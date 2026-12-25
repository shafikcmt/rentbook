'use client';

import { MessageCircle, PhoneCall } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/navigation';
import { track } from '@/lib/tracking';

/**
 * Floating "Call / WhatsApp" buttons for visitors who would rather talk than fill a form.
 * Phones have the same links in the "Help" tab (MobileTabs), where nothing gets covered.
 * Numbers come from Admin → Settings.
 */
export function ContactButtons({ phone, whatsapp }: { phone?: string; whatsapp?: string }) {
  const t = useTranslations('web');
  // The trip page has its own hotline card, and these would cover "call the driver".
  const onTrip = usePathname().startsWith('/trips/');
  if (onTrip || (!phone && !whatsapp)) return null;
  return (
    <div className="fixed bottom-4 right-4 z-40 hidden flex-col gap-2 md:flex print:hidden">
      {whatsapp ? (
        <a
          href={`https://wa.me/88${whatsapp}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track('contact', { content_name: 'whatsapp' })}
          className="flex h-12 items-center gap-2 rounded-full bg-emerald-600 px-4 font-semibold text-white shadow-lg shadow-emerald-900/20"
          aria-label={t('chatWhatsApp')}
        >
          <MessageCircle className="size-5" />
          <span className="hidden sm:inline">{t('chatWhatsApp')}</span>
        </a>
      ) : null}
      {phone ? (
        <a
          href={`tel:${phone}`}
          onClick={() => track('contact', { content_name: 'call' })}
          className="flex h-12 items-center gap-2 rounded-full bg-primary px-4 font-semibold text-primary-foreground shadow-lg shadow-primary/30"
          aria-label={t('callUs')}
        >
          <PhoneCall className="size-5" />
          <span className="hidden sm:inline">{t('callUs')}</span>
        </a>
      ) : null}
    </div>
  );
}
