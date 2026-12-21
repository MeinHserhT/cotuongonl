import type { MetadataRoute } from 'next';
import { SITE_URL, CONTENT_LAST_MODIFIED } from '@/lib/site-config';
import { OPENING_CATALOG } from '@/lib/xiangqi-openings';
import { XIANGQI_PUZZLES } from '@/lib/xiangqi-puzzles';

export default function sitemap(): MetadataRoute.Sitemap {
  const openingEntries: MetadataRoute.Sitemap = Object.keys(OPENING_CATALOG).map((slug) => ({
    url: `${SITE_URL}/khai-cuoc/${slug}`,
    lastModified: CONTENT_LAST_MODIFIED,
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  const puzzleEntries: MetadataRoute.Sitemap = XIANGQI_PUZZLES.map((p) => ({
    url: `${SITE_URL}/co-the/${p.slug}`,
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
      url: `${SITE_URL}/co-the`,
      lastModified: CONTENT_LAST_MODIFIED,
      changeFrequency: 'daily',
      priority: 0.9,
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
    {
      url: `${SITE_URL}/chinh-sach-bao-mat`,
      lastModified: CONTENT_LAST_MODIFIED,
      changeFrequency: 'yearly',
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/dieu-khoan`,
      lastModified: CONTENT_LAST_MODIFIED,
      changeFrequency: 'yearly',
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/chinh-sach-cookie`,
      lastModified: CONTENT_LAST_MODIFIED,
      changeFrequency: 'yearly',
      priority: 0.4,
    },
    ...openingEntries,
    ...puzzleEntries,
  ];
}
