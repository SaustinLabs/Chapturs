'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useT } from '@/components/I18nProvider'

interface WorkOption {
  id: string
  title: string
  status: string
}

interface Props {
  worldId: string
  works: WorkOption[]
}

export default function JoinWorldForm({ worldId, works }: Props) {
  const { t } = useT()
  const [workId, setWorkId] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch(`/api/living-world/${worldId}/join-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workId: workId || undefined, message: message.trim() || undefined }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : t('wv.joinError'))
        return
      }
      setDone(true)
    } catch {
      setError(t('wv.joinError'))
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <div className="rounded-xl border border-green-800 bg-green-950/40 p-6">
        <p className="text-green-200 font-medium">{t('wv.joinSuccess')}</p>
        <Link href="/worlds" className="inline-block mt-4 text-sm text-indigo-400 hover:text-indigo-300">
          {t('wv.browseWorlds')} →
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label htmlFor="join-work" className="block text-sm font-medium text-gray-300 mb-1.5">
          {t('wv.joinWorkLabel')}
        </label>
        <select
          id="join-work"
          value={workId}
          onChange={(e) => setWorkId(e.target.value)}
          className="w-full rounded-lg bg-gray-900 border border-gray-700 px-3 py-2.5 text-sm text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">{t('wv.joinWorkNone')}</option>
          {works.map((w) => (
            <option key={w.id} value={w.id}>
              {w.title}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="join-message" className="block text-sm font-medium text-gray-300 mb-1.5">
          {t('wv.joinMessageLabel')}
        </label>
        <textarea
          id="join-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={6}
          maxLength={1500}
          placeholder={t('wv.joinMessagePlaceholder')}
          className="w-full rounded-lg bg-gray-900 border border-gray-700 px-3 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <p className="mt-1 text-xs text-gray-500">{message.length}/1500</p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-800 bg-red-950/40 px-4 py-3 text-sm text-red-200">{error}</div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium text-sm transition-colors"
      >
        {submitting ? t('wv.joinSending') : t('wv.joinSubmit')}
      </button>
    </form>
  )
}
