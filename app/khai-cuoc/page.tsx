import type { Metadata } from 'next';
import Link from 'next/link';
import { SeoPageShell } from '@/components/SeoPageShell';
import { SmoothAnchorLink } from '@/components/ui/SmoothAnchorLink';
import { OPENING_CATALOG } from '@/lib/xiangqi-openings';
import { OPENING_CATEGORIES, type OpeningCategoryId } from '@/lib/xiangqi-rules-content';
import { SITE_NAME, SITE_URL, OG_IMAGE_PATH, OG_IMAGE_URL } from '@/lib/site-config';

const pageTitle = '12 Thế Khai Cuộc Cờ Tướng Kinh Điển';
const pageDescription =
  'Tổng hợp 12 thế khai cuộc Cờ Tướng kinh điển: Pháo Đầu, Bình Phong Mã, Thuận Pháo, Nghịch Pháo, Phản Cung Mã, Tiên Nhân Chỉ Lộ kèm luyện tập AI.';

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

const CATEGORY_ORDER: OpeningCategoryId[] = ['attack', 'defense', 'tactical'];
const ALL_OPENINGS = Object.values(OPENING_CATALOG);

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
      isPartOf: { '@id': `${SITE_URL}/#website` },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: ALL_OPENINGS.length,
        itemListElement: ALL_OPENINGS.map((op, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: op.nameVn,
          url: `${SITE_URL}/khai-cuoc/${op.id}`,
        })),
      },
    },
  ],
};

export default function KhaiCuocIndexPage() {
  const attackCategory = OPENING_CATEGORIES.attack;
  const attackItems = attackCategory.ids.map((id) => OPENING_CATALOG[id]).filter(Boolean);
  const [featuredAttack, ...otherAttackItems] = attackItems;

  const defenseCategory = OPENING_CATEGORIES.defense;
  const defenseItems = defenseCategory.ids.map((id) => OPENING_CATALOG[id]).filter(Boolean);

  const tacticalCategory = OPENING_CATEGORIES.tactical;
  const tacticalItems = tacticalCategory.ids.map((id) => OPENING_CATALOG[id]).filter(Boolean);

  return (
    <SeoPageShell
      breadcrumbs={[{ label: 'Trang chủ', href: '/' }, { label: 'Cẩm nang khai cuộc' }]}
      playHref="/"
      playLabel="Vào bàn cờ"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <div className="space-y-16">
        <header className="space-y-4">
          <h1 className="font-heading font-bold text-[length:var(--text-step-display)] tracking-[-0.025em] leading-[1.18] text-[var(--text-primary)] max-w-3xl">
            Cẩm nang 12 thế khai cuộc Cờ Tướng kinh điển
          </h1>
          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
            Nắm vững nguyên lý xuất quân, cách hóa giải đối phương và chọn luyện với AI để bày sẵn
            thế trận ngay trên bàn cờ tương tác.
          </p>

          <nav
            aria-label="Mục lục nhóm khai cuộc"
            className="pt-2 border-y border-[var(--border-default)] flex flex-wrap items-center gap-x-6 gap-y-1 text-[length:var(--text-step-sm)]"
          >
            {CATEGORY_ORDER.map((categoryId) => {
              const cat = OPENING_CATEGORIES[categoryId];
              return (
                <SmoothAnchorLink
                  key={categoryId}
                  href={`#cat-${categoryId}`}
                  className="min-h-[44px] inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  <span>{cat.label}</span>
                  <span className="text-[var(--text-muted)] tabular-nums">
                    ({cat.ids.length})
                  </span>
                </SmoothAnchorLink>
              );
            })}
          </nav>
        </header>

        <section
          id="cat-attack"
          aria-labelledby="cat-attack-heading"
          className="space-y-6"
        >
          <div className="space-y-1.5 max-w-[65ch]">
            <h2
              id="cat-attack-heading"
              className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
            >
              {attackCategory.label}
            </h2>
            <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)]">
              {attackCategory.description}
            </p>
          </div>

          {featuredAttack && (
            <article className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="font-heading font-bold text-[length:var(--text-step-heading)] text-[var(--text-primary)]">
                  <Link
                    href={`/khai-cuoc/${featuredAttack.id}`}
                    className="hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                  >
                    {featuredAttack.nameVn}
                  </Link>
                </h3>
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[length:var(--text-step-sm)]">
                  <span className="font-piece text-[length:var(--text-step-body)] text-[var(--text-accent)]">
                    {featuredAttack.nameCn}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    Độ khó: <strong className="font-semibold text-[var(--text-secondary)]">{featuredAttack.difficultyToMaster}</strong>
                  </span>
                </div>
              </div>

              <p className="text-[length:var(--text-step-body)] font-semibold text-[var(--text-primary)] max-w-[65ch]">
                {featuredAttack.tagline}
              </p>
              <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
                {featuredAttack.description}
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-x-6 gap-y-2">
                <Link
                  href={`/?opening=${featuredAttack.id}`}
                  className="min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-semibold text-[length:var(--text-step-sm)] active:scale-[var(--press-scale)] transition-[background-color,transform] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  Bày thế luyện với AI
                </Link>
                <Link
                  href={`/khai-cuoc/${featuredAttack.id}`}
                  className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  Đọc phân tích Pháo Đầu
                </Link>
              </div>
            </article>
          )}

          <div className="divide-y divide-[var(--border-default)] border-b border-[var(--border-default)]">
            {otherAttackItems.map((opening) => (
              <article
                key={opening.id}
                className="py-5 grid grid-cols-1 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)_auto] gap-3 lg:gap-8 items-baseline"
              >
                <div className="space-y-1">
                  <h3 className="font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-primary)]">
                    <Link
                      href={`/khai-cuoc/${opening.id}`}
                      className="hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                    >
                      {opening.nameVn}
                    </Link>
                  </h3>
                  <p className="text-[length:var(--text-step-sm)] text-[var(--text-muted)] flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <span className="font-piece text-[var(--text-accent)]">{opening.nameCn}</span>
                    <span>Độ khó: {opening.difficultyToMaster}</span>
                  </p>
                </div>

                <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
                  {opening.description}
                </p>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[length:var(--text-step-sm)] font-semibold shrink-0">
                  <Link
                    href={`/khai-cuoc/${opening.id}`}
                    className="min-h-[44px] inline-flex items-center text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                  >
                    Xem phân tích
                  </Link>
                  <Link
                    href={`/?opening=${opening.id}`}
                    className="min-h-[44px] inline-flex items-center text-[var(--text-primary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                  >
                    Luyện với AI
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section
          id="cat-defense"
          aria-labelledby="cat-defense-heading"
          className="grid grid-cols-1 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] gap-8 lg:gap-10 items-start pt-2"
        >
          <div className="space-y-2 lg:sticky lg:top-24">
            <h2
              id="cat-defense-heading"
              className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
            >
              {defenseCategory.label}
            </h2>
            <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
              {defenseCategory.description}
            </p>
          </div>

          <div className="divide-y divide-[var(--border-default)] border-y border-[var(--border-default)]">
            {defenseItems.map((opening) => (
              <article key={opening.id} className="py-5 space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h3 className="font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-primary)]">
                    <Link
                      href={`/khai-cuoc/${opening.id}`}
                      className="hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                    >
                      {opening.nameVn}
                    </Link>
                  </h3>
                  <div className="flex flex-wrap items-baseline gap-x-3 text-[length:var(--text-step-sm)]">
                    <span className="font-piece text-[var(--text-accent)]">{opening.nameCn}</span>
                    <span className="text-[var(--text-muted)]">
                      Độ khó: {opening.difficultyToMaster}
                    </span>
                  </div>
                </div>

                <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
                  {opening.description}
                </p>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[length:var(--text-step-sm)] font-semibold">
                  <Link
                    href={`/khai-cuoc/${opening.id}`}
                    className="min-h-[44px] inline-flex items-center text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                  >
                    Xem phân tích thế trận
                  </Link>
                  <Link
                    href={`/?opening=${opening.id}`}
                    className="min-h-[44px] inline-flex items-center text-[var(--text-primary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                  >
                    Luyện với AI
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section
          id="cat-tactical"
          aria-labelledby="cat-tactical-heading"
          className="space-y-6 pt-2"
        >
          <div className="space-y-1.5 max-w-[65ch]">
            <h2
              id="cat-tactical-heading"
              className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
            >
              {tacticalCategory.label}
            </h2>
            <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)]">
              {tacticalCategory.description}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
            {tacticalItems.map((opening) => (
              <article
                key={opening.id}
                className="pt-5 border-t border-[var(--border-default)] flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h3 className="font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-primary)]">
                      <Link
                        href={`/khai-cuoc/${opening.id}`}
                        className="hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                      >
                        {opening.nameVn}
                      </Link>
                    </h3>
                    <span className="font-piece text-[length:var(--text-step-sm)] text-[var(--text-accent)] shrink-0">
                      {opening.nameCn}
                    </span>
                  </div>

                  <p className="text-[length:var(--text-step-sm)] text-[var(--text-muted)]">
                    Độ khó: {opening.difficultyToMaster} · {opening.tagline}
                  </p>
                  <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
                    {opening.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[length:var(--text-step-sm)] font-semibold">
                  <Link
                    href={`/khai-cuoc/${opening.id}`}
                    className="min-h-[44px] inline-flex items-center text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                  >
                    Xem phân tích thế trận
                  </Link>
                  <Link
                    href={`/?opening=${opening.id}`}
                    className="min-h-[44px] inline-flex items-center text-[var(--text-primary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                  >
                    Luyện với AI
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="khai-cuoc-next-steps"
          className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6"
        >
          <div className="space-y-1.5 max-w-[65ch]">
            <h2
              id="khai-cuoc-next-steps"
              className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
            >
              Tiếp tục rèn luyện sát chiêu và luật cờ
            </h2>
            <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
              Kết hợp thuộc bài khai cuộc với luyện giải thế cờ tàn để nâng cao khả năng tính nước
              và dứt điểm trong thực chiến.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 shrink-0 text-[length:var(--text-step-sm)] font-semibold">
            <Link
              href="/co-the"
              className="min-h-[44px] inline-flex items-center text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Luyện 20 thế cờ hay
            </Link>
            <Link
              href="/luat-choi"
              className="min-h-[44px] inline-flex items-center text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Xem luật chơi chuẩn
            </Link>
            <Link
              href="/co-up"
              className="min-h-[44px] inline-flex items-center text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Xem luật Cờ Úp
            </Link>
          </div>
        </section>
      </div>
    </SeoPageShell>
  );
}
