'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import AppLayout from '@/components/AppLayout'
import { KeyIcon, LockClosedIcon, TrashIcon, UserPlusIcon } from '@heroicons/react/24/outline'

interface Entry {
  id: string
  email: string
  note: string | null
  addedBy: string | null
  createdAt: string
  lastLoginAt: string | null
}

export default function AdminAccessPage() {
  const router = useRouter()
  const [data, setData] = useState<{ owner: string; canManage: boolean; entries: Entry[] } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/access')
      if (res.status === 403) { router.replace('/admin/verify'); return }
      if (!res.ok) throw new Error('Failed to load')
      setData(await res.json())
    } catch {
      setError('Could not load the whitelist.')
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => { load() }, [load])

  const addEntry = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    setSaving(true); setError(''); setNotice('')
    try {
      const res = await fetch('/api/admin/access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), note: note.trim() || undefined }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) { setError(body.error || 'Could not add that email.'); return }
      setNotice(
        body.userExists
          ? `${email.trim()} whitelisted and promoted to admin. They will be asked for an emailed code on their next admin visit.`
          : `${email.trim()} whitelisted. It will become admin the first time that account signs in.`
      )
      setEmail(''); setNote('')
      await load()
    } catch {
      setError('Network error — try again.')
    } finally {
      setSaving(false)
    }
  }

  const removeEntry = async (target: string) => {
    if (!window.confirm(`Remove admin access for ${target}? Their admin sessions are revoked immediately.`)) return
    setError(''); setNotice('')
    try {
      const res = await fetch(`/api/admin/access?email=${encodeURIComponent(target)}`, { method: 'DELETE' })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) { setError(body.error || 'Could not remove.'); return }
      setNotice(`${target} removed from the whitelist.`)
      await load()
    } catch {
      setError('Network error — try again.')
    }
  }

  const lockNow = async () => {
    await fetch('/api/admin/auth/logout', { method: 'POST' }).catch(() => {})
    window.location.href = '/'
  }

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto p-6">
        <div className="flex items-start justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-black text-white tracking-tight flex items-center gap-3">
              <KeyIcon className="w-8 h-8 text-indigo-400" />
              Admin Access
            </h1>
            <p className="text-gray-400 mt-2 text-sm max-w-2xl">
              Only the owner account and the emails listed here can open the admin panel. Every admin also has to enter a
              6-digit code emailed to them (valid 10 minutes) before any admin page loads.
            </p>
          </div>
          <button
            onClick={lockNow}
            className="shrink-0 flex items-center gap-2 rounded-lg border border-gray-700 px-3 py-2 text-sm text-gray-300 hover:bg-gray-800"
          >
            <LockClosedIcon className="w-4 h-4" />
            Lock admin panel
          </button>
        </div>

        {error && <p className="mb-4 rounded-lg border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-300">{error}</p>}
        {notice && <p className="mb-4 rounded-lg border border-emerald-800 bg-emerald-950/50 px-3 py-2 text-sm text-emerald-300">{notice}</p>}

        {loading ? (
          <div className="flex justify-center h-48 items-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-400" />
          </div>
        ) : data && (
          <>
            <div className="rounded-2xl border border-gray-700 bg-gray-800 overflow-hidden mb-8">
              <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-700">
                <div className="min-w-0">
                  <p className="text-white font-semibold truncate">{data.owner}</p>
                  <p className="text-gray-400 text-xs">Owner &mdash; always allowed, cannot be removed</p>
                </div>
                <span className="text-xs font-semibold uppercase tracking-wide rounded-full bg-indigo-900/50 text-indigo-300 px-2.5 py-0.5">owner</span>
              </div>
              {data.entries.length === 0 ? (
                <p className="px-5 py-6 text-sm text-gray-400">
                  No other admins whitelisted yet. Add an email below to let someone else into the admin panel.
                </p>
              ) : data.entries.map((e) => (
                <div key={e.id} className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-700 last:border-b-0">
                  <div className="min-w-0">
                    <p className="text-white font-medium truncate">{e.email}</p>
                    <p className="text-gray-400 text-xs">
                      {e.note ? `${e.note} · ` : ''}
                      Added {new Date(e.createdAt).toLocaleDateString()}
                      {e.addedBy ? ` by ${e.addedBy}` : ''}
                      {e.lastLoginAt ? ` · Last verified ${new Date(e.lastLoginAt).toLocaleString()}` : ' · Never verified'}
                    </p>
                  </div>
                  {data.canManage && (
                    <button
                      onClick={() => removeEntry(e.email)}
                      className="flex items-center gap-1 rounded-lg border border-red-900 px-2.5 py-1.5 text-xs font-medium text-red-300 hover:bg-red-950/50"
                    >
                      <TrashIcon className="w-4 h-4" />
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>

            {data.canManage ? (
              <form onSubmit={addEntry} className="rounded-2xl border border-gray-700 bg-gray-800 p-5 space-y-4">
                <h2 className="text-white font-semibold flex items-center gap-2">
                  <UserPlusIcon className="w-5 h-5 text-indigo-400" />
                  Whitelist an admin
                </h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="person@example.com"
                    className="rounded-lg border border-gray-600 bg-gray-900 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none"
                    required
                  />
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Note (optional) — e.g. trusted moderator"
                    className="rounded-lg border border-gray-600 bg-gray-900 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving || !email.trim()}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {saving ? 'Adding…' : 'Add to whitelist'}
                </button>
                <p className="text-xs text-gray-400">
                  If the account doesn&apos;t exist yet, they are promoted to admin automatically the first time they sign in with that Google email.
                </p>
              </form>
            ) : (
              <p className="text-sm text-gray-400">Only the owner account can add or remove whitelisted admins.</p>
            )}
          </>
        )}
      </div>
    </AppLayout>
  )
}
