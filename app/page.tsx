import type { Metadata } from 'next';
import { XiangqiClientPage } from '@/components/XiangqiClientPage';
import { SeoHomeSection } from '@/components/SeoHomeSection';
import {
  OG_IMAGE_URL,
  SITE_DESCRIPTION,
  SITE_TITLE,
  SITE_URL,
} from '@/lib/site-config';

export const metadata: Metadata = {
  alternates: {
    canonical: '/',
    languages: {
      'vi-VN': '/',
      'x-default': '/',
    },
  },
};

const homeGameJsonLd = {
  '@context': 'https://schema.org',
  '@type': ['VideoGame', 'WebApplication'],
  name: SITE_TITLE,
  alternateName: [
    'Cờ Tướng Online',
    'Chơi Cờ Tướng',
    'Cờ Úp Online',
    'Game Cờ Tướng Miễn Phí',
  ],
  url: SITE_URL,
  image: OG_IMAGE_URL,
  screenshot: OG_IMAGE_URL,
  description: SITE_DESCRIPTION,
  keywords:
    'cờ tướng, chơi cờ, chơi cờ tướng, cờ tướng online, cờ úp, cờ úp online, đấu cờ tướng, cờ tướng AI, xiangqi, jieqi',
  genre: ['Board Game', 'Strategy Game', 'Xiangqi', 'Jieqi', 'Chinese Chess'],
  gamePlatform: ['Web Browser', 'Mobile Web', 'Desktop'],
  applicationCategory: 'GameApplication',
  operatingSystem: 'All',
  inLanguage: 'vi-VN',
  playMode: ['MultiPlayer', 'SinglePlayer', 'CoOp'],
  publisher: { '@id': `${SITE_URL}/#organization` },
  featureList: [
    'Chơi Cờ Tướng (Cờ Ngửa) và Cờ Úp (Jieqi) trực tuyến miễn phí',
    'Ghép trận đấu xếp hạng Elo tự động công bằng theo thể loại cờ',
    'Đấu với máy AI 4 cấp độ từ Nhập Môn đến Kiện Tướng',
    'Đấu 2 người trên cùng thiết bị và tạo phòng đấu bạn bè',
    'Cẩm nang khai cuộc cờ tướng, biên bản kỳ phổ chuẩn và xem trực tiếp',
  ],
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'VND',
    availability: 'https://schema.org/InStock',
  },
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeGameJsonLd).replace(/</g, '\\u003c') }}
      />
      <XiangqiClientPage />
      <SeoHomeSection />
    </>
  );
}
