import type { Metadata } from 'next';
import Link from 'next/link';
import { SeoPageShell } from '@/components/SeoPageShell';
import { SmoothAnchorLink } from '@/components/ui/SmoothAnchorLink';
import {
  STANDARD_PIECE_RULES,
  STANDARD_SPECIAL_RULES,
  JIEQI_RULES,
} from '@/lib/xiangqi-rules-content';
import {
  CONTENT_LAST_MODIFIED_ISO,
  OG_IMAGE_PATH,
  OG_IMAGE_URL,
  SITE_NAME,
  SITE_URL,
} from '@/lib/site-config';

const pageTitle = 'Luật Chơi Cờ Tướng & Cờ Úp Chuẩn';
const pageDescription =
  'Luật chơi Cờ Tướng (Xiangqi) và Cờ Úp (Jieqi) đầy đủ: cách đi 7 quân, cản chân mã, mắt tượng, lộ mặt tướng, trường chiếu 3 lần và luật lật quân.';

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: {
    canonical: '/luat-choi',
  },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: `${SITE_URL}/luat-choi`,
    siteName: SITE_NAME,
    locale: 'vi_VN',
    type: 'article',
    images: [{ url: OG_IMAGE_PATH, width: 1200, height: 630, alt: pageTitle }],
  },
  twitter: {
    card: 'summary_large_image',
    title: pageTitle,
    description: pageDescription,
    images: [OG_IMAGE_PATH],
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Luật chơi', item: `${SITE_URL}/luat-choi` },
      ],
    },
    {
      '@type': 'Article',
      headline: pageTitle,
      description: pageDescription,
      url: `${SITE_URL}/luat-choi`,
      mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE_URL}/luat-choi` },
      image: OG_IMAGE_URL,
      datePublished: CONTENT_LAST_MODIFIED_ISO,
      dateModified: CONTENT_LAST_MODIFIED_ISO,
      inLanguage: 'vi-VN',
      author: { '@id': `${SITE_URL}/#organization` },
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
  ],
};

export default function LuatChoiPage() {
  return (
    <SeoPageShell
      breadcrumbs={[{ label: 'Trang chủ', href: '/' }, { label: 'Luật chơi Cờ Tướng và Cờ Úp' }]}
      playHref="/"
      playLabel="Thực hành ngay"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <article className="space-y-14">
        <header className="space-y-4">
          <h1 className="font-heading font-bold text-[length:var(--text-step-display)] tracking-[-0.025em] leading-[1.18] text-[var(--text-primary)] max-w-3xl">
            Hướng dẫn luật chơi Cờ Tướng và Cờ Úp chuẩn
          </h1>
          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
            Bàn Cờ Tướng gồm 9 đường dọc và 10 đường ngang, chia đôi bởi Sở Hà và Hán Giới. Mỗi
            bên cầm 16 quân, bên Đỏ đi trước và bên Đen đi sau, với mục tiêu chiếu bí hoặc làm đối
            phương hết nước đi hợp lệ.
          </p>

          <nav
            aria-label="Mục lục luật chơi"
            className="pt-2 border-y border-[var(--border-default)] flex flex-wrap items-center gap-x-6 gap-y-1 text-[length:var(--text-step-sm)]"
          >
            <SmoothAnchorLink
              href="#cach-di-7-quan"
              className="min-h-[44px] inline-flex items-center font-medium text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Cách đi 7 loại quân
            </SmoothAnchorLink>
            <SmoothAnchorLink
              href="#luat-dac-biet"
              className="min-h-[44px] inline-flex items-center font-medium text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Luật đặc biệt
            </SmoothAnchorLink>
            <SmoothAnchorLink
              href="#luat-co-up"
              className="min-h-[44px] inline-flex items-center font-medium text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Luật Cờ Úp (Jieqi)
            </SmoothAnchorLink>
            <SmoothAnchorLink
              href="#thuc-hanh-luat"
              className="min-h-[44px] inline-flex items-center font-medium text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Thực hành trên bàn cờ
            </SmoothAnchorLink>
          </nav>
        </header>

        <section
          id="cach-di-7-quan"
          aria-labelledby="standard-pieces-heading"
          className="space-y-5"
        >
          <h2
            id="standard-pieces-heading"
            className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
          >
            Cách đi 7 loại quân trong Cờ Tướng (Cờ Ngửa)
          </h2>
          <dl className="divide-y divide-[var(--border-default)] border-y border-[var(--border-default)]">
            {STANDARD_PIECE_RULES.map((piece) => (
              <div
                key={piece.title}
                className="py-5 grid grid-cols-1 sm:grid-cols-[12rem_minmax(0,1fr)] gap-2 sm:gap-8 items-baseline"
              >
                <dt className="flex sm:flex-col items-baseline gap-3 sm:gap-1">
                  <span className="font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-primary)]">
                    {piece.title}
                  </span>
                  {piece.symbol && (
                    <span className="font-piece text-[length:var(--text-step-heading)] text-[var(--text-accent)] leading-snug">
                      {piece.symbol}
                    </span>
                  )}
                </dt>
                <dd className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
                  {piece.summary}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section
          id="luat-dac-biet"
          aria-labelledby="special-rules-heading"
          className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6"
        >
          <h2
            id="special-rules-heading"
            className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
          >
            Các luật đặc biệt quan trọng
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-0 md:divide-x md:divide-[var(--border-default)]">
            {STANDARD_SPECIAL_RULES.map((rule) => (
              <div
                key={rule.title}
                className="space-y-2 md:px-6 md:first:pl-0 md:last:pr-0"
              >
                <h3 className="font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-accent)]">
                  {rule.title}
                </h3>
                <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
                  {rule.summary}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          id="luat-co-up"
          aria-labelledby="jieqi-section-heading"
          className="space-y-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2
              id="jieqi-section-heading"
              className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
            >
              Luật chơi Cờ Úp (Jieqi)
            </h2>
            <Link
              href="/co-up"
              className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Xem trang chuyên mục Cờ Úp
            </Link>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">
            {JIEQI_RULES.map((rule) => (
              <li
                key={rule.title}
                className="pt-4 border-t border-[var(--border-default)] space-y-2"
              >
                <h3 className="font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-primary)]">
                  {rule.title}
                </h3>
                <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
                  {rule.summary}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section
          id="thuc-hanh-luat"
          aria-labelledby="practice-cta-heading"
          className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6"
        >
          <div className="space-y-2 max-w-[65ch]">
            <h2
              id="practice-cta-heading"
              className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
            >
              Áp dụng luật trực tiếp trên bàn cờ
            </h2>
            <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
              Bàn cờ tự động đánh dấu nước đi hợp lệ và cảnh báo chiếu tướng, phù hợp cả cho người
              mới tập chơi lẫn kỳ thủ luyện cờ.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 shrink-0">
            <Link
              href="/"
              className="min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-semibold text-[length:var(--text-step-body)] active:scale-[var(--press-scale)] transition-[background-color,transform] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Vào bàn Cờ Ngửa
            </Link>
            <Link
              href="/?variant=jieqi"
              className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Chơi Cờ Úp
            </Link>
            <Link
              href="/khai-cuoc"
              className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Học 12 khai cuộc
            </Link>
          </div>
        </section>
      </article>
    </SeoPageShell>
  );
}
