import type { Metadata } from 'next';
import Link from 'next/link';
import { SeoPageShell } from '@/components/SeoPageShell';
import { JIEQI_RULES } from '@/lib/xiangqi-rules-content';
import { SITE_URL, OG_IMAGE_PATH, OG_IMAGE_URL } from '@/lib/site-config';

const pageTitle = 'Chơi Cờ Úp Online Miễn Phí (Jieqi) Xếp Hạng Elo';
const pageDescription =
  'Chơi Cờ Úp (Jieqi) trực tuyến miễn phí không cần tải app. Luật 30 quân úp ngẫu nhiên, quân úp đi đúng luật Cờ Tướng, Sĩ và Tượng ở sân nhà không qua sông, ghép trận Elo và đấu AI Cờ Úp 4 cấp độ.';

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: {
    canonical: '/co-up',
  },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: `${SITE_URL}/co-up`,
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

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Cờ Úp Online', item: `${SITE_URL}/co-up` },
      ],
    },
    {
      '@type': 'WebPage',
      name: pageTitle,
      description: pageDescription,
      url: `${SITE_URL}/co-up`,
      image: OG_IMAGE_URL,
      inLanguage: 'vi-VN',
    },
  ],
};

export default function CoUpPage() {
  return (
    <SeoPageShell
      breadcrumbs={[{ label: 'Trang chủ', href: '/' }, { label: 'Cờ Úp Online (Jieqi)' }]}
      playHref="/?variant=jieqi"
      playLabel="Chơi Cờ Úp ngay"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <article className="space-y-10">
        <header className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-xs font-semibold text-[var(--text-accent)]">
            <span>Biến thể Jieqi chuẩn Việt Nam</span>
          </div>
          <h1 className="font-heading font-bold text-2xl sm:text-4xl tracking-tight text-[var(--text-primary)]">
            Chơi Cờ Úp Online Miễn Phí (Jieqi)
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-3xl">
            Cờ Úp mang đến sự kịch tính bất ngờ ngay từ nước đi đầu tiên: 30 quân cờ được tráo ngẫu
            nhiên và úp kín, mỗi bước mở quân đều có thể lật ngược cục diện. Đấu xếp hạng Elo Cờ Úp
            riêng biệt, rủ bạn bè bằng mã phòng 6 ký tự hoặc luyện với AI chuyên biệt cho Cờ Úp.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              href="/?variant=jieqi"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-sm transition-colors"
            >
              Vào bàn Cờ Úp ngay
            </Link>
            <Link
              href="/luat-choi"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-sm transition-colors"
            >
              So sánh với luật Cờ Ngửa
            </Link>
          </div>
        </header>

        <section aria-labelledby="jieqi-rules-heading" className="space-y-4">
          <h2
            id="jieqi-rules-heading"
            className="font-heading font-bold text-xl sm:text-2xl text-[var(--text-primary)]"
          >
            6 Quy Tắc Cốt Lõi Của Cờ Úp Chuẩn
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {JIEQI_RULES.map((rule, idx) => (
              <div
                key={rule.title}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-2"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[var(--bg-surface-active)] border border-[var(--border-strong)] text-xs font-mono font-bold text-[var(--text-accent)] flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <h3 className="font-semibold text-sm sm:text-base text-[var(--text-primary)]">
                    {rule.title}
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  {rule.summary}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="jieqi-modes-heading" className="space-y-4">
          <h2
            id="jieqi-modes-heading"
            className="font-heading font-bold text-xl sm:text-2xl text-[var(--text-primary)]"
          >
            Tính Năng Nổi Bật Khi Đánh Cờ Úp Trên Xiangqi Master
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-5 space-y-1.5">
              <h3 className="font-semibold text-sm text-[var(--text-primary)]">
                Hệ thống Elo Cờ Úp riêng biệt
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Điểm xếp hạng Elo và bảng xếp hạng Kỳ Vương của Cờ Úp được tính độc lập hoàn toàn
                với Cờ Ngửa, phản ánh chính xác thực lực từng thể loại.
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-5 space-y-1.5">
              <h3 className="font-semibold text-sm text-[var(--text-primary)]">
                Bảo mật quân úp phía máy chủ
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Khi đấu trực tuyến, danh tính quân úp chỉ tồn tại trên máy chủ và chỉ tiết lộ đúng
                khi quân được lật hoặc bị ăn theo đúng góc nhìn của người chơi.
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-5 space-y-1.5">
              <h3 className="font-semibold text-sm text-[var(--text-primary)]">
                AI Cờ Úp 4 cấp độ
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Luyện tư duy xác suất và kiểm soát quân mở với máy AI chạy trên Web Worker mượt mà,
                từ Nhập môn đến Kiện tướng.
              </p>
            </div>
          </div>
        </section>
      </article>
    </SeoPageShell>
  );
}
