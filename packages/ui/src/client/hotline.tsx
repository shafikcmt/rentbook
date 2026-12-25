'use client';

import { Headset, MessageCircle, Phone } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '../components/button';
import { Card } from '../components/card';
import { localPhone, number } from './format';
import { useApi } from './hooks';

/** "Call us" card with the hotline from Admin → Settings. Hidden until a number is set. */
export function Hotline({
  audience,
  className,
}: {
  audience: 'customer' | 'partner';
  className?: string;
}) {
  const t = useTranslations('hotline');
  const locale = useLocale();
  const { data } = useApi<{ support_phone?: string; whatsapp_phone?: string }>('/settings/public');
  const phone = data?.support_phone ? localPhone(data.support_phone) : null;
  const whatsapp = data?.whatsapp_phone;
  if (!phone && !whatsapp) return null;
  // One digit at a time: a number formatter would drop the leading zero.
  const shown = phone?.replace(/\d/g, (d) => number(Number(d), locale));
  return (
    <Card className={className}>
      <div className="flex flex-col gap-3 p-4 text-left">
        <div className="flex gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
            <Headset className="size-5" />
          </span>
          <div>
            <div className="font-semibold">{t('title')}</div>
            <p className="text-sm text-muted-foreground">{t(audience)}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {phone ? (
            <Button asChild size="lg" className="flex-1">
              <a href={`tel:${phone}`}>
                <Phone />
                {t('call', { phone: shown ?? phone })}
              </a>
            </Button>
          ) : null}
          {whatsapp ? (
            <Button asChild size="lg" variant="outline" className="flex-1">
              <a href={`https://wa.me/88${whatsapp}`} target="_blank" rel="noopener noreferrer">
                <MessageCircle />
                {t('whatsapp')}
              </a>
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
