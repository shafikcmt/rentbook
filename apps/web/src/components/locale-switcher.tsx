'use client';

import { Languages } from 'lucide-react';
import { useLocale } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';

/** One-tap toggle between Bangla and English. */
export function LocaleSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const next = locale === 'bn' ? 'en' : 'bn';

  return (
    <button
      type="button"
      onClick={() => router.replace(pathname, { locale: next })}
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3 text-sm font-medium hover:bg-muted"
      aria-label="Change language"
    >
      <Languages className="size-4" />
      <span className="hidden sm:inline">{next === 'bn' ? 'বাংলা' : 'English'}</span>
      <span className="sm:hidden">{next === 'bn' ? 'বাং' : 'EN'}</span>
    </button>
  );
}
