import Link from 'next/link';
import { OPENING_CATALOG } from '@/lib/xiangqi-openings';
import { SmoothAnchorLink } from '@/components/ui/SmoothAnchorLink';
import { CONTACT_EMAIL, OPERATOR_NAME, REPO_URL } from '@/lib/site-config';

const FEATURED_OPENING_IDS = [
  'trung-phao',
  'binh-phong-ma',
  'thuan-phao',
  'nghich-phao',
  'tien-nhan-chi-lo',
  'phi-tuong-cuoc',
];

export function SeoHomeSection() {
  const featuredOpenings = FEATURED_OPENING_IDS.map((id) => OPENING_CATALOG[id]).filter(
    Boolean
  );
  const totalOpenings = Object.keys(OPENING_CATALOG).length;

  return (
    <div className="relative z-10 w-full border-t border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-primary)] [content-visibility:auto] [contain-intrinsic-size:auto_900px]">
      <section
        aria-labelledby="home-guide-heading"
        className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-12"
      >
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-8 lg:gap-10 items-start">
          <div className="space-y-4">
            <h2
              id="home-guide-heading"
              className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
            >
              Chơi Cờ Tướng và Cờ Úp trực tuyến ngay trên trình duyệt
            </h2>
            <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
              Đánh Cờ Tướng (Xiangqi) và Cờ Úp (Jieqi) trực tiếp trên máy tính lẫn
              điện thoại mà không cần cài đặt. Bàn cờ áp dụng đầy đủ luật chuẩn quốc tế: lộ mặt
              tướng, khốn bí, trường chiếu 3 lần và cơ chế sương mù thông tin cho Cờ Úp.
            </p>
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-[var(--border-default)]">
              <div className="space-y-2 pt-4">
                <h3 className="font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-primary)]">
                  Cờ Thế sát chiêu hàng ngày
                </h3>
                <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
                  Giải 20 thế cờ tướng kinh điển từ 1 đến 3 nước chiếu bí ngay trên bàn cờ tương
                  tác và duy trì chuỗi ngày luyện tập.
                </p>
                <Link
                  href="/co-the"
                  className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  Giải cờ thế ngay
                </Link>
              </div>

              <div className="space-y-2 pt-4">
                <h3 className="font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-primary)]">
                  Cẩm nang {totalOpenings} thế khai cuộc
                </h3>
                <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed">
                  Nguyên lý xuất quân, luyện đi từng nước trực tiếp và bày sẵn thế trận đấu với AI
                  4 cấp độ từ Nhập môn đến Kiện tướng.
                </p>
                <Link
                  href="/khai-cuoc"
                  className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  Mở cẩm nang khai cuộc
                </Link>
              </div>

              <div className="space-y-2 pt-4 sm:col-span-2 sm:border-t sm:border-[var(--border-subtle)]">
                <h3 className="font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-primary)]">
                  Luật chơi Cờ Tướng và Cờ Úp
                </h3>
                <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
                  Cách đi cả 7 loại quân (Tướng, Sĩ, Tượng, Mã, Xe, Pháo, Tốt), luật cản chân mã,
                  mắt tượng và trường chiếu.
                </p>
                <Link
                  href="/luat-choi"
                  className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  Đọc hướng dẫn luật chơi
                </Link>
              </div>
            </div>
          </div>

          <aside
            aria-labelledby="home-jieqi-heading"
            className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 sm:p-7 space-y-4"
          >
            <h3
              id="home-jieqi-heading"
              className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
            >
              Cờ Úp trực tuyến (Jieqi)
            </h3>
            <p className="text-[length:var(--text-step-body)] text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
              30 quân được xáo trộn ngẫu nhiên và úp kín. Quân úp đi nước đầu theo đúng luật Cờ
              Tướng rồi lập tức lật mặt thật; Sĩ và Tượng mở ở sân nhà không được qua sông. Điểm
              xếp hạng Elo Cờ Úp được tính độc lập hoàn toàn với Cờ Ngửa.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link
                href="/?variant=jieqi"
                className="min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-semibold text-[length:var(--text-step-sm)] active:scale-[var(--press-scale)] transition-[background-color,transform] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
              >
                Chơi Cờ Úp ngay
              </Link>
              <Link
                href="/co-up"
                className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
              >
                Xem chi tiết luật Cờ Úp
              </Link>
            </div>
          </aside>
        </div>

        <div className="space-y-4 pt-2 border-t border-[var(--border-default)]">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pt-6">
            <h2
              id="home-openings-heading"
              className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
            >
              Khai cuộc cờ tướng phổ biến
            </h2>
            <Link
              href="/khai-cuoc"
              className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Xem tất cả <span className="tabular-nums mx-1">{totalOpenings}</span> thế khai cuộc
            </Link>
          </div>

          <ul
            aria-labelledby="home-openings-heading"
            className="grid grid-cols-1 md:grid-cols-2 gap-x-8 border-t border-[var(--border-default)]"
          >
            {featuredOpenings.map((opening) => (
              <li
                key={opening.id}
                className="border-b border-[var(--border-subtle)]"
              >
                <Link
                  href={`/khai-cuoc/${opening.id}`}
                  className="group min-h-[56px] py-3.5 px-2 -mx-2 rounded-[var(--radius-sm)] hover:bg-[var(--bg-surface)] flex items-baseline justify-between gap-4 transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  <div className="min-w-0 space-y-0.5">
                    <span className="block font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-primary)] group-hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease">
                      {opening.nameVn}
                    </span>
                    <span className="block text-[length:var(--text-step-sm)] text-[var(--text-secondary)]">
                      {opening.tagline}
                    </span>
                  </div>
                  <span className="font-piece text-[length:var(--text-step-body)] text-[var(--text-muted)] shrink-0">
                    {opening.nameCn}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <footer
        aria-label="Thông tin bản quyền và liên kết"
        className="border-t border-[var(--border-default)] bg-[var(--bg-surface-subtle)]"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-3 text-[length:var(--text-step-sm)] text-[var(--text-muted)]">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <p className="leading-relaxed">
              Vận hành bởi <span className="font-medium text-[var(--text-secondary)]">{OPERATOR_NAME}</span>
              {' · '}
              {CONTACT_EMAIL ? (
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="min-h-[28px] inline-flex items-center font-medium text-[var(--text-secondary)] hover:text-[var(--text-accent)] underline underline-offset-4 transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  {CONTACT_EMAIL}
                </a>
              ) : (
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[28px] inline-flex items-center font-medium text-[var(--text-secondary)] hover:text-[var(--text-accent)] underline underline-offset-4 transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  Mã nguồn GitHub
                </a>
              )}
              {' · '}
              Nền hồ cá Koi lấy cảm hứng từ{' '}
              <a
                href="https://github.com/msk1039/nagomi"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[28px] inline-flex items-center font-medium text-[var(--text-secondary)] hover:text-[var(--text-accent)] underline underline-offset-4 transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
              >
                Nagomi
              </a>
              .
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-medium text-[var(--text-secondary)]">
              <Link
                href="/co-the"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
              >
                Cờ Thế
              </Link>
              <Link
                href="/co-up"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
              >
                Cờ Úp
              </Link>
              <Link
                href="/luat-choi"
                className="min-h-[44px] inline-flex items-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
              >
                Luật chơi
              </Link>
              <Link
                href="/khai-cuoc"
                className="min-h-[44px] inline-flex items-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
              >
                12 khai cuộc
              </Link>
              <Link
                href="/chinh-sach-bao-mat"
                className="min-h-[44px] inline-flex items-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
              >
                Bảo mật
              </Link>
              <Link
                href="/dieu-khoan"
                className="min-h-[44px] inline-flex items-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
              >
                Điều khoản
              </Link>
              <Link
                href="/chinh-sach-cookie"
                className="min-h-[44px] inline-flex items-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
              >
                Cookie
              </Link>
              <SmoothAnchorLink
                href="#top"
                className="min-h-[44px] inline-flex items-center text-[var(--text-muted)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
              >
                Quay lại bàn cờ
              </SmoothAnchorLink>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
