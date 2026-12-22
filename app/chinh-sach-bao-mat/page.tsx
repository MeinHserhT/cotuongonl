import type { Metadata } from 'next';
import Link from 'next/link';
import { SeoPageShell } from '@/components/SeoPageShell';
import {
  CONTACT_EMAIL,
  LEGAL_EFFECTIVE_DATE,
  OG_IMAGE_PATH,
  OPERATOR_LOCATION,
  OPERATOR_NAME,
  REPO_URL,
  SITE_NAME,
  SITE_URL,
} from '@/lib/site-config';

const pageTitle = 'Chính Sách Bảo Mật & Quyền Dữ Liệu';
const pageDescription =
  'Chi tiết dữ liệu Cờ Tướng - Xiangqi Master thu thập, mục đích sử dụng, bên thứ ba xử lý và cách xóa toàn bộ dữ liệu tài khoản.';

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: { canonical: '/chinh-sach-bao-mat' },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: `${SITE_URL}/chinh-sach-bao-mat`,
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
        { '@type': 'ListItem', position: 2, name: 'Chính sách bảo mật', item: `${SITE_URL}/chinh-sach-bao-mat` },
      ],
    },
    {
      '@type': 'WebPage',
      name: pageTitle,
      description: pageDescription,
      url: `${SITE_URL}/chinh-sach-bao-mat`,
      inLanguage: 'vi-VN',
      isPartOf: { '@id': `${SITE_URL}/#website` },
    },
  ],
};

export default function PrivacyPolicyPage() {
  return (
    <SeoPageShell
      breadcrumbs={[{ label: 'Trang chủ', href: '/' }, { label: 'Chính sách bảo mật' }]}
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
            Chính sách bảo mật
          </h1>
          <p className="text-[length:var(--text-step-sm)] text-[var(--text-muted)] [overflow-wrap:anywhere]">
            Hiệu lực từ ngày {LEGAL_EFFECTIVE_DATE} · Áp dụng cho {SITE_NAME} ({SITE_URL})
          </p>
          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
            Bạn có thể chơi Cờ Tướng, Cờ Úp, giải Cờ Thế và luyện Khai Cuộc ngay trên trình duyệt mà
            không cần tạo tài khoản. Trang này giải thích rõ những dữ liệu tối thiểu được xử lý khi
            bạn chọn đăng nhập hoặc chơi trực tuyến.
          </p>
        </header>

        <section className="space-y-3" aria-labelledby="privacy-operator">
          <h2
            id="privacy-operator"
            className="font-heading font-bold text-[length:var(--text-step-heading)] text-[var(--text-primary)]"
          >
            1. Đơn vị vận hành &amp; liên hệ
          </h2>
          <ul className="space-y-1.5 text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed list-disc pl-5">
            <li>
              <strong className="text-[var(--text-primary)]">Đơn vị vận hành:</strong>{' '}
              {OPERATOR_NAME}
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Khu vực hoạt động:</strong>{' '}
              {OPERATOR_LOCATION}
            </li>
            <li className="[overflow-wrap:anywhere]">
              <strong className="text-[var(--text-primary)]">Kênh liên hệ về quyền riêng tư:</strong>{' '}
              {CONTACT_EMAIL ? (
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="font-medium text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] [overflow-wrap:anywhere]"
                >
                  {CONTACT_EMAIL}
                </a>
              ) : (
                <a
                  href={`${REPO_URL}/issues`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] [overflow-wrap:anywhere]"
                >
                  GitHub Issues ({REPO_URL})
                </a>
              )}
            </li>
          </ul>
        </section>

        <section className="space-y-3" aria-labelledby="privacy-data">
          <h2
            id="privacy-data"
            className="font-heading font-bold text-[length:var(--text-step-heading)] text-[var(--text-primary)]"
          >
            2. Dữ liệu chúng tôi thu thập (tối thiểu cần thiết)
          </h2>
          <ul className="space-y-2 text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed list-disc pl-5">
            <li>
              <strong className="text-[var(--text-primary)]">Chơi không đăng nhập:</strong> Không
              thu thập thông tin cá nhân lên máy chủ. Tùy chọn giao diện, Elo cục bộ và tiến độ luyện
              tập chỉ lưu trong bộ nhớ trình duyệt của bạn.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Khi đăng nhập (Email / Google / Khách):</strong>{' '}
              Lưu mã định danh tài khoản (UID), tên hiển thị, địa chỉ email (chỉ khi đăng nhập bằng
              Email hoặc Google), điểm Elo Cờ Ngửa / Cờ Úp, lịch sử trận đấu, ván cờ đã lưu, danh
              sách bạn bè và tiến độ Cờ Thế/Khai Cuộc. Ứng dụng không lưu ảnh đại diện Google, số
              điện thoại hay thông tin thanh toán.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Dữ liệu tạm thời khi đấu trực tuyến:</strong>{' '}
              Địa chỉ IP được xử lý tạm thời trong RAM để giới hạn tần suất chống spam (không ghi vào
              cơ sở dữ liệu). Tin nhắn trò chuyện trong phòng tối đa 50 tin và tự xóa khi phòng đóng.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Không theo dõi quảng cáo:</strong> Trang
              web không chạy Google Analytics, Google Tag Manager, pixel quảng cáo hay bán dữ liệu
              cho bên thứ ba. Xem thêm tại{' '}
              <Link
                href="/chinh-sach-cookie"
                className="font-medium text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)]"
              >
                Chính sách Cookie &amp; Bộ nhớ trình duyệt
              </Link>
              .
            </li>
          </ul>
        </section>

        <section className="space-y-3" aria-labelledby="privacy-third-party">
          <h2
            id="privacy-third-party"
            className="font-heading font-bold text-[length:var(--text-step-heading)] text-[var(--text-primary)]"
          >
            3. Bên thứ ba xử lý dữ liệu
          </h2>
          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
            Để vận hành đăng nhập và đấu trực tuyến, ứng dụng chỉ sử dụng các hạ tầng thiết yếu sau:
          </p>
          <ul className="space-y-1.5 text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed list-disc pl-5">
            <li>
              <strong className="text-[var(--text-primary)]">Firebase Authentication &amp; Cloud Firestore (Google LLC):</strong>{' '}
              Xác thực tài khoản và đồng bộ hồ sơ, lịch sử đấu, ván cờ đã lưu và bạn bè.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Hạ tầng máy chủ web &amp; WebSocket (Vercel / Render / Koyeb):</strong>{' '}
              Phục vụ giao diện và truyền nước đi thời gian thực.
            </li>
          </ul>
        </section>

        <section className="space-y-3" aria-labelledby="privacy-email">
          <h2
            id="privacy-email"
            className="font-heading font-bold text-[length:var(--text-step-heading)] text-[var(--text-primary)]"
          >
            4. Email &amp; thông báo tiếp thị
          </h2>
          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
            Chúng tôi <strong className="text-[var(--text-primary)]">không</strong> gửi bản tin,
            email quảng cáo hay email tiếp thị. Email duy nhất có thể được gửi tới hộp thư của bạn
            là email đặt lại mật khẩu do chính bạn chủ động yêu cầu qua Firebase Authentication.
          </p>
        </section>

        <section className="space-y-3" aria-labelledby="privacy-children">
          <h2
            id="privacy-children"
            className="font-heading font-bold text-[length:var(--text-step-heading)] text-[var(--text-primary)]"
          >
            5. Quyền riêng tư của trẻ em
          </h2>
          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
            Việc đăng ký tài khoản yêu cầu người dùng từ 16 tuổi trở lên, hoặc có sự đồng ý của cha
            mẹ / người giám hộ hợp pháp (phù hợp quy định bảo vệ dữ liệu cá nhân hiện hành). Người
            chơi nhỏ tuổi có thể chơi trực tiếp với máy hoặc 2 người trên cùng thiết bị mà không cần
            đăng ký tài khoản. Nếu phát hiện trẻ em cung cấp thông tin cá nhân mà chưa được đồng ý,
            vui lòng liên hệ để chúng tôi xóa ngay lập tức.
          </p>
        </section>

        <section className="space-y-3" aria-labelledby="privacy-deletion">
          <h2
            id="privacy-deletion"
            className="font-heading font-bold text-[length:var(--text-step-heading)] text-[var(--text-primary)]"
          >
            6. Quyền kiểm soát &amp; xóa dữ liệu của bạn
          </h2>
          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
            Bạn có toàn quyền tự xóa tài khoản và dữ liệu bất cứ lúc nào ngay trong ứng dụng:
          </p>
          <ol className="space-y-1.5 text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed list-decimal pl-5">
            <li>
              Mở <strong className="text-[var(--text-primary)]">Hồ sơ kỳ thủ</strong> ở góc trên
              bên phải bàn cờ.
            </li>
            <li>
              Chọn <strong className="text-[var(--text-primary)]">Xóa tài khoản</strong> (khi đã
              đăng nhập) hoặc{' '}
              <strong className="text-[var(--text-primary)]">Xóa dữ liệu cục bộ</strong> (khi chơi
              không đăng nhập) và xác nhận.
            </li>
            <li>
              Hệ thống sẽ xóa tài khoản Firebase Auth, ván cờ đã lưu, lịch sử trận đấu, liên kết bạn
              bè, tiến độ luyện tập và dữ liệu trình duyệt. Nếu triển khai máy chủ không cấu hình
              quyền quản trị tự động, mọi dữ liệu xếp hạng còn lưu trên máy chủ sẽ được xóa thủ công
              khi bạn gửi yêu cầu qua kênh liên hệ ở Mục 1.
            </li>
          </ol>
          <p className="text-[length:var(--text-step-sm)] text-[var(--text-muted)] pt-2">
            Xem thêm:{' '}
            <Link
              href="/dieu-khoan"
              className="font-medium text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)]"
            >
              Điều khoản sử dụng
            </Link>{' '}
            ·{' '}
            <Link
              href="/chinh-sach-cookie"
              className="font-medium text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)]"
            >
              Chính sách Cookie
            </Link>
          </p>
        </section>
      </article>
    </SeoPageShell>
  );
}
