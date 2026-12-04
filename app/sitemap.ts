import type { MetadataRoute } from 'next';
import { SITE_URL, CONTENT_LAST_MODIFIED } from '@/lib/site-config';
import { OPENING_CATALOG } from '@/lib/xiangqi-openings';

export default function sitemap(): MetadataRoute.Sitemap {
  const openingEntries: MetadataRoute.Sitemap = Object.keys(OPENING_CATALOG).map((slug) => ({
    url: `${SITE_URL}/khai-cuoc/${slug}`,
    lastModified: CONTENT_LAST_MODIFIED,
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  return [
    {
      url: SITE_URL,
      lastModified: CONTENT_LAST_MODIFIED,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${SITE_URL}/co-up`,
      lastModified: CONTENT_LAST_MODIFIED,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/luat-choi`,
      lastModified: CONTENT_LAST_MODIFIED,
      changeFrequency: 'monthly',
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/khai-cuoc`,
      lastModified: CONTENT_LAST_MODIFIED,
      changeFrequency: 'monthly',
      priority: 0.85,
    },
    ...openingEntries,
  ];
}
