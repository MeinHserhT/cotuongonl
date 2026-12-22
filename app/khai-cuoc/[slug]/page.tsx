import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SeoPageShell } from '@/components/SeoPageShell';
import { InteractiveTrainerBoard } from '@/components/InteractiveTrainerBoard';
import { SmoothAnchorLink } from '@/components/ui/SmoothAnchorLink';
import { OPENING_CATALOG, OPENING_PRACTICE_PRESETS } from '@/lib/xiangqi-openings';
import { INITIAL_BOARD } from '@/lib/xiangqi-types';
import { OPENING_CATEGORIES, getOpeningCategory } from '@/lib/xiangqi-rules-content';
import {
  CONTENT_LAST_MODIFIED_ISO,
  OG_IMAGE_PATH,
  OG_IMAGE_URL,
  SITE_NAME,
  SITE_URL,
  truncateMetaDescription,
} from '@/lib/site-config';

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

  const shortName = opening.nameVn.replace(/\s*\([^)]*\)/g, '').trim();
  const title = `${shortName} (${opening.nameCn}) - Thế Khai Cuộc`;
  const description = truncateMetaDescription(`${opening.tagline}. ${opening.description}`, 158);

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
      siteName: SITE_NAME,
      locale: 'vi_VN',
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
        mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE_URL}/khai-cuoc/${opening.id}` },
        image: OG_IMAGE_URL,
        datePublished: CONTENT_LAST_MODIFIED_ISO,
        dateModified: CONTENT_LAST_MODIFIED_ISO,
        inLanguage: 'vi-VN',
        author: { '@id': `${SITE_URL}/#organization` },
        publisher: { '@id': `${SITE_URL}/#organization` },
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <article className="space-y-12">
        <header className="space-y-4">
          <h1 className="font-heading font-bold text-[length:var(--text-step-display)] tracking-[-0.025em] leading-[1.18] text-[var(--text-primary)] max-w-3xl">
            {opening.nameVn}
          </h1>

          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[length:var(--text-step-sm)] text-[var(--text-muted)]">
            <span className="font-piece text-[length:var(--text-step-heading)] text-[var(--text-accent)] leading-snug">
              {opening.nameCn}
            </span>
            <span>{category.label}</span>
            <span>
              Độ khó: <strong className="font-semibold text-[var(--text-primary)]">{opening.difficultyToMaster}</strong>
            </span>
            <span>
              Bên tập: <strong className="font-semibold text-[var(--text-primary)]">{practiceSideLabel}</strong>
            </span>
          </div>

          <p className="text-[length:var(--text-step-body)] font-semibold text-[var(--text-primary)] max-w-[65ch]">
            {opening.tagline}
          </p>

          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
            {opening.description}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link
              href={`/?opening=${opening.id}`}
              className="min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center whitespace-nowrap rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-semibold text-[length:var(--text-step-body)] active:scale-[var(--press-scale)] transition-[background-color,transform] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Luyện thế này với AI
            </Link>
            <Link
              href="/khai-cuoc"
              className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Xem cả 12 thế khai cuộc
            </Link>
          </div>

          <nav
            aria-label="Mục lục bài phân tích"
            className="mt-4 border-y border-[var(--border-default)] flex flex-wrap items-center gap-x-6 gap-y-1 text-[length:var(--text-step-sm)]"
          >
            {preset && preset.moves.length > 0 && (
              <SmoothAnchorLink
                href="#luyen-tap"
                className="min-h-[44px] inline-flex items-center font-medium text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
              >
                Luyện từng nước
              </SmoothAnchorLink>
            )}
            <SmoothAnchorLink
              href="#nguyen-tac"
              className="min-h-[44px] inline-flex items-center font-medium text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Nguyên tắc cốt lõi
            </SmoothAnchorLink>
            <SmoothAnchorLink
              href="#doi-pho"
              className="min-h-[44px] inline-flex items-center font-medium text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Cách đối phó
            </SmoothAnchorLink>
            {relatedOpenings.length > 0 && (
              <SmoothAnchorLink
                href="#cung-nhom"
                className="min-h-[44px] inline-flex items-center font-medium text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
              >
                Khai cuộc cùng nhóm
              </SmoothAnchorLink>
            )}
          </nav>
        </header>

        {preset && preset.moves.length > 0 && (
          <section
            id="luyen-tap"
            aria-labelledby="practice-heading"
            className="space-y-4 scroll-mt-20"
          >
            <div className="space-y-1.5">
              <h2
                id="practice-heading"
                className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
              >
                Luyện đi từng nước: {opening.nameVn}
              </h2>
              <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
                Thực hành trực tiếp các nước khai cuộc chuẩn của {opening.nameVn} ngay trên bàn cờ
                tương tác ({practiceSideLabel}).
              </p>
            </div>
            <InteractiveTrainerBoard
              mode="opening"
              itemId={opening.id}
              title={`Thực hành ${opening.nameVn}`}
              headingLevel="h3"
              subtitle={`${opening.nameCn} · ${practiceSideLabel}`}
              initialBoard={INITIAL_BOARD}
              playerSide={preset.mode === 'pve-black' ? 'b' : 'r'}
              solution={preset.moves}
              explanation={opening.description}
            />
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-8 lg:gap-12 items-start">
          <section
            id="nguyen-tac"
            aria-labelledby="principles-heading"
            className="space-y-4"
          >
            <h2
              id="principles-heading"
              className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
            >
              Nguyên tắc khi sử dụng {opening.nameVn}
            </h2>
            <ol className="divide-y divide-[var(--border-default)] border-y border-[var(--border-default)]">
              {opening.principles.map((principle, index) => (
                <li
                  key={principle}
                  className="py-4 grid grid-cols-[1.75rem_minmax(0,1fr)] gap-3 items-baseline text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed"
                >
                  <span className="text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] tabular-nums">
                    {index + 1}.
                  </span>
                  <span className="max-w-[65ch]">{principle}</span>
                </li>
              ))}
            </ol>
          </section>

          <section
            id="doi-pho"
            aria-labelledby="counters-heading"
            className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 sm:p-7 space-y-3"
          >
            <h2
              id="counters-heading"
              className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
            >
              Cách đối phó và biến hóa thường gặp
            </h2>
            <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
              {opening.counters}
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-x-5 gap-y-1">
              <Link
                href="/luat-choi"
                className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
              >
                Ôn lại luật đi quân Cờ Tướng
              </Link>
              <Link
                href="/co-the"
                className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
              >
                Giải 20 thế cờ sát chiêu
              </Link>
            </div>
          </section>
        </div>

        {relatedOpenings.length > 0 && (
          <section
            id="cung-nhom"
            aria-labelledby="related-heading"
            className="space-y-4"
          >
            <h2
              id="related-heading"
              className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
            >
              Các thế khai cuộc cùng nhóm
            </h2>
            <ul className="divide-y divide-[var(--border-default)] border-y border-[var(--border-default)]">
              {relatedOpenings.map((rel) => (
                <li key={rel.id}>
                  <Link
                    href={`/khai-cuoc/${rel.id}`}
                    className="group min-h-[56px] py-4 px-2 -mx-2 rounded-[var(--radius-sm)] hover:bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5 sm:gap-6 transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                  >
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 shrink-0">
                      <h3 className="font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-primary)] group-hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease">
                        {rel.nameVn}
                      </h3>
                      <span className="font-piece text-[length:var(--text-step-sm)] text-[var(--text-muted)]">
                        {rel.nameCn}
                      </span>
                    </div>
                    <p className="text-[length:var(--text-step-sm)] text-[var(--text-secondary)] leading-relaxed sm:text-right">
                      {rel.tagline}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </SeoPageShell>
  );
}
