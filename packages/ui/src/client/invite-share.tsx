'use client';

import { localBdPhone, partnerLoginLink, whatsappLink } from '@rentbook/types';
import { Check, Copy, MessageCircle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '../components/button';

const PARTNER_URL = process.env.NEXT_PUBLIC_PARTNER_URL ?? 'http://localhost:3002';

/**
 * After a driver is added (by an admin or a fleet owner): send them a ready-made login
 * message on WhatsApp, or copy it for Messenger / SMS. The link opens with their number filled in.
 */
export function InviteShare({
  name,
  phone,
  owner,
}: {
  name: string;
  phone: string;
  /** Fleet owner's name; leave out when an admin added the driver */
  owner?: string;
}) {
  const t = useTranslations('invite');
  const locale = useLocale();
  const [copied, setCopied] = useState(false);
  const vars = {
    name,
    phone: localBdPhone(phone),
    link: partnerLoginLink(PARTNER_URL, locale, phone),
  };
  const message = owner ? t('fleetMessage', { ...vars, owner }) : t('adminMessage', vars);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-muted/40 p-4">
      <div>
        <div className="font-semibold">{t('title')}</div>
        <div className="text-sm text-muted-foreground">{t('body', { name })}</div>
      </div>
      <p className="whitespace-pre-line break-words rounded-xl bg-card p-3 text-sm">{message}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button asChild>
          <a href={whatsappLink(phone, message)} target="_blank" rel="noopener noreferrer">
            <MessageCircle />
            {t('whatsapp')}
          </a>
        </Button>
        <Button variant="outline" onClick={() => void copy()}>
          {copied ? <Check /> : <Copy />}
          {copied ? t('copied') : t('copy')}
        </Button>
      </div>
    </div>
  );
}
