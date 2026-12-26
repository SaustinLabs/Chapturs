'use client'

import { useEffect, useState } from 'react'
import { useT } from '@/components/I18nProvider'

interface PenNameState {
  penName: string
  accountName: string
  username: string
  hasAuthorProfile: boolean
}

/**
 * Settings card: edit the public author pen name (authors.displayName) without
 * touching the Google sign-in name (users.displayName).
 */
export default function PenNameSetting() {
  const { t } = useT()
  const [state, setState] = useState<PenNameState | null>(null)
  const [value, setValue] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    fetch('/api/user/pen-name')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setState(d)
          setValue(d.penName || '')
        }
      })
      .catch(() => {})
  }, [])

  const save = async () => {
    setSaving(true)
    setMessage(null)
    try {
      const res = await fetch('/api/user/pen-name', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ penName: value }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMessage({ kind: 'err', text: data.error || t('pen.error') })
      } else {
        setValue(data.penName)
        setMessage({ kind: 'ok', text: t('pen.saved') })
      }
    } catch {
      setMessage({ kind: 'err', text: t('pen.error') })
    } finally {
      setSaving(false)
    }
  }

  if (!state) return null

  return (
    <section className="mt-8 p-5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">{t('pen.title')}</h2>
      <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">{t('pen.desc')}</p>

      {!state.hasAuthorProfile ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">{t('pen.noProfile')}</p>
      ) : (
        <>
          <label htmlFor="pen-name-input" className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
            {t('pen.label')}
          </label>
          <div className="flex gap-2">
            <input
              id="pen-name-input"
              type="text"
              maxLength={60}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={state.accountName || state.username}
              className="flex-1 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm"
            />
            <button
              onClick={save}
              disabled={saving || !value.trim() || value.trim() === state.penName}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
            >
              {saving ? t('pen.saving') : t('pen.save')}
            </button>
          </div>
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            {t('pen.accountNameNote')}: <span className="font-medium">{state.accountName || state.username}</span>
          </p>
          {message && (
            <p className={`mt-2 text-sm ${message.kind === 'ok' ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
              {message.text}
            </p>
          )}
        </>
      )}
    </section>
  )
}
