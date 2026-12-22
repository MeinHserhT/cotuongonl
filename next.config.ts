import type {NextConfig} from 'next';
import firebaseConfig from './firebase-applet-config.json';

const isProd = process.env.NODE_ENV === 'production';

function resolveConfiguredAuthDomain(): string {
  const raw = (
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() ||
    firebaseConfig.authDomain ||
    ''
  ).toLowerCase();
  if (/^[a-z0-9.-]+$/.test(raw) && !raw.includes('..')) {
    return raw;
  }
  return 'hello-world-2a393.firebaseapp.com';
}

function resolveConfiguredWsOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_WS_SERVER_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (!parsed.host || /[\s;,]/.test(parsed.host)) return null;
    if (parsed.protocol === 'ws:' || parsed.protocol === 'wss:') {
      return `${parsed.protocol}//${parsed.host}`;
    }
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      const wsProtocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${wsProtocol}//${parsed.host}`;
    }
    return null;
  } catch {
    return null;
  }
}

const configuredAuthDomainOrigin = `https://${resolveConfiguredAuthDomain()}`;
const configuredWsOrigin = resolveConfiguredWsOrigin();
const wsConnectSrc = configuredWsOrigin
  ? isProd
    ? configuredWsOrigin
    : `${configuredWsOrigin} wss: ws:`
  : isProd
    ? 'wss:'
    : 'wss: ws:';

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"} https://apis.google.com ${configuredAuthDomainOrigin}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  `connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://www.googleapis.com https://apis.google.com https://accounts.google.com ${configuredAuthDomainOrigin} ${wsConnectSrc}`,
  `frame-src 'self' ${configuredAuthDomainOrigin} https://accounts.google.com https://apis.google.com`,
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  ...(isProd ? ["require-trusted-types-for 'script'", "trusted-types default xq#parse nextjs#bundler goog#html"] : []),
].join('; ') + ';';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  experimental: {
    inlineCss: true,
    optimizePackageImports: ['lucide-react'],
  },
  async headers() {
    const securityHeaders = [
      {
        key: 'Content-Security-Policy',
        value: contentSecurityPolicy,
      },
      ...(isProd
        ? [
            {
              key: 'Strict-Transport-Security',
              value: 'max-age=63072000; includeSubDomains; preload',
            },
          ]
        : []),
      {
        key: 'X-Frame-Options',
        value: 'DENY',
      },
      {
        key: 'Cross-Origin-Opener-Policy',
        value: 'same-origin-allow-popups',
      },
      {
        key: 'X-Content-Type-Options',
        value: 'nosniff',
      },
      {
        key: 'Referrer-Policy',
        value: 'strict-origin-when-cross-origin',
      },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=()',
      },
    ];

    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      {
        source: '/(fonts|sounds|assets|switch)/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/(icon.svg|og-image.png)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },
  webpack: (config, {dev}) => {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modify: file watching is disabled to prevent flickering during agent edits.
    if (dev && process.env.DISABLE_HMR === 'true') {
      config.watchOptions = {
        ignored: /.*/,
      };
    }
    return config;
  },
};

export default nextConfig;
