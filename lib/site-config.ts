function normalizeSiteUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    return parsed.origin;
  } catch {
    return null;
  }
}

export const SITE_URL =
  normalizeSiteUrl(process.env.APP_URL) ||
  normalizeSiteUrl(process.env.NEXT_PUBLIC_APP_URL) ||
  normalizeSiteUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
  normalizeSiteUrl(process.env.VERCEL_URL) ||
  'https://cotuong-online.web.app';

export const SITE_NAME = 'Cờ Tướng - Xiangqi Master';
export const SITE_TITLE = 'Cờ Tướng - Xiangqi Master';
export const SITE_DESCRIPTION =
  'Chơi Cờ Tướng và Cờ Úp online miễn phí. Đấu cờ tướng trực tuyến xếp hạng Elo, đấu với máy AI Kiện Tướng, tạo phòng chơi cờ cùng bạn bè.';
export const OG_IMAGE_PATH = '/og-image.png';
export const OG_IMAGE_URL = `${SITE_URL}${OG_IMAGE_PATH}`;
export const CONTENT_LAST_MODIFIED = new Date('2026-12-04T00:00:00.000Z');

export interface SeoFaqItem {
  question: string;
  answer: string;
}

/**
 * Shared verbatim between visible homepage FAQ and FAQPage JSON-LD
 * so structured data strictly matches rendered page content.
 */
export const SEO_FAQ_ITEMS: SeoFaqItem[] = [
  {
    question:
      'Chơi cờ tướng và cờ úp online trên Cờ Tướng - Xiangqi Master có miễn phí không?',
    answer:
      'Hoàn toàn miễn phí trên trình duyệt web máy tính và điện thoại, không cần tải ứng dụng. Người chơi có thể đấu Cờ Tướng (Cờ Ngửa) và Cờ Úp trực tuyến, ghép trận xếp hạng Elo hoặc tạo phòng riêng 6 ký tự cùng bạn bè.',
  },
  {
    question: 'Ứng dụng hỗ trợ những chế độ chơi cờ tướng nào?',
    answer:
      'Hỗ trợ đầy đủ 3 chế độ chơi: Đấu Trực Tuyến (ghép trận xếp hạng Elo tự động tách riêng Cờ Ngửa/Cờ Úp, tạo phòng riêng và xem trực tiếp), Đấu Với Máy AI 4 cấp độ (Nhập môn, Cơ bản, Cao thủ, Kiện tướng) và Đấu 2 Người trên cùng một thiết bị.',
  },
  {
    question: 'Luật Cờ Úp (Jieqi) trên trang có gì khác với Cờ Tướng truyền thống?',
    answer:
      'Trong Cờ Úp, 2 quân Tướng mở sẵn còn 30 quân còn lại được xáo trộn ngẫu nhiên và đặt úp. Ở nước đi đầu tiên, quân úp đi theo luật của vị trí gốc rồi lập tức lật mở mặt thật; sau khi mở, Sĩ được đi chéo toàn bàn và Tượng được phép qua sông.',
  },
];
