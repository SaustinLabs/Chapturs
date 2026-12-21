/** @type {import('next').NextConfig} */
const nextConfig = {
  // Standalone output: Next.js copies only the files needed to run the app into
  // .next/standalone/. This reduces the deployed footprint and cuts startup memory
  // because Node.js doesn't load the full node_modules tree at boot.
  output: 'standalone',
  // Keep pdf-parse out of the webpack server bundle: bundled, Next picks the
  // browser build of pdfjs which throws "DOMMatrix is not defined" in Node.
  // Externalized, Node resolves the package's node entry and it works.
  serverExternalPackages: ['pdf-parse'],
  // Externalized packages aren't traced deeply, so ship pdfjs's canvas polyfill
  // (@napi-rs/canvas) into the standalone bundle for the PDF route.
  outputFileTracingIncludes: {
    '/api/upload/parse-document': [
      './node_modules/@napi-rs/canvas/**',
      './node_modules/@napi-rs/canvas-linux-x64-gnu/**',
      './node_modules/pdfjs-dist/**',
    ],
  },
  eslint: {
    // ESLint issues mostly resolved. Re-enable in CI after design system migration.
    ignoreDuringBuilds: true,
  },
  typescript: {
    // Type errors are now clean — strict checking enabled.
    // ignoreBuildErrors: true,  // REMOVED: all type errors fixed, Phase 0.1 complete
  },
  experimental: {
    // Cache dynamic page payloads in the client-side router for 30 s.
    // This makes back-navigation feel instant even without our module-level feed cache.
    staleTimes: {
      dynamic: 30,
    },
    // Reduces bundle size and improves build performance for these icon libraries
    optimizePackageImports: ['@heroicons/react', 'lucide-react'],
  },
  // Security headers applied to every route
  async headers() {
    const csp = [
      "default-src 'self'",
      // unsafe-inline / unsafe-eval are required by Next.js inline scripts and Tiptap
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://static.cloudflareinsights.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      [
        "img-src 'self' data: blob:",
        'https://pub-505fbfcdba444803a75ae90dd308aa04.r2.dev',
        'https://lh3.googleusercontent.com',
        'https://avatars.githubusercontent.com',
        'https://cdn.discordapp.com',
        'https://images.unsplash.com',
        'https://source.unsplash.com',
        'https://books.google.com',
        'https://books.googleusercontent.com',
        'https://www.gutenberg.org',
      ].join(' '),
      "font-src 'self' https://fonts.gstatic.com",
      "connect-src 'self' https://www.google.com/recaptcha/ https://cloudflareinsights.com https://*.r2.cloudflarestorage.com https://*.sentry.io",
      "frame-src https://www.google.com/recaptcha/ https://recaptcha.google.com/",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join('; ');

    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'X-DNS-Prefetch-Control', value: 'on' },
          { key: 'Content-Security-Policy', value: csp },
        ],
      },
    ];
  },
  // Canonical host: www must redirect to the apex before any route runs.
  // Auth.js pins the OAuth callback to AUTH_URL (https://chapturs.com), and its
  // PKCE verifier cookie is host-only — signing in from www.chapturs.com set the
  // cookie on www, the callback landed on the apex without it, and every Google
  // login attempt died with InvalidCheck ("Server error — there is a problem
  // with the server configuration").
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.chapturs.com' }],
        destination: 'https://chapturs.com/:path*',
        permanent: true,
      },
    ];
  },
  // CORS settings - restrict to production domain in production
  async rewrites() {
    return [];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'source.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'pub-505fbfcdba444803a75ae90dd308aa04.r2.dev', // Cloudflare R2 public image URLs
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com', // Google OAuth avatars
      },
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com', // GitHub OAuth avatars
      },
      {
        protocol: 'https',
        hostname: 'cdn.discordapp.com', // Discord OAuth avatars
      },
      {
        protocol: 'https',
        hostname: 'books.google.com', // Google Books API cover thumbnails
      },
      {
        protocol: 'https',
        hostname: 'books.googleusercontent.com', // Google Books cover images
      },
      {
        protocol: 'https',
        hostname: 'www.gutenberg.org', // Project Gutenberg cover images
      },
    ],
  },
};

// Sentry is not configured yet (no org/project). Wrapping is skipped to
// avoid per-request instrumentation overhead on a constrained VPS.
// Re-enable once Sentry org/project are set up.
module.exports = nextConfig;
