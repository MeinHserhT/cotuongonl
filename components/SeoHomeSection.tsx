import Link from 'next/link';
import { SEO_FAQ_ITEMS } from '@/lib/site-config';
import { OPENING_CATALOG } from '@/lib/xiangqi-openings';

const FEATURED_OPENING_IDS = [
  'trung-phao',
  'binh-phong-ma',
  'thuan-phao',
  'nghich-phao',
  'tien-nhan-chi-lo',
  'phi-tuong-cuoc',
];

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: SEO_FAQ_ITEMS.map((item) => ({
    '@type': 'Question',
    name: item.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: item.answer,
    },
  })),
};

export function SeoHomeSection() {
  const featuredOpenings = FEATURED_OPENING_IDS.map((id) => OPENING_CATALOG[id]).filter(
    Boolean
  );

  return (
    <footer
      aria-label="Giới thiệu, hướng dẫn và câu hỏi thường gặp"
      className="w-full border-t border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-10">
        <div className="space-y-3">
          <h1 className="font-heading font-bold text-xl sm:text-2xl tracking-tight text-[var(--text-primary)]">
            Cờ Tướng - Xiangqi Master: Chơi Cờ Tướng &amp; Cờ Úp Online Miễn Phí
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-3xl">
            Trải nghiệm đánh Cờ Tướng (Xiangqi) và Cờ Úp (Jieqi) trực tiếp trên trình duyệt máy
            tính và điện thoại mà không cần cài đặt. Hỗ trợ đầy đủ luật chuẩn quốc tế: lộ mặt
            tướng, khốn bí, trường chiếu 3 lần và sương mù thông tin cho Cờ Úp.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            href="/co-up"
            className="group rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] p-4 transition-colors flex flex-col justify-between gap-2"
          >
            <div className="space-y-1.5">
              <h2 className="font-heading font-bold text-base text-[var(--text-primary)] group-hover:text-[var(--text-accent)] transition-colors">
                Cờ Úp Online (Jieqi)
              </h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                30 quân úp ngẫu nhiên, lật mặt sau nước đầu, Sĩ đi toàn bàn và Tượng qua sông —
                tách bảng xếp hạng Elo riêng.
              </p>
            </div>
            <span className="text-xs font-semibold text-[var(--text-accent)]">
              Xem luật &amp; chơi Cờ Úp →
            </span>
          </Link>

          <Link
            href="/luat-choi"
            className="group rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] p-4 transition-colors flex flex-col justify-between gap-2"
          >
            <div className="space-y-1.5">
              <h2 className="font-heading font-bold text-base text-[var(--text-primary)] group-hover:text-[var(--text-accent)] transition-colors">
                Luật Chơi Cờ Tướng &amp; Cờ Úp
              </h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Hướng dẫn cách đi cả 7 loại quân (Tướng, Sĩ, Tượng, Mã, Xe, Pháo, Tốt), luật cản
                chân mã, mắt tượng và trường chiếu.
              </p>
            </div>
            <span className="text-xs font-semibold text-[var(--text-accent)]">
              Đọc hướng dẫn đầy đủ →
            </span>
          </Link>

          <Link
            href="/khai-cuoc"
            className="group rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] p-4 transition-colors flex flex-col justify-between gap-2"
          >
            <div className="space-y-1.5">
              <h2 className="font-heading font-bold text-base text-[var(--text-primary)] group-hover:text-[var(--text-accent)] transition-colors">
                Cẩm Nang 12 Thế Khai Cuộc
              </h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Phân tích nguyên tắc, cách khắc chế và bày sẵn thế trận đấu với AI 4 cấp độ từ
                Nhập môn đến Kiện tướng.
              </p>
            </div>
            <span className="text-xs font-semibold text-[var(--text-accent)]">
              Khám phá 12 khai cuộc →
            </span>
          </Link>
        </div>

        <section aria-labelledby="home-openings-heading" className="space-y-3">
          <div className="flex items-baseline justify-between gap-3 flex-wrap">
            <h2
              id="home-openings-heading"
              className="font-heading font-bold text-base sm:text-lg text-[var(--text-primary)]"
            >
              Khai Cuộc Cờ Tướng Phổ Biến
            </h2>
            <Link
              href="/khai-cuoc"
              className="text-xs font-semibold text-[var(--text-accent)] hover:underline"
            >
              Xem tất cả {Object.keys(OPENING_CATALOG).length} thế khai cuộc →
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {featuredOpenings.map((opening) => (
              <Link
                key={opening.id}
                href={`/khai-cuoc/${opening.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:text-[var(--text-accent)] transition-colors"
              >
                <span>{opening.nameVn}</span>
                <span className="text-[var(--text-muted)] font-piece">{opening.nameCn}</span>
              </Link>
            ))}
          </div>
        </section>

        <section aria-labelledby="home-faq-heading" className="space-y-4">
          <h2
            id="home-faq-heading"
            className="font-heading font-bold text-base sm:text-lg text-[var(--text-primary)]"
          >
            Câu Hỏi Thường Gặp
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {SEO_FAQ_ITEMS.map((item) => (
              <div
                key={item.question}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-4 space-y-2"
              >
                <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                  {item.question}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {item.answer}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </footer>
  );
}
