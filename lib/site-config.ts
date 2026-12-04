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
