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

const pageTitle = 'Điều Khoản Sử Dụng Dịch Vụ Trực Tuyến';
const pageDescription =
  'Điều khoản sử dụng dịch vụ miễn phí Cờ Tướng - Xiangqi Master, quy tắc chơi công bằng, độ tuổi sử dụng, bản quyền tài nguyên và thông tin liên hệ.';

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: { canonical: '/dieu-khoan' },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: `${SITE_URL}/dieu-khoan`,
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
        { '@type': 'ListItem', position: 2, name: 'Điều khoản sử dụng', item: `${SITE_URL}/dieu-khoan` },
      ],
    },
    {
      '@type': 'WebPage',
      name: pageTitle,
      description: pageDescription,
      url: `${SITE_URL}/dieu-khoan`,
      inLanguage: 'vi-VN',
      isPartOf: { '@id': `${SITE_URL}/#website` },
    },
  ],
};

export default function TermsOfServicePage() {
  return (
    <SeoPageShell
      breadcrumbs={[{ label: 'Trang chủ', href: '/' }, { label: 'Điều khoản sử dụng' }]}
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
            Điều khoản sử dụng
          </h1>
          <p className="text-[length:var(--text-step-sm)] text-[var(--text-muted)]">
            Hiệu lực từ ngày {LEGAL_EFFECTIVE_DATE} · Đơn vị vận hành: {OPERATOR_NAME} ({OPERATOR_LOCATION})
          </p>
          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
            Khi truy cập hoặc tạo tài khoản trên {SITE_NAME}, bạn đồng ý tuân thủ các điều khoản
            dưới đây.
          </p>
        </header>

        <section className="space-y-3" aria-labelledby="terms-free">
          <h2
            id="terms-free"
            className="font-heading font-bold text-[length:var(--text-step-heading)] text-[var(--text-primary)]"
          >
            1. Dịch vụ miễn phí &amp; không thu phí ẩn
          </h2>
          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
            {SITE_NAME} được cung cấp hoàn toàn <strong className="text-[var(--text-primary)]">miễn phí</strong>,
            không có gói trả phí, không mua vật phẩm trong ứng dụng và không thu bất kỳ khoản phí ẩn
            nào. Vì không phát sinh giao dịch thanh toán, chính sách hoàn tiền hiện không áp dụng;
            nếu trong tương lai có tính năng trả phí, bảng giá và điều kiện hoàn tiền sẽ
            được công bố rõ trước khi áp dụng.
          </p>
        </section>

        <section className="space-y-3" aria-labelledby="terms-eligibility">
          <h2
            id="terms-eligibility"
            className="font-heading font-bold text-[length:var(--text-step-heading)] text-[var(--text-primary)]"
          >
            2. Độ tuổi &amp; tài khoản
          </h2>
          <ul className="space-y-1.5 text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed list-disc pl-5">
            <li>
              Bạn cần từ 16 tuổi trở lên, hoặc có sự đồng ý của cha mẹ / người giám hộ hợp pháp, để
              tạo tài khoản trực tuyến.
            </li>
            <li>
              Bạn chịu trách nhiệm bảo mật thông tin đăng nhập và hoạt động phát sinh từ tài khoản
              của mình.
            </li>
            <li>
              Bạn có thể tự xóa tài khoản và toàn bộ dữ liệu bất kỳ lúc nào trong mục Hồ sơ kỳ thủ.
            </li>
          </ul>
        </section>

        <section className="space-y-3" aria-labelledby="terms-fairplay">
          <h2
            id="terms-fairplay"
            className="font-heading font-bold text-[length:var(--text-step-heading)] text-[var(--text-primary)]"
          >
            3. Quy tắc chơi công bằng &amp; ứng xử
          </h2>
          <ul className="space-y-1.5 text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed list-disc pl-5">
            <li>
              Không sử dụng phần mềm cờ tướng bên ngoài (engine/bot) để gian lận trong các trận đấu
              xếp hạng Elo trực tuyến.
            </li>
            <li>
              Không cố tình tạo nhiều tài khoản để thao túng điểm Elo, không gửi spam hoặc tấn công
              máy chủ WebSocket/API.
            </li>
            <li>
              Giữ tên hiển thị và tin nhắn trong phòng đấu văn minh, không xúc phạm hay quấy rối kỳ
              thủ khác.
            </li>
          </ul>
        </section>

        <section className="space-y-3" aria-labelledby="terms-ip">
          <h2
            id="terms-ip"
            className="font-heading font-bold text-[length:var(--text-step-heading)] text-[var(--text-primary)]"
          >
            4. Bản quyền &amp; ghi công tài nguyên bên thứ ba
          </h2>
          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
            Mã nguồn dự án được phát hành theo giấy phép MIT tại{' '}
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)]"
            >
              GitHub
            </a>
            . Ứng dụng không sử dụng ảnh stock thương mại; các tài nguyên và nguồn cảm hứng bên thứ
            ba được ghi công rõ ràng dưới đây:
          </p>
          <ul className="space-y-1.5 text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed list-disc pl-5">
            <li>
              <strong className="text-[var(--text-primary)]">Phông chữ quân cờ Iansui:</strong>{' '}
              justfont, giấy phép mã nguồn mở SIL Open Font License 1.1.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Nền hồ cá Koi pixel-art:</strong>{' '}
              Triển khai độc lập bằng HTML5 Canvas 2D, lấy cảm hứng thẩm mỹ từ dự án Nagomi của
              Mayank Kadam.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Thành phần công tắc giao diện:</strong>{' '}
              Công tắc Ngày/Đêm (CodePen ReGGae/pen/MWOjoRL, MIT) và công tắc trượt (Uiverse.io by
              Cobp, MIT).
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Biểu tượng &amp; đồ họa:</strong>{' '}
              Biểu tượng Lucide (ISC License) cùng logo và ảnh chia sẻ do dự án tự thiết kế.
            </li>
          </ul>
        </section>

        <section className="space-y-3" aria-labelledby="terms-disclaimer">
          <h2
            id="terms-disclaimer"
            className="font-heading font-bold text-[length:var(--text-step-heading)] text-[var(--text-primary)]"
          >
            5. Miễn trừ trách nhiệm &amp; liên hệ
          </h2>
          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
            Dịch vụ được cung cấp theo nguyên trạng (&ldquo;as-is&rdquo;) cho mục đích giải trí và
            luyện tập cờ tướng. Chúng tôi cố gắng duy trì kết nối ổn định nhưng không đảm bảo dịch
            vụ không bao giờ gián đoạn khi bảo trì hoặc gặp sự cố mạng.
          </p>
          <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
            Mọi thắc mắc hoặc báo cáo vi phạm bản quyền/quyền riêng tư, vui lòng liên hệ{' '}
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
                className="font-medium text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)]"
              >
                trang GitHub của dự án
              </a>
            )}
            .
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
