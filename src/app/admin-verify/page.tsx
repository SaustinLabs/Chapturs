'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ShieldCheckIcon } from '@heroicons/react/24/outline'

type Status = { authenticated: boolean; allowed: boolean; verified: boolean; email: string | null } | null

export default function AdminVerifyPage() {
  const router = useRouter()
  const params = useSearchParams()
  const next = params.get('next') || '/admin'

  const [status, setStatus] = useState<Status>(null)
  const [phase, setPhase] = useState<'loading' | 'idle' | 'code' | 'sending' | 'verifying' | 'done' | 'blocked'>('loading')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [cooldown, setCooldown] = useState(0)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    let alive = true
    fetch('/api/admin/auth/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: Status) => {
        if (!alive) return
        setStatus(data)
        if (!data) { setPhase('blocked'); return }
        if (!data.authenticated) { window.location.href = '/auth/signin?callbackUrl=' + encodeURIComponent(next); return }
        if (!data.allowed) { setPhase('blocked'); return }
        if (data.verified) { router.replace(next); router.refresh(); return }
        setPhase('idle')
      })
      .catch(() => alive && setPhase('blocked'))
    return () => { alive = false }
  }, [next, router])

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setInterval(() => setCooldown((c) => (c > 0 ? c - 1 : 0)), 1000)
    return () => clearInterval(t)
  }, [cooldown])

  const sendCode = useCallback(async () => {
    setError('')
    setPhase('sending')
    try {
      const res = await fetch('/api/admin/auth/send-code', { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (res.status === 429) setCooldown(Math.ceil((data.retryAfterMs || 45000) / 1000))
        setError(data.error || 'Could not send a code.')
        setPhase('idle')
        return
      }
      setSentTo(data.sentTo || status?.email || null)
      setCooldown(45)
      setPhase('code')
      setTimeout(() => inputRef.current?.focus(), 50)
    } catch {
      setError('Network error. Try again.')
      setPhase('idle')
    }
  }, [status?.email])

  const verify = useCallback(async (value: string) => {
    const clean = value.replace(/\D/g, '')
    if (clean.length !== 6) { setError('Enter the 6-digit code.'); return }
    setError('')
    setPhase('verifying')
    try {
      const res = await fetch('/api/admin/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: clean }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setError(data.error || 'Verification failed.')
        setCode('')
        setPhase('code')
        inputRef.current?.focus()
        return
      }
      setPhase('done')
      router.replace(next)
      router.refresh()
    } catch {
      setError('Network error. Try again.')
      setPhase('code')
    }
  }, [next, router])

  const busy = phase === 'sending' || phase === 'verifying' || phase === 'loading'

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-800 bg-gray-900 p-8 shadow-xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
            <ShieldCheckIcon className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-white">Admin verification</h1>
            <p className="text-sm text-gray-400">Two-factor check for the Chapturs admin panel</p>
          </div>
        </div>

        {phase === 'blocked' ? (
          <div className="space-y-4">
            <p className="text-sm text-red-400">
              This account is not allowed into the admin panel. Admin access is limited to whitelisted emails.
            </p>
            <a href="/" className="inline-block rounded-lg bg-gray-800 px-4 py-2 text-sm font-medium text-gray-200 hover:bg-gray-700">
              Back to Chapturs
            </a>
          </div>
        ) : (
          <>
            <p className="text-sm text-gray-300 mb-5">
              {phase === 'code' || phase === 'verifying' || phase === 'done'
                ? `We emailed a 6-digit code to ${sentTo || 'your admin email'}. It expires in 10 minutes.`
                : 'For security, opening the admin panel requires a one-time code emailed to your admin address.'}
            </p>

            {phase !== 'code' && phase !== 'verifying' && phase !== 'done' && (
              <button
                onClick={sendCode}
                disabled={busy}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {phase === 'sending' ? 'Sending…' : phase === 'loading' ? 'Checking…' : 'Email me a code'}
              </button>
            )}

            {(phase === 'code' || phase === 'verifying') && (
              <form
                onSubmit={(e) => { e.preventDefault(); verify(code) }}
                className="space-y-4"
              >
                <input
                  ref={inputRef}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
                    if (pasted) { e.preventDefault(); setCode(pasted); if (pasted.length === 6) verify(pasted) }
                  }}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="••••••"
                  className="w-full rounded-lg border border-gray-700 bg-gray-950 px-4 py-3 text-center text-2xl font-semibold tracking-[0.5em] text-white placeholder-gray-600 focus:border-indigo-500 focus:outline-none"
                  aria-label="6-digit code"
                />
                <button
                  type="submit"
                  disabled={phase === 'verifying' || code.length !== 6}
                  className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {phase === 'verifying' ? 'Verifying…' : 'Verify & open admin'}
                </button>
                <button
                  type="button"
                  onClick={sendCode}
                  disabled={cooldown > 0 || busy}
                  className="w-full rounded-lg border border-gray-800 px-4 py-2 text-sm text-gray-300 hover:bg-gray-800 disabled:opacity-50"
                >
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Send a new code'}
                </button>
              </form>
            )}

            {phase === 'done' && (
              <p className="text-sm text-emerald-400">Verified — opening the admin panel…</p>
            )}

            {phase === 'idle' && cooldown > 0 && !error && (
              <p className="mt-3 text-xs text-gray-500">A code was sent recently — you can request another in {cooldown}s.</p>
            )}

            {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
          </>
        )}
      </div>
    </div>
  )
}
