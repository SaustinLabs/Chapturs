import type { Metadata } from 'next'
import localFont from 'next/font/local'
import { cookies, headers } from 'next/headers'
import './globals.css'
import { AuthProvider } from '@/components/AuthProvider'
import { ToastProvider } from '@/components/ui/Toast'
import { I18nProvider } from '@/components/I18nProvider'
import { LOCALE_COOKIE, isLocale, DEFAULT_LOCALE, alternateLanguages, translate } from '@/lib/i18n'
import { getServerLocale } from '@/lib/i18n-server'
import { OG_LOCALES } from '@/lib/metadata-i18n'
import { validateEnvironment } from '@/lib/config'
import { auth } from '@/auth-edge'
import ChunkRecovery from '@/components/ChunkRecovery'
import PageViewTracker from '@/components/PageViewTracker'
import AppShell from '@/components/AppShell'

// Self-hosted Inter via npm — no outbound Google Fonts request at build time
const inter = localFont({
  src: '../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  variable: '--font-inter',
  display: 'swap',
  weight: '100 900',
})


export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale()
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key)
  return {
    metadataBase: new URL('https://chapturs.com'),
    title: {
      template: '%s | Chapturs',
      default: t('meta.home.title'),
    },
    description: t('meta.home.description'),
    icons: {
      icon: '/logo.png',
      apple: '/logo.png',
    },
    openGraph: {
      title: 'Chapturs',
      description: t('meta.home.ogDescription'),
      url: 'https://chapturs.com',
      siteName: 'Chapturs',
      images: [
        {
          url: '/og-image.jpg',
          width: 1200,
          height: 630,
          alt: t('meta.home.ogImageAlt'),
        },
      ],
      locale: OG_LOCALES[locale],
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: t('meta.home.twitterTitle'),
      description: t('meta.home.ogDescription'),
      images: ['/og-image.jpg'],
    },
    alternates: {
      canonical: 'https://chapturs.com',
      languages: alternateLanguages('/'),
    },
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
    verification: {
      other: {
        'google-adsense-account': 'ca-pub-5320775955237091',
      },
    },
  }
}

// Validate environment on startup
validateEnvironment();

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  // Site language: /xx/ URL prefix (set by middleware) wins, then the
  // cookie set by <LocaleSwitcher/>; falls back to English.
  const hdrs = await headers()
  const headerLocale = hdrs.get('x-chapturs-locale')
  const cookieStore = await cookies()
  const cookieLocale = cookieStore.get(LOCALE_COOKIE)?.value
  const locale = isLocale(headerLocale) ? headerLocale : isLocale(cookieLocale) ? cookieLocale : DEFAULT_LOCALE

  return (
    <html lang={locale} className={`h-full dark ${inter.className}`}>
      <head>
        <link
          rel="preconnect"
          href="https://fonts.googleapis.com"
        />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Crimson+Text:ital,wght@0,400;0,700;1,400&family=EB+Garamond:ital,wght@0,400;0,700;1,400&family=Lora:ital,wght@0,400;0,700;1,400&family=Merriweather:ital,wght@0,400;0,700;1,400&family=Playfair+Display:ital,wght@0,400;0,700;1,400&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className={`font-sans h-full ${inter.className}`}>
        <ChunkRecovery />
        <PageViewTracker />
        <AuthProvider session={session}>
          <I18nProvider locale={locale}>
            <ToastProvider>
              <AppShell>{children}</AppShell>
            </ToastProvider>
          </I18nProvider>
        </AuthProvider>
      </body>
    </html>
  )
}
