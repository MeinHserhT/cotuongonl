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
export const CONTENT_LAST_MODIFIED = new Date('2026-12-21T00:00:00.000Z');

export const REPO_URL = 'https://github.com/MeinHserhT/cotuongonl';
export const OPERATOR_NAME =
  process.env.NEXT_PUBLIC_OPERATOR_NAME?.trim() || 'MeinHserhT (Cờ Tướng - Xiangqi Master)';
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || '';
export const OPERATOR_LOCATION =
  process.env.NEXT_PUBLIC_OPERATOR_LOCATION?.trim() || 'Việt Nam';
export const LEGAL_EFFECTIVE_DATE = '21/12/2026';
