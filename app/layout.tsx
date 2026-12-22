import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Newsreader } from 'next/font/google';
import './globals.css';
import firebaseConfig from '../firebase-applet-config.json';

import {
  SITE_URL,
  SITE_NAME,
  SITE_SHORT_NAME,
  SITE_TITLE,
  SITE_DESCRIPTION,
  OG_IMAGE_PATH,
} from '@/lib/site-config';

const configuredAuthDomain = (() => {
  const raw = (
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() ||
    firebaseConfig.authDomain ||
    ''
  ).toLowerCase();
  return /^[a-z0-9.-]+$/.test(raw) && !raw.includes('..')
    ? raw
    : 'hello-world-2a393.firebaseapp.com';
})();

const allowedScriptHostsJson = JSON.stringify({
  'apis.google.com': 1,
  [configuredAuthDomain]: 1,
});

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
    template: `%s | ${SITE_SHORT_NAME}`,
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

const siteJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/apple-icon`,
      },
      sameAs: ['https://github.com/MeinHserhT/cotuongonl'],
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      inLanguage: 'vi-VN',
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
  ],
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
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd).replace(/</g, '\\u003c') }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  if (window.trustedTypes && window.trustedTypes.createPolicy && !window.trustedTypes.defaultPolicy) {
                    var allowedScriptHosts = ${allowedScriptHostsJson};
                    var blockedTags = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, BASE: 1, META: 1, LINK: 1, SVG: 1, MATH: 1, TEMPLATE: 1, NOSCRIPT: 1 };
                    var urlAttrs = { href: 1, src: 1, action: 1, formaction: 1, 'xlink:href': 1, poster: 1, background: 1 };
                    var emptyScriptTag = '<script>' + '<' + '/script>';
                    var allowedJsonLdSinks = {
                      'HTMLScriptElement text': 1,
                      'HTMLScriptElement textContent': 1,
                      'HTMLScriptElement innerText': 1,
                      'HTMLScriptElement innerHTML': 1
                    };
                    function serializeSafeSchemaOrgJsonLd(raw) {
                      if (raw.length < 2 || raw.length > 262144 || raw.charCodeAt(0) !== 123 || raw.charCodeAt(raw.length - 1) !== 125 || raw.indexOf('<') !== -1) {
                        return null;
                      }
                      try {
                        var parsed = JSON.parse(raw);
                        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed['@context'] === 'https://schema.org') {
                          return JSON.stringify(parsed).replace(/</g, '\\\\u003c');
                        }
                      } catch (e) {}
                      return null;
                    }
                    var parsePolicy = null;
                    try {
                      parsePolicy = window.trustedTypes.createPolicy('xq#parse', {
                        createHTML: function(s) { return String(s == null ? '' : s); }
                      });
                    } catch (e) {}
                    window.trustedTypes.createPolicy('default', {
                      createHTML: function(input) {
                        var raw = String(input == null ? '' : input);
                        if (raw === emptyScriptTag) {
                          return emptyScriptTag;
                        }
                        if (raw.length > 262144) {
                          throw new TypeError('Blocked oversized untrusted HTML');
                        }
                        var safeJsonLd = serializeSafeSchemaOrgJsonLd(raw);
                        if (safeJsonLd !== null) {
                          return safeJsonLd;
                        }
                        if (typeof DOMParser !== 'function' || !parsePolicy) {
                          return raw.replace(/[<>]/g, '');
                        }
                        var getAttrNames = Element.prototype.getAttributeNames;
                        var getAttr = Element.prototype.getAttribute;
                        var removeAttr = Element.prototype.removeAttribute;
                        var removeEl = Element.prototype.remove;
                        var doc = new DOMParser().parseFromString(parsePolicy.createHTML(raw), 'text/html');
                        var elements = doc.body.querySelectorAll('*');
                        for (var i = elements.length - 1; i >= 0; i--) {
                          var el = elements[i];
                          var upperTag = (el.nodeName || '').toUpperCase();
                          var isForeignNs = Boolean(el.namespaceURI && el.namespaceURI !== 'http://www.w3.org/1999/xhtml');
                          if (isForeignNs || blockedTags[upperTag]) {
                            removeEl.call(el);
                            continue;
                          }
                          var attrNames = getAttrNames.call(el);
                          for (var j = attrNames.length - 1; j >= 0; j--) {
                            var attrName = attrNames[j];
                            var lower = attrName.toLowerCase();
                            if (lower.indexOf('on') === 0 || lower === 'srcdoc') {
                              removeAttr.call(el, attrName);
                              continue;
                            }
                            if (urlAttrs[lower]) {
                              var attrVal = getAttr.call(el, attrName) || '';
                              var cleaned = attrVal.replace(/[\\x00-\\x20]+/g, '').toLowerCase();
                              if (cleaned.indexOf('javascript:') === 0 || cleaned.indexOf('vbscript:') === 0 || cleaned.indexOf('data:') === 0) {
                                removeAttr.call(el, attrName);
                              }
                            }
                          }
                        }
                        return doc.body.innerHTML;
                      },
                      createScript: function(input, type, sink) {
                        var raw = String(input == null ? '' : input);
                        if (allowedJsonLdSinks[sink]) {
                          var safeJsonLd = serializeSafeSchemaOrgJsonLd(raw);
                          if (safeJsonLd !== null) {
                            return safeJsonLd;
                          }
                        }
                        throw new TypeError('Blocked untrusted dynamic script');
                      },
                      createScriptURL: function(input) {
                        var parsed = new URL(input, window.location.origin);
                        if (parsed.origin === window.location.origin || parsed.protocol === 'blob:' || (parsed.protocol === 'https:' && allowedScriptHosts[parsed.hostname.toLowerCase()] === 1)) {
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
              })();
            `,
          }}
        />
      </head>
      <body className="antialiased bg-[var(--bg-canvas)] text-[var(--text-primary)] selection:bg-[var(--accent)] selection:text-[var(--text-inverse)]" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
