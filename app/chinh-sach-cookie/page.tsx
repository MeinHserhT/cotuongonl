import type { Metadata } from 'next';
import Link from 'next/link';
import { SeoPageShell } from '@/components/SeoPageShell';
import {
  LEGAL_EFFECTIVE_DATE,
  OG_IMAGE_PATH,
  SITE_NAME,
  SITE_URL,
} from '@/lib/site-config';

const pageTitle = 'Chính Sách Cookie & Bộ Nhớ Trình Duyệt';
const pageDescription =
  'Danh sách đầy đủ các mục bộ nhớ trình duyệt thiết yếu mà Cờ Tướng - Xiangqi Master sử dụng. Ứng dụng không đặt cookie quảng cáo hay phân tích hành vi.';

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: { canonical: '/chinh-sach-cookie' },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: `${SITE_URL}/chinh-sach-cookie`,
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
        { '@type': 'ListItem', position: 2, name: 'Chính sách Cookie', item: `${SITE_URL}/chinh-sach-cookie` },
      ],
    },
    {
      '@type': 'WebPage',
      name: pageTitle,
      description: pageDescription,
      url: `${SITE_URL}/chinh-sach-cookie`,
      inLanguage: 'vi-VN',
      isPartOf: { '@id': `${SITE_URL}/#website` },
    },
  ],
};

const STORAGE_ROWS = [
  {
    key: 'xiangqi_color_mode, xiangqi_board_theme, xiangqi_enable_*, xiangqi_show_eval_bar, xiangqi_mute_opponent_reactions',
    kind: 'localStorage (Thiết yếu)',
    purpose: 'Ghi nhớ giao diện Sáng/Tối, mặt bàn cờ, âm thanh, rung, thanh đánh giá thế trận, tắt biểu cảm đối thủ và hồ cá Koi.',
    retention: 'Cho đến khi bạn tự xóa',
  },
  {
    key: 'xq_player_name, xq_player_elo_*, xq_player_stats_*, xq_casual_stats_*',
    kind: 'localStorage (Thiết yếu)',
    purpose: 'Lưu tên hiển thị, điểm Elo cục bộ và thống kê ván đấu thường khi chơi không đăng nhập.',
    retention: 'Cho đến khi bạn tự xóa',
  },
  {
    key: 'cotuong_trainer_*',
    kind: 'localStorage (Thiết yếu)',
    purpose: 'Lưu danh sách thế cờ đã giải, khai cuộc đã thuộc và chuỗi ngày luyện tập.',
    retention: 'Cho đến khi bạn tự xóa',
  },
  {
    key: 'xq_mp_client_id, xq_online_session, chunk_*_reload',
    kind: 'sessionStorage (Thiết yếu)',
    purpose: 'Duy trì kết nối, khôi phục phòng đấu trực tuyến khi tải lại tab và chống lặp tải lại sau cập nhật phiên bản.',
    retention: 'Tự xóa khi đóng tab',
  },
  {
    key: 'firebaseLocalStorageDb, xq_auth_active',
    kind: 'IndexedDB / localStorage (Thiết yếu)',
    purpose: 'Duy trì phiên đăng nhập Firebase Authentication khi bạn chủ động đăng nhập.',
    retention: 'Cho đến khi đăng xuất hoặc xóa tài khoản',
  },
] as const;

export default function CookiePolicyPage() {
  return (
    <SeoPageShell
      breadcrumbs={[{ label: 'Trang chủ', href: '/' }, { label: 'Chính sách Cookie' }]}
      playHref="/"
      playLabel="Vào bàn cờ"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <article className="space-y-10 max-w-[65ch]">
        <header className="space-y-3 border-b border-[var(--border-default)] pb-6">
          <h1 className="font-heading font-bold text-[length:var(--text-step-display)] tracking-[-0.025em] leading-[1.18] text-[var(--text-primary)]">
            Chính sách Cookie &amp; Bộ nhớ trình duyệt
          </h1>
          <p className="text-[length:var(--text-step-sm)] text-[var(--text-muted)]">
            Hiệu lực từ ngày {LEGAL_EFFECTIVE_DATE} · Áp dụng cho {SITE_NAME}
          </p>
          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
            {SITE_NAME} <strong className="text-[var(--text-primary)]">không sử dụng</strong> cookie
            quảng cáo, cookie phân tích hành vi (như Google Analytics / Google Tag Manager) hay mã
            theo dõi chéo trang. Do chỉ sử dụng bộ nhớ trình duyệt thiết yếu để vận hành trò chơi,
            trang web không cần làm phiền bạn bằng biểu ngữ xin chấp thuận cookie tiếp thị.
          </p>
        </header>

        <section className="space-y-4" aria-labelledby="cookie-inventory">
          <h2
            id="cookie-inventory"
            className="font-heading font-bold text-[length:var(--text-step-heading)] text-[var(--text-primary)]"
          >
            1. Các mục lưu trữ thiết yếu đang sử dụng
          </h2>
          <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-hidden">
            <dl className="divide-y divide-[var(--border-default)]">
              {STORAGE_ROWS.map((row) => (
                <div key={row.key} className="p-4 sm:p-5 space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <dt className="font-mono text-[length:var(--text-step-sm)] font-semibold text-[var(--text-primary)] break-all">
                      {row.key}
                    </dt>
                    <span className="text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)]">
                      {row.kind}
                    </span>
                  </div>
                  <dd className="text-[length:var(--text-step-sm)] text-[var(--text-secondary)] leading-relaxed">
                    {row.purpose} <span className="text-[var(--text-muted)]">({row.retention}.)</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="space-y-3" aria-labelledby="cookie-control">
          <h2
            id="cookie-control"
            className="font-heading font-bold text-[length:var(--text-step-heading)] text-[var(--text-primary)]"
          >
            2. Cách xóa bộ nhớ trình duyệt
          </h2>
          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
            Bạn có thể xóa toàn bộ dữ liệu ứng dụng lưu trên trình duyệt bất kỳ lúc nào bằng nút{' '}
            <strong className="text-[var(--text-primary)]">Xóa dữ liệu cục bộ</strong> (hoặc{' '}
            <strong className="text-[var(--text-primary)]">Xóa tài khoản</strong>) trong Hồ sơ kỳ
            thủ, hoặc qua phần cài đặt dữ liệu trang web của trình duyệt.
          </p>
          <p className="text-[length:var(--text-step-sm)] text-[var(--text-muted)] pt-2">
            Xem thêm:{' '}
            <Link
              href="/chinh-sach-bao-mat"
              className="font-medium text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)]"
            >
              Chính sách bảo mật
            </Link>{' '}
            ·{' '}
            <Link
              href="/dieu-khoan"
              className="font-medium text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)]"
            >
              Điều khoản sử dụng
            </Link>
          </p>
        </section>
      </article>
    </SeoPageShell>
  );
}
