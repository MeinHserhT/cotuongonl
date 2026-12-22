import { Suspense } from 'react';
import type { Metadata } from 'next';
import { SeoPageShell } from '@/components/SeoPageShell';
import { PuzzleCatalogClient } from '@/components/PuzzleCatalogClient';
import { XIANGQI_PUZZLES } from '@/lib/xiangqi-puzzles';
import { SITE_NAME, SITE_URL, OG_IMAGE_PATH, OG_IMAGE_URL } from '@/lib/site-config';

const pageTitle = 'Cờ Thế Cờ Tướng - Giải Đố Sát Chiêu';
const pageDescription =
  'Tuyển tập 20 thế cờ tướng sát chiêu từ 1 đến 3 nước chiếu bí. Luyện giải cờ thế hàng ngày, tích chuỗi và rèn tư duy chiến thuật trực tuyến.';

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: {
    canonical: '/co-the',
  },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: `${SITE_URL}/co-the`,
    siteName: SITE_NAME,
    locale: 'vi_VN',
    type: 'website',
    images: [{ url: OG_IMAGE_PATH, width: 1200, height: 630, alt: pageTitle }],
  },
  twitter: {
    card: 'summary_large_image',
    title: pageTitle,
    description: pageDescription,
    images: [OG_IMAGE_PATH],
  },
};

export default function CoTheIndexPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: SITE_URL },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Cờ Thế',
            item: `${SITE_URL}/co-the`,
          },
        ],
      },
      {
        '@type': 'CollectionPage',
        name: pageTitle,
        description: pageDescription,
        url: `${SITE_URL}/co-the`,
        image: OG_IMAGE_URL,
        inLanguage: 'vi-VN',
        isPartOf: { '@id': `${SITE_URL}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: XIANGQI_PUZZLES.length,
          itemListElement: XIANGQI_PUZZLES.map((puzzle, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: puzzle.title,
            url: `${SITE_URL}/co-the/${puzzle.slug}`,
          })),
        },
      },
    ],
  };

  return (
    <SeoPageShell
      breadcrumbs={[{ label: 'Trang chủ', href: '/' }, { label: 'Cờ Thế' }]}
      playHref="/"
      playLabel="Vào bàn cờ"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <div className="space-y-10">
        <header className="space-y-4">
          <h1 className="font-heading font-bold text-[length:var(--text-step-display)] tracking-[-0.025em] leading-[1.18] text-[var(--text-primary)] max-w-4xl">
            Cờ Thế: luyện sát chiêu hàng ngày
          </h1>
          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
            Rèn luyện khả năng tính toán sát cục qua tuyển tập {XIANGQI_PUZZLES.length} thế cờ
            kinh điển từ 1 đến 3 nước chiếu bí. Hoàn thành thế cờ hôm nay để duy trì chuỗi ngày
            luyện tập liên tiếp.
          </p>
        </header>

        <Suspense
          fallback={
            <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 text-[length:var(--text-step-sm)] text-[var(--text-muted)]">
              Đang tải danh sách thế cờ…
            </div>
          }
        >
          <PuzzleCatalogClient puzzles={XIANGQI_PUZZLES} />
        </Suspense>
      </div>
    </SeoPageShell>
  );
}
