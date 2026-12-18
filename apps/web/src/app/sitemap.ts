import { DISTRICTS } from '@rentbook/types';
import type { MetadataRoute } from 'next';
import { SITE_URL, VEHICLE_SLUGS } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    '',
    ...Object.keys(VEHICLE_SLUGS).map((s) => `/vehicle/${s}`),
    ...DISTRICTS.map((d) => `/district/${d.slug}`),
    '/privacy',
    '/terms',
  ];
  return paths.map((path) => ({
    url: `${SITE_URL}/bn${path}`,
    changeFrequency: path ? 'weekly' : 'daily',
    priority: path === '' ? 1 : path.startsWith('/vehicle') ? 0.9 : 0.7,
    alternates: { languages: { bn: `${SITE_URL}/bn${path}`, en: `${SITE_URL}/en${path}` } },
  }));
}
