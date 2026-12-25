'use client'

import { createContext, useContext, useMemo } from 'react'
import { DEFAULT_LOCALE, isLocale, translate, type Locale, type TranslationKey } from '@/lib/i18n'

type I18nContextValue = {
  locale: Locale
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nContextValue>({
  locale: DEFAULT_LOCALE,
  t: (key) => translate(DEFAULT_LOCALE, key),
})

export function I18nProvider({ locale, children }: { locale?: string | null; children: React.ReactNode }) {
  const value = useMemo<I18nContextValue>(() => {
    const loc: Locale = isLocale(locale) ? locale : DEFAULT_LOCALE
    return { locale: loc, t: (key, vars) => translate(loc, key, vars) }
  }, [locale])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useT() {
  return useContext(I18nContext)
}
