'use client';

import { BottomNav, Button, Sheet } from '@rentbook/ui';
import {
  CircleUserRound,
  Headset,
  House,
  LifeBuoy,
  MessageCircle,
  Phone,
  Route,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { track } from '@/lib/tracking';

/** Phone tabs for customers: book, my trips, help (call / WhatsApp / message), account. */
export function MobileTabs({ phone, whatsapp }: { phone?: string; whatsapp?: string }) {
  const t = useTranslations();
  const pathname = usePathname();
  const [help, setHelp] = useState(false);
  // A shared live link is for family, and a receipt is for printing.
  if (pathname.startsWith('/share/') || pathname.endsWith('/receipt')) return null;
  const at = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return (
    <>
      <BottomNav
        label={t('common.menu')}
        link={Link}
        items={[
          { key: 'home', label: t('tabs.book'), icon: House, href: '/', active: pathname === '/' },
          {
            key: 'trips',
            label: t('tabs.trips'),
            icon: Route,
            href: '/trips',
            active: at('/trips'),
          },
          {
            key: 'help',
            label: t('tabs.help'),
            icon: Headset,
            onClick: () => setHelp(true),
            active: at('/support'),
          },
          {
            key: 'account',
            label: t('tabs.account'),
            icon: CircleUserRound,
            href: '/account',
            active: at('/account') || at('/business') || at('/login'),
          },
        ]}
      />
      <Sheet open={help} onClose={() => setHelp(false)} title={t('tabs.helpTitle')}>
        <div className="stagger flex flex-col gap-2.5">
          {phone ? (
            <Button asChild size="lg" className="h-14 justify-start px-5">
              <a href={`tel:${phone}`} onClick={() => track('contact', { content_name: 'call' })}>
                <Phone />
                {t('web.callUs')} · {phone}
              </a>
            </Button>
          ) : null}
          {whatsapp ? (
            <Button asChild size="lg" variant="secondary" className="h-14 justify-start px-5">
              <a
                href={`https://wa.me/88${whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track('contact', { content_name: 'whatsapp' })}
              >
                <MessageCircle />
                {t('web.chatWhatsApp')}
              </a>
            </Button>
          ) : null}
          <Button asChild size="lg" variant="outline" className="h-14 justify-start px-5">
            <Link href="/support" onClick={() => setHelp(false)}>
              <LifeBuoy />
              {t('tabs.writeUs')}
            </Link>
          </Button>
        </div>
      </Sheet>
    </>
  );
}
