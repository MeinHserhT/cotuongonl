import type { Metadata } from 'next';
import Link from 'next/link';
import { SeoPageShell } from '@/components/SeoPageShell';
import { SmoothAnchorLink } from '@/components/ui/SmoothAnchorLink';
import { JIEQI_COMPARISON_ROWS, JIEQI_RULES } from '@/lib/xiangqi-rules-content';
import { SITE_NAME, SITE_URL, OG_IMAGE_PATH, OG_IMAGE_URL } from '@/lib/site-config';

const pageTitle = 'Chơi Cờ Úp Online (Jieqi) Xếp Hạng Elo';
const pageDescription =
  'Chơi Cờ Úp (Jieqi) trực tuyến miễn phí không cần tải app: 30 quân úp ngẫu nhiên, Sĩ và Tượng không qua sông, ghép trận Elo và đấu AI 4 cấp độ.';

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
      isPartOf: { '@id': `${SITE_URL}/#website` },
    },
  ],
};

export default function CoUpPage() {
  return (
    <SeoPageShell
      breadcrumbs={[{ label: 'Trang chủ', href: '/' }, { label: 'Cờ Úp (Jieqi)' }]}
      playHref="/?variant=jieqi"
      playLabel="Chơi Cờ Úp ngay"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <article className="space-y-14">
        <header className="space-y-5">
          <h1 className="font-heading font-bold text-[length:var(--text-step-display)] tracking-[-0.025em] leading-[1.18] text-[var(--text-primary)] max-w-3xl">
            Chơi Cờ Úp trực tuyến chuẩn luật Jieqi
          </h1>
          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
            Cờ Úp mang đến sự bất ngờ ngay từ nước đi đầu tiên: 30 quân cờ được xáo trộn ngẫu
            nhiên và úp kín, mỗi bước mở quân đều có thể xoay chuyển cục diện. Đấu xếp hạng Elo Cờ
            Úp riêng biệt, rủ bạn bè bằng mã phòng 6 ký tự hoặc luyện với AI chuyên biệt cho Cờ Úp.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link
              href="/?variant=jieqi"
              className="min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-semibold text-[length:var(--text-step-body)] active:scale-[var(--press-scale)] transition-[background-color,transform] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Chơi Cờ Úp ngay
            </Link>
            <Link
              href="/luat-choi"
              className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              So sánh với luật Cờ Ngửa
            </Link>
          </div>

          <nav
            aria-label="Mục lục trang Cờ Úp"
            className="mt-6 border-y border-[var(--border-default)] flex flex-wrap items-center gap-x-6 gap-y-1 text-[length:var(--text-step-sm)]"
          >
            <SmoothAnchorLink
              href="#quy-tac-co-up"
              className="min-h-[44px] inline-flex items-center font-medium text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Sáu quy tắc cốt lõi
            </SmoothAnchorLink>
            <SmoothAnchorLink
              href="#so-sanh-co-up"
              className="min-h-[44px] inline-flex items-center font-medium text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              So sánh Cờ Ngửa và Cờ Úp
            </SmoothAnchorLink>
            <SmoothAnchorLink
              href="#che-do-dau-co-up"
              className="min-h-[44px] inline-flex items-center font-medium text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Thi đấu Elo và AI Cờ Úp
            </SmoothAnchorLink>
          </nav>
        </header>

        <section
          id="quy-tac-co-up"
          aria-labelledby="jieqi-rules-heading"
          className="space-y-5"
        >
          <h2
            id="jieqi-rules-heading"
            className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
          >
            Sáu quy tắc cốt lõi của Cờ Úp chuẩn
          </h2>
          <ol className="divide-y divide-[var(--border-default)] border-y border-[var(--border-default)]">
            {JIEQI_RULES.map((rule) => (
              <li
                key={rule.title}
                className="py-5 grid grid-cols-1 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] gap-2 md:gap-8 items-baseline"
              >
                <h3 className="font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-primary)]">
                  {rule.title}
                </h3>
                <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
                  {rule.summary}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section
          id="so-sanh-co-up"
          aria-labelledby="jieqi-comparison-heading"
          className="space-y-5"
        >
          <h2
            id="jieqi-comparison-heading"
            className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
          >
            Khác biệt giữa Cờ Ngửa và Cờ Úp
          </h2>
          <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-hidden">
            <div
              aria-hidden="true"
              className="hidden md:grid md:grid-cols-[12rem_minmax(0,1fr)_minmax(0,1fr)] gap-6 px-6 py-3.5 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[length:var(--text-step-sm)] font-semibold text-[var(--text-muted)]"
            >
              <span>Tiêu chí</span>
              <span>Cờ Tướng (Cờ Ngửa)</span>
              <span>Cờ Úp (Jieqi)</span>
            </div>
            <dl className="divide-y divide-[var(--border-default)]">
              {JIEQI_COMPARISON_ROWS.map((row) => (
                <div
                  key={row.criterion}
                  className="px-5 py-4 md:px-6 grid grid-cols-1 md:grid-cols-[12rem_minmax(0,1fr)_minmax(0,1fr)] gap-3 md:gap-6 items-baseline"
                >
                  <dt className="font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-primary)]">
                    {row.criterion}
                  </dt>
                  <dd className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
                    <span className="block text-[length:var(--text-step-sm)] font-semibold text-[var(--text-muted)] mb-0.5 md:sr-only">
                      Cờ Tướng (Cờ Ngửa):{' '}
                    </span>
                    {row.standard}
                  </dd>
                  <dd className="text-[length:var(--text-step-body)] text-[var(--text-primary)] leading-relaxed">
                    <span className="block text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] mb-0.5 md:sr-only">
                      Cờ Úp (Jieqi):{' '}
                    </span>
                    {row.jieqi}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section
          id="che-do-dau-co-up"
          aria-labelledby="jieqi-modes-heading"
          className="space-y-6"
        >
          <h2
            id="jieqi-modes-heading"
            className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
          >
            Thi đấu và luyện tập Cờ Úp trên Xiangqi Master
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-8 items-start">
            <div className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
              <h3 className="font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-primary)]">
                Bảo mật quân úp phía máy chủ và bảng Elo độc lập
              </h3>
              <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
                Khi đấu trực tuyến, danh tính toàn bộ quân úp chỉ được lưu trên máy chủ và chỉ tiết
                lộ đúng thời điểm quân được lật hoặc bị ăn theo góc nhìn hợp lệ của từng người chơi.
              </p>
              <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
                Điểm xếp hạng Elo và bảng xếp hạng Kỳ Vương của Cờ Úp tách biệt hoàn toàn với Cờ
                Ngửa, phản ánh chính xác thực lực từng thể loại.
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
                <Link
                  href="/?variant=jieqi"
                  className="min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center whitespace-nowrap rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-semibold text-[length:var(--text-step-sm)] active:scale-[var(--press-scale)] transition-[background-color,transform] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  Chơi Cờ Úp ngay
                </Link>
                <Link
                  href="/co-the"
                  className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  Giải 20 thế cờ
                </Link>
                <Link
                  href="/khai-cuoc"
                  className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  Học 12 khai cuộc
                </Link>
              </div>
            </div>

            <div className="divide-y divide-[var(--border-default)] border-t lg:border-t-0 border-[var(--border-default)]">
              <div className="py-5 lg:pt-0 space-y-2">
                <h3 className="font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-primary)]">
                  AI Cờ Úp 4 cấp độ phản hồi mượt
                </h3>
                <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
                  Luyện tư duy xác suất, cách kiểm soát quân mở và ứng biến tàn cuộc với máy AI
                  4 cấp độ từ Nhập môn đến Kiện tướng mà không làm khựng bàn cờ.
                </p>
              </div>
              <div className="py-5 space-y-2">
                <h3 className="font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-primary)]">
                  Phòng đấu riêng bằng mã 6 ký tự
                </h3>
                <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
                  Tạo phòng Cờ Úp trực tuyến và gửi mã phòng 6 ký tự cho bạn bè vào bàn ngay, có
                  đồng hồ tính giờ và lưu lại toàn bộ biên bản nước đi.
                </p>
              </div>
            </div>
          </div>
        </section>
      </article>
    </SeoPageShell>
  );
}
