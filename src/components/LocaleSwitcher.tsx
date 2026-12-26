'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LOCALES, LOCALE_COOKIE, localizedPath, stripLocalePrefix, type Locale } from '@/lib/i18n'
import { useT } from '@/components/I18nProvider'

/**
 * Site-language switcher. Writes the `chapturs_locale` cookie (1 year) and
 * refreshes server components so <html lang> and chrome strings update.
 */
export default function LocaleSwitcher({ className = '' }: { className?: string }) {
  const { locale, t } = useT()
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  const onChange = (next: string) => {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
    // Move to the locale-prefixed URL (or back to the unprefixed English one)
    // so links, shares and hreflang all stay in sync with the chosen language.
    const { path } = stripLocalePrefix(window.location.pathname)
    const target = localizedPath(next as Locale, path)
    startTransition(() => {
      router.replace(`${target}${window.location.search}${window.location.hash}`)
      router.refresh()
    })
  }

  return (
    <label className={`inline-flex items-center gap-2 ${className}`}>
      <span className="sr-only">{t('footer.language')}</span>
      <select
        aria-label={t('footer.language')}
        value={locale}
        disabled={pending}
        onChange={(e) => onChange(e.target.value)}
        className="bg-transparent border border-gray-700 rounded-md px-2 py-1 text-xs text-gray-300 dark:text-gray-300 hover:border-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        {LOCALES.map((l) => (
          <option key={l.code} value={l.code as Locale} className="bg-gray-900 text-gray-100">
            {l.native}
          </option>
        ))}
      </select>
    </label>
  )
}
