import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SeoPageShell } from '@/components/SeoPageShell';
import { OPENING_CATALOG, OPENING_PRACTICE_PRESETS } from '@/lib/xiangqi-openings';
import { OPENING_CATEGORIES, getOpeningCategory } from '@/lib/xiangqi-rules-content';
import { SITE_URL, OG_IMAGE_PATH, OG_IMAGE_URL } from '@/lib/site-config';

export const dynamicParams = false;

export function generateStaticParams(): Array<{ slug: string }> {
  return Object.keys(OPENING_CATALOG).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const opening = OPENING_CATALOG[slug];
  if (!opening) {
    return { title: 'Không tìm thấy khai cuộc' };
  }

  const title = `${opening.nameVn} (${opening.nameCn}) - Khai Cuộc Cờ Tướng`;
  const description = `${opening.tagline}. ${opening.description.slice(0, 145)}`;

  return {
    title,
    description,
    alternates: {
      canonical: `/khai-cuoc/${slug}`,
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/khai-cuoc/${slug}`,
      type: 'article',
      images: [{ url: OG_IMAGE_PATH, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [OG_IMAGE_PATH],
    },
  };
}

export default async function KhaiCuocDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const opening = OPENING_CATALOG[slug];
  if (!opening) {
    notFound();
  }

  const categoryId = getOpeningCategory(opening.id);
  const category = OPENING_CATEGORIES[categoryId];
  const preset = OPENING_PRACTICE_PRESETS[opening.id];
  const practiceSideLabel = preset?.mode === 'pve-black' ? 'bên Hậu (cầm Đen)' : 'bên Tiên (cầm Đỏ)';

  const relatedOpenings = Object.values(OPENING_CATALOG)
    .filter((item) => item.id !== opening.id && getOpeningCategory(item.id) === categoryId)
    .slice(0, 3);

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
          {
            '@type': 'ListItem',
            position: 3,
            name: opening.nameVn,
            item: `${SITE_URL}/khai-cuoc/${opening.id}`,
          },
        ],
      },
      {
        '@type': 'Article',
        headline: `${opening.nameVn} (${opening.nameCn}) - Khai Cuộc Cờ Tướng`,
        description: opening.description,
        url: `${SITE_URL}/khai-cuoc/${opening.id}`,
        image: OG_IMAGE_URL,
        inLanguage: 'vi-VN',
        author: { '@type': 'Organization', name: 'Cờ Tướng - Xiangqi Master' },
      },
    ],
  };

  return (
    <SeoPageShell
      breadcrumbs={[
        { label: 'Trang chủ', href: '/' },
        { label: 'Cẩm nang khai cuộc', href: '/khai-cuoc' },
        { label: opening.nameVn },
      ]}
      playHref={`/?opening=${opening.id}`}
      playLabel="Luyện thế này"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <article className="space-y-8">
        <header className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-active)] font-semibold text-[var(--text-accent)]">
              {category.label}
            </span>
            <span className="px-2.5 py-1 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] font-medium text-[var(--text-secondary)]">
              Độ khó: {opening.difficultyToMaster}
            </span>
            <span className="px-2.5 py-1 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] font-piece text-[var(--text-primary)]">
              {opening.nameCn}
            </span>
          </div>

          <h1 className="font-heading font-bold text-2xl sm:text-4xl tracking-tight text-[var(--text-primary)]">
            {opening.nameVn}
          </h1>

          <p className="text-sm sm:text-base font-medium text-[var(--text-accent)]">
            {opening.tagline}
          </p>

          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
            {opening.description}
          </p>

          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              href={`/?opening=${opening.id}`}
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-sm transition-colors"
            >
              Bày thế &amp; Luyện với AI ({practiceSideLabel})
            </Link>
            <Link
              href="/khai-cuoc"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-sm transition-colors"
            >
              Xem 12 thế khai cuộc
            </Link>
          </div>
        </header>

        <section
          aria-labelledby="principles-heading"
          className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 space-y-4"
        >
          <h2
            id="principles-heading"
            className="font-heading font-bold text-lg sm:text-xl text-[var(--text-primary)]"
          >
            Nguyên Tắc Vàng Khi Sử Dụng {opening.nameVn}
          </h2>
          <ol className="space-y-3">
            {opening.principles.map((principle, index) => (
              <li key={principle} className="flex items-start gap-3 text-sm text-[var(--text-secondary)] leading-relaxed">
                <span className="w-6 h-6 rounded-full bg-[var(--bg-surface-active)] border border-[var(--border-strong)] text-xs font-mono font-bold text-[var(--text-accent)] flex items-center justify-center shrink-0 mt-0.5">
                  {index + 1}
                </span>
                <span>{principle}</span>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-labelledby="counters-heading"
          className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-6 space-y-2"
        >
          <h2
            id="counters-heading"
            className="font-heading font-bold text-lg sm:text-xl text-[var(--text-primary)]"
          >
            Cách Đối Phó &amp; Biến Hóa Thường Gặp
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {opening.counters}
          </p>
        </section>

        {relatedOpenings.length > 0 && (
          <section aria-labelledby="related-heading" className="space-y-4">
            <h2
              id="related-heading"
              className="font-heading font-bold text-lg sm:text-xl text-[var(--text-primary)]"
            >
              Các Thế Khai Cuộc Cùng Nhóm
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {relatedOpenings.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/khai-cuoc/${rel.id}`}
                  className="group rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] p-4 transition-colors space-y-1.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-heading font-bold text-sm text-[var(--text-primary)] group-hover:text-[var(--text-accent)] transition-colors">
                      {rel.nameVn}
                    </h3>
                    <span className="text-xs font-piece text-[var(--text-muted)] shrink-0">
                      {rel.nameCn}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                    {rel.tagline}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </SeoPageShell>
  );
}
