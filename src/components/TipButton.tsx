'use client'

import { useEffect, useState } from 'react'
import { HeartIcon, XMarkIcon } from '@heroicons/react/24/outline'

interface TipButtonProps {
  authorId: string // Author.id or User.id — the checkout API resolves either
  workId?: string
  authorName: string
  className?: string
  label?: string
}

const PRESETS = [3, 5, 10, 25]

/**
 * "Support" / tip button. Opens a small modal with preset amounts (or custom),
 * an optional message, then redirects to Stripe Checkout via /api/tips/checkout.
 * The creator is credited by the Stripe webhook once payment completes.
 */
export default function TipButton({ authorId, workId, authorName, className, label }: TipButtonProps) {
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState<number>(5)
  const [custom, setCustom] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [thanks, setThanks] = useState(false)

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      const tip = params.get('tip')
      if (tip === 'success') {
        setThanks(true)
        params.delete('tip')
        const qs = params.toString()
        window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`)
        const t = setTimeout(() => setThanks(false), 6000)
        return () => clearTimeout(t)
      }
    } catch { /* ignore */ }
  }, [])

  const resolvedAmount = custom.trim() !== '' ? Number(custom) : amount

  const submit = async () => {
    setError(null)
    if (!Number.isFinite(resolvedAmount) || resolvedAmount < 1) {
      setError('Enter an amount of at least $1')
      return
    }
    setBusy(true)
    try {
      const res = await fetch('/api/tips/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorId,
          workId: workId || undefined,
          amount: resolvedAmount,
          message: message.trim() || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.url) {
        throw new Error(data?.error || 'Could not start checkout')
      }
      window.location.href = data.url
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start checkout')
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); setError(null) }}
        className={
          className ||
          'flex items-center justify-center space-x-2 px-6 py-3 rounded-lg border border-pink-500 text-pink-500 hover:bg-pink-50 dark:hover:bg-pink-900/20 transition-colors'
        }
      >
        <HeartIcon className="w-5 h-5" />
        <span>{label || 'Support'}</span>
      </button>

      {thanks && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-4 py-3 rounded-lg shadow-lg text-sm">
          Thank you for supporting {authorName}!
        </div>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={(e) => { if (e.target === e.currentTarget && !busy) setOpen(false) }}
        >
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-gray-800 p-6 shadow-xl">
            <div className="flex items-start justify-between mb-1">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Support {authorName}
              </h3>
              <button
                type="button"
                onClick={() => !busy && setOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                aria-label="Close"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              Send a one-time tip. The creator keeps 95% — Chapturs keeps 5% to run the platform.
            </p>

            <div className="grid grid-cols-4 gap-2 mb-3">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => { setAmount(p); setCustom('') }}
                  className={`py-2 rounded-lg border text-sm font-medium transition-colors ${
                    custom === '' && amount === p
                      ? 'border-pink-500 bg-pink-50 text-pink-600 dark:bg-pink-900/30 dark:text-pink-300'
                      : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:border-pink-400'
                  }`}
                >
                  ${p}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 mb-3">
              <span className="text-sm text-gray-500 dark:text-gray-400">$</span>
              <input
                inputMode="decimal"
                value={custom}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^0-9.]/g, '')
                  setCustom(v)
                }}
                placeholder="Custom amount"
                className="flex-1 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-pink-500"
              />
            </div>

            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, 280))}
              rows={2}
              placeholder={`Add a note for ${authorName} (optional)`}
              className="w-full px-3 py-2 mb-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-pink-500"
            />

            {error && (
              <p className="text-sm text-red-600 dark:text-red-400 mb-3">{error}</p>
            )}

            <button
              type="button"
              onClick={submit}
              disabled={busy}
              className="w-full py-2.5 rounded-lg bg-pink-600 hover:bg-pink-700 text-white font-medium transition-colors disabled:opacity-60"
            >
              {busy ? 'Opening checkout…' : `Tip $${Number.isFinite(resolvedAmount) ? resolvedAmount.toFixed(2) : '—'}`}
            </button>
            <p className="text-xs text-gray-400 mt-2 text-center">
              Secure checkout via Stripe. You don&apos;t need an account to tip.
            </p>
          </div>
        </div>
      )}
    </>
  )
}
