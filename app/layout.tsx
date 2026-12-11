import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Newsreader } from 'next/font/google';
import './globals.css';

import {
  SITE_URL,
  SITE_NAME,
  SITE_TITLE,
  SITE_DESCRIPTION,
  OG_IMAGE_PATH,
  OG_IMAGE_URL,
} from '@/lib/site-config';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['vietnamese', 'latin'],
  weight: ['400', '600', '700'],
  display: 'swap',
  variable: '--font-be-vietnam',
});

const newsreader = Newsreader({
  subsets: ['vietnamese', 'latin'],
  weight: ['600', '700'],
  display: 'swap',
  preload: false,
  variable: '--font-newsreader',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#120E0A' },
    { media: '(prefers-color-scheme: light)', color: '#EEF2F0' },
  ],
};

export const metadata: Metadata = {
  verification: {
    google: 'yAvrW9i9Z8WcAH6NczFOhNtznW5L9KVrX92bzpNzgI0',
  },
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon', type: 'image/png', sizes: '64x64' },
    ],
    shortcut: ['/icon.svg'],
    apple: [{ url: '/apple-icon', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Cờ Tướng Master',
  },
  formatDetection: {
    telephone: false,
  },
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: 'game',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    locale: 'vi_VN',
    type: 'website',
    images: [
      {
        url: OG_IMAGE_PATH,
        width: 1200,
        height: 630,
        alt: 'Cờ Tướng & Cờ Úp Trực Tuyến Chuẩn Elo - Xiangqi Master',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE_PATH],
  },
};

const jsonLd = {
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

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${newsreader.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link
          rel="preload"
          href="/fonts/iansui-subset.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  if (window.trustedTypes && window.trustedTypes.createPolicy && !window.trustedTypes.defaultPolicy) {
                    var allowedScriptHost = /^(www\\.googletagmanager\\.com|www\\.google-analytics\\.com|apis\\.google\\.com|[a-z0-9-]+\\.firebaseapp\\.com|[a-z0-9-]+\\.googleapis\\.com)$/i;
                    window.trustedTypes.createPolicy('default', {
                      createHTML: function(input) {
                        var html = String(input == null ? '' : input);
                        var prev;
                        var pass = 0;
                        do {
                          prev = html;
                          html = html
                            .replace(/<\\s*script\\b[^>]*>[\\s\\S]*?<\\s*\\/\\s*script\\s*>/gi, '')
                            .replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, function(tag) {
                              var headMatch = tag.match(/^<\\s*\\/?[a-z0-9:-]+/i);
                              if (!headMatch) return tag;
                              var head = headMatch[0];
                              var rest = tag.slice(head.length, tag.length - 1);
                              var selfClose = /\\/\\s*$/.test(rest);
                              if (selfClose) rest = rest.replace(/\\/\\s*$/, '');
                              var cleanAttrs = rest.replace(/(?:[\\s/]+)([a-z0-9_:-]+)(?:\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>"']+)))?/gi, function(full, name, dq, sq, uq) {
                                var lower = name.toLowerCase();
                                if (/^on/.test(lower) || lower === 'srcdoc') return '';
                                var rawVal = dq !== undefined ? dq : (sq !== undefined ? sq : (uq !== undefined ? uq : ''));
                                var decoded = rawVal
                                  .replace(/&#x([0-9a-f]+);?/gi, function(_, hex) { return String.fromCharCode(parseInt(hex, 16) || 0); })
                                  .replace(/&#([0-9]+);?/g, function(_, dec) { return String.fromCharCode(parseInt(dec, 10) || 0); })
                                  .replace(/&colon;/gi, ':')
                                  .replace(/[\\x00-\\x20]+/g, '');
                                if (/^(?:java|vb)script:/i.test(decoded) || /^data:text\\/html/i.test(decoded)) return '';
                                return full;
                              });
                              return head + cleanAttrs + (selfClose ? '/>' : '>');
                            });
                          pass++;
                        } while (html !== prev && pass < 8);
                        html = html.replace(/<\\s*\\/?\\s*script\\b[^>]*>?/gi, '');
                        if (/<\\s*script\\b/i.test(html)) {
                          throw new TypeError('Blocked untrusted HTML');
                        }
                        return html;
                      },
                      createScript: function() {
                        throw new TypeError('Blocked untrusted dynamic script');
                      },
                      createScriptURL: function(input) {
                        var parsed = new URL(input, window.location.origin);
                        if (parsed.origin === window.location.origin || parsed.protocol === 'blob:' || (parsed.protocol === 'https:' && allowedScriptHost.test(parsed.hostname))) {
                          return input;
                        }
                        throw new TypeError('Blocked untrusted script URL: ' + input);
                      }
                    });
                  }
                } catch (e) {}
                try {
                  var savedTheme = localStorage.getItem('xiangqi_color_mode');
                  var theme = (savedTheme === 'light' || savedTheme === 'dark') ? savedTheme : 'dark';
                  document.documentElement.setAttribute('data-theme', theme);
                  document.documentElement.classList.remove('dark', 'light');
                  document.documentElement.classList.add(theme);
                } catch (e) {}
                function checkAndRecover(err) {
                  try {
                    var msg = (err && (err.message || (err.target && err.target.src) || '')) + '';
                    var isChunkError = /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module/i.test(msg) ||
                      (err && err.name === 'ChunkLoadError') ||
                      (err && err.target && err.target.tagName === 'SCRIPT' && /_next\\/static/i.test(err.target.src || ''));
                    if (isChunkError) {
                      var lastReload = sessionStorage.getItem('chunk_reload_ts');
                      var now = Date.now();
                      if (!lastReload || now - parseInt(lastReload, 10) > 10000) {
                        sessionStorage.setItem('chunk_reload_ts', now.toString());
                        window.location.reload();
                      }
                    }
                  } catch (e) {}
                }
                window.addEventListener('error', function(event) {
                  checkAndRecover(event.error || event);
                }, true);
                window.addEventListener('unhandledrejection', function(event) {
                  checkAndRecover(event.reason);
                });
                // Defer Google Tag Manager until real user interaction so it never blocks FCP/LCP/TBT
                var gtmLoaded = false;
                function loadGTM(evt) {
                  if (gtmLoaded || (evt && evt.isTrusted === false)) return;
                  gtmLoaded = true;
                  ['pointerdown', 'keydown', 'touchstart'].forEach(function(name) {
                    window.removeEventListener(name, loadGTM);
                  });
                  window.dataLayer = window.dataLayer || [];
                  window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
                  var j = document.createElement('script');
                  j.async = true;
                  j.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-5Z7H2M7D';
                  document.head.appendChild(j);
                }
                ['pointerdown', 'keydown', 'touchstart'].forEach(function(name) {
                  window.addEventListener(name, loadGTM, { passive: true });
                });
              })();
            `,
          }}
        />
      </head>
      <body className="antialiased bg-[var(--bg-canvas)] text-[var(--text-primary)] selection:bg-[var(--accent)] selection:text-[var(--text-inverse)]" suppressHydrationWarning>
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-5Z7H2M7D"
            height="0"
            width="0"
            style={{ display: 'none', visibility: 'hidden' }}
          />
        </noscript>
        {children}
      </body>
    </html>
  );
}
