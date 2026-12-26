'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useT } from '@/components/I18nProvider'

interface WorldWork {
  id: string
  title: string
  authorName: string
}

interface MyWork {
  id: string
  title: string
}

interface Props {
  worldId: string
  works: WorldWork[]
  myWorks: MyWork[]
  maxWorksPerWriter: number
  canAttach: boolean
}

export default function AttachedWorksPanel({ worldId, works, myWorks, maxWorksPerWriter, canAttach }: Props) {
  const { t } = useT()
  const [workId, setWorkId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const attach = async () => {
    if (!workId) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`/api/living-world/${worldId}/works`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workId }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : t('wv.attachError'))
        return
      }
      window.location.reload()
    } catch {
      setError(t('wv.attachError'))
    } finally {
      setBusy(false)
    }
  }

  const detach = async (id: string) => {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`/api/living-world/${worldId}/works?workId=${encodeURIComponent(id)}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(typeof data.error === 'string' ? data.error : t('wv.attachError'))
        return
      }
      window.location.reload()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-6 pb-16 pt-2">
      <div className="rounded-xl border border-gray-800 bg-gray-900 p-6">
        <h2 className="text-lg font-bold text-white mb-4">{t('wv.attachedWorks')}</h2>
        {works.length === 0 ? (
          <p className="text-sm text-gray-400 mb-4">{t('wv.noAttachedWorks')}</p>
        ) : (
          <ul className="divide-y divide-gray-800 mb-4">
            {works.map((w) => (
              <li key={w.id} className="py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <Link href={`/story/${w.id}`} className="font-medium text-gray-100 hover:text-indigo-300">
                    {w.title}
                  </Link>
                  <span className="text-xs text-gray-500 ml-2">{w.authorName}</span>
                </div>
                {canAttach && (
                  <button
                    onClick={() => detach(w.id)}
                    disabled={busy}
                    className="flex-shrink-0 text-xs text-red-400 hover:text-red-300 disabled:opacity-50"
                  >
                    {t('wv.detach')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {canAttach && (
          <>
            <p className="text-xs text-gray-500 mb-2">{t('wv.attachHint', { n: maxWorksPerWriter })}</p>
            <div className="flex flex-wrap gap-2">
              <select
                value={workId}
                onChange={(e) => setWorkId(e.target.value)}
                className="flex-1 min-w-[200px] rounded-lg bg-gray-800 border border-gray-700 px-3 py-2 text-sm text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">{t('wv.attachWork')}</option>
                {myWorks.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.title}
                  </option>
                ))}
              </select>
              <button
                onClick={attach}
                disabled={busy || !workId || myWorks.length === 0}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium transition-colors"
              >
                {busy ? t('wv.attaching') : t('wv.attachWork')}
              </button>
            </div>
          </>
        )}
        {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
      </div>
    </div>
  )
}
