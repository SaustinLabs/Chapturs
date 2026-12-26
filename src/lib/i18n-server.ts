import { cookies, headers } from 'next/headers'
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  isLocale,
  translate,
  type Locale,
  type TranslationKey,
} from '@/lib/i18n'

/**
 * Resolve the visitor's locale in a server component or generateMetadata():
 * the /xx URL prefix (set by middleware as x-chapturs-locale) wins, then the
 * chapturs_locale cookie, then English. Mirrors the precedence in app/layout.tsx.
 */
export async function getServerLocale(): Promise<Locale> {
  const hdr = (await headers()).get('x-chapturs-locale')
  if (isLocale(hdr)) return hdr
  const ck = (await cookies()).get(LOCALE_COOKIE)?.value
  return isLocale(ck) ? ck : DEFAULT_LOCALE
}

/** Server-side translate bound to the request locale. `const t = await getServerT()`. */
export async function getServerT(): Promise<
  (key: TranslationKey, vars?: Record<string, string | number>) => string
> {
  const locale = await getServerLocale()
  return (key, vars) => translate(locale, key, vars)
}
