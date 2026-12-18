import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/bn/trips', '/en/trips', '/bn/account', '/en/account', '/bn/login', '/en/login'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
