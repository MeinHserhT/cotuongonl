import type { Metadata } from 'next';
import Link from 'next/link';
import { SeoPageShell } from '@/components/SeoPageShell';
import { OPENING_CATALOG } from '@/lib/xiangqi-openings';
import { OPENING_CATEGORIES, type OpeningCategoryId } from '@/lib/xiangqi-rules-content';
import { SITE_URL, OG_IMAGE_PATH, OG_IMAGE_URL } from '@/lib/site-config';

const pageTitle = 'Cẩm Nang 12 Thế Khai Cuộc Cờ Tướng Kinh Điển';
const pageDescription =
  'Tổng hợp 12 thế khai cuộc Cờ Tướng kinh điển: Pháo Đầu, Bình Phong Mã, Thuận Pháo, Nghịch Pháo, Phản Cung Mã, Tiên Nhân Chỉ Lộ, Phi Tượng Cuộc... kèm nguyên tắc và luyện tập trực tiếp với AI.';

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: {
    canonical: '/khai-cuoc',
  },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: `${SITE_URL}/khai-cuoc`,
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

const CATEGORY_ORDER: OpeningCategoryId[] = ['attack', 'defense', 'tactical'];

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
          name: 'Cẩm nang khai cuộc',
          item: `${SITE_URL}/khai-cuoc`,
        },
      ],
    },
    {
      '@type': 'CollectionPage',
      name: pageTitle,
      description: pageDescription,
      url: `${SITE_URL}/khai-cuoc`,
      image: OG_IMAGE_URL,
      inLanguage: 'vi-VN',
    },
  ],
};

export default function KhaiCuocIndexPage() {
  return (
    <SeoPageShell
      breadcrumbs={[{ label: 'Trang chủ', href: '/' }, { label: 'Cẩm nang khai cuộc' }]}
      playHref="/"
      playLabel="Vào bàn cờ"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="space-y-10">
        <header className="space-y-3">
          <h1 className="font-heading font-bold text-2xl sm:text-4xl tracking-tight text-[var(--text-primary)]">
            Cẩm Nang 12 Thế Khai Cuộc Cờ Tướng Kinh Điển
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-3xl">
            Nắm vững nguyên lý xuất quân, cách hóa giải đối phương và bấm &ldquo;Luyện với
            AI&rdquo; để bày sẵn thế trận ngay trên bàn cờ tương tác.
          </p>
        </header>

        {CATEGORY_ORDER.map((categoryId) => {
          const category = OPENING_CATEGORIES[categoryId];
          const items = category.ids
            .map((id) => OPENING_CATALOG[id])
            .filter(Boolean);

          return (
            <section
              key={categoryId}
              aria-labelledby={`cat-${categoryId}`}
              className="space-y-4"
            >
              <div className="space-y-1">
                <h2
                  id={`cat-${categoryId}`}
                  className="font-heading font-bold text-xl sm:text-2xl text-[var(--text-primary)]"
                >
                  {category.label}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  {category.description}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {items.map((opening) => (
                  <article
                    key={opening.id}
                    className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] p-5 transition-colors flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/khai-cuoc/${opening.id}`}
                          className="font-heading font-bold text-lg text-[var(--text-primary)] hover:text-[var(--text-accent)] transition-colors"
                        >
                          {opening.nameVn}
                        </Link>
                        <span className="px-2 py-0.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-xs font-medium text-[var(--text-secondary)] shrink-0">
                          {opening.difficultyToMaster}
                        </span>
                      </div>
                      <p className="text-xs font-piece text-[var(--text-accent)]">
                        {opening.nameCn} · {opening.tagline}
                      </p>
                      <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-3">
                        {opening.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs font-semibold">
                      <Link
                        href={`/khai-cuoc/${opening.id}`}
                        className="text-[var(--text-accent)] hover:underline"
                      >
                        Xem chi tiết thế trận →
                      </Link>
                      <Link
                        href={`/?opening=${opening.id}`}
                        className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface-active)] hover:bg-[var(--accent)] text-[var(--text-primary)] hover:text-[var(--text-inverse)] transition-colors"
                      >
                        Luyện với AI
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </SeoPageShell>
  );
}
