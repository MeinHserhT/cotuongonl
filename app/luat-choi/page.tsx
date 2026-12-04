import type { Metadata } from 'next';
import Link from 'next/link';
import { SeoPageShell } from '@/components/SeoPageShell';
import {
  STANDARD_PIECE_RULES,
  STANDARD_SPECIAL_RULES,
  JIEQI_RULES,
} from '@/lib/xiangqi-rules-content';
import { SITE_URL, OG_IMAGE_PATH, OG_IMAGE_URL } from '@/lib/site-config';

const pageTitle = 'Hướng Dẫn Luật Chơi Cờ Tướng & Cờ Úp Chuẩn Chi Tiết';
const pageDescription =
  'Tổng hợp đầy đủ luật chơi Cờ Tướng (Xiangqi) và Cờ Úp (Jieqi): cách đi 7 loại quân cờ, luật cản chân mã, mắt tượng, lộ mặt tướng, khốn bí, trường chiếu 3 lần và luật lật quân Cờ Úp.';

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
      image: OG_IMAGE_URL,
      inLanguage: 'vi-VN',
      author: { '@type': 'Organization', name: 'Cờ Tướng - Xiangqi Master' },
    },
  ],
};

export default function LuatChoiPage() {
  return (
    <SeoPageShell
      breadcrumbs={[{ label: 'Trang chủ', href: '/' }, { label: 'Luật chơi Cờ Tướng & Cờ Úp' }]}
      playHref="/"
      playLabel="Thực hành ngay"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <article className="space-y-10">
        <header className="space-y-3">
          <h1 className="font-heading font-bold text-2xl sm:text-4xl tracking-tight text-[var(--text-primary)]">
            Hướng Dẫn Luật Chơi Cờ Tướng &amp; Cờ Úp Chuẩn
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-3xl">
            Bàn Cờ Tướng gồm 9 đường dọc và 10 đường ngang, chia đôi bởi Sở Hà – Hán Giới. Mỗi bên
            cầm 16 quân (Đỏ đi trước, Đen đi sau) với mục tiêu chiếu bí hoặc làm đối phương hết nước
            đi hợp lệ.
          </p>
        </header>

        <section aria-labelledby="standard-pieces-heading" className="space-y-4">
          <h2
            id="standard-pieces-heading"
            className="font-heading font-bold text-xl sm:text-2xl text-[var(--text-primary)]"
          >
            1. Cách Đi 7 Loại Quân Trong Cờ Tướng (Cờ Ngửa)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {STANDARD_PIECE_RULES.map((piece) => (
              <div
                key={piece.title}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-heading font-bold text-base text-[var(--text-primary)]">
                    {piece.title}
                  </h3>
                  {piece.symbol && (
                    <span className="px-2.5 py-0.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] font-piece text-sm text-[var(--text-accent)]">
                      {piece.symbol}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  {piece.summary}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="special-rules-heading" className="space-y-4">
          <h2
            id="special-rules-heading"
            className="font-heading font-bold text-xl sm:text-2xl text-[var(--text-primary)]"
          >
            2. Các Luật Đặc Biệt Quan Trọng
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {STANDARD_SPECIAL_RULES.map((rule) => (
              <div
                key={rule.title}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-5 space-y-2"
              >
                <h3 className="font-semibold text-sm sm:text-base text-[var(--text-accent)]">
                  {rule.title}
                </h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  {rule.summary}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="jieqi-section-heading" className="space-y-4">
          <div className="flex items-baseline justify-between gap-3 flex-wrap">
            <h2
              id="jieqi-section-heading"
              className="font-heading font-bold text-xl sm:text-2xl text-[var(--text-primary)]"
            >
              3. Luật Chơi Cờ Úp (Jieqi)
            </h2>
            <Link
              href="/co-up"
              className="text-xs font-semibold text-[var(--text-accent)] hover:underline"
            >
              Xem trang chuyên mục Cờ Úp →
            </Link>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {JIEQI_RULES.map((rule) => (
              <li
                key={rule.title}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-1.5"
              >
                <h3 className="font-semibold text-sm sm:text-base text-[var(--text-primary)]">
                  {rule.title}
                </h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  {rule.summary}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-heading font-bold text-lg text-[var(--text-primary)]">
              Sẵn sàng áp dụng luật vào ván cờ thật?
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Bàn cờ tự động đánh dấu nước đi hợp lệ và cảnh báo chiếu tướng, phù hợp cả cho người
              mới tập chơi.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              href="/"
              className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-xs sm:text-sm transition-colors"
            >
              Chơi Cờ Ngửa
            </Link>
            <Link
              href="/?variant=jieqi"
              className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-xs sm:text-sm transition-colors"
            >
              Chơi Cờ Úp
            </Link>
            <Link
              href="/khai-cuoc"
              className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-xs sm:text-sm transition-colors"
            >
              Học 12 Khai cuộc
            </Link>
          </div>
        </section>
      </article>
    </SeoPageShell>
  );
}
