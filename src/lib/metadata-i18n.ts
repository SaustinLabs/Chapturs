import type { Locale } from '@/lib/i18n'

/** Open Graph locale codes per site locale (og:locale uses language_TERRITORY). */
export const OG_LOCALES: Record<Locale, string> = {
  en: 'en_US',
  es: 'es_ES',
  pt: 'pt_BR',
  fr: 'fr_FR',
  de: 'de_DE',
  ja: 'ja_JP',
  zh: 'zh_CN',
}
