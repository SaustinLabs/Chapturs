'use client'

import { useCallback, useEffect, useState } from 'react'
import Modal from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { useT } from '@/components/I18nProvider'

interface FaqConfigProps {
  isOpen: boolean
  onClose: () => void
  onSave: (data: any) => void
  initialData?: any
}

interface FaqFormItem {
  q: string
  a: string
}

interface InboxQuestion {
  id: string
  question: string
  answer: string | null
  askerName: string | null
  createdAt: string
  answeredAt?: string | null
}

const inputCls =
  'w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded-lg text-gray-100 focus:border-blue-500 focus:outline-none'

export default function FaqConfig({ isOpen, onClose, onSave, initialData }: FaqConfigProps) {
  const { toast } = useToast()
  const { t } = useT()

  const [title, setTitle] = useState<string>(initialData?.title || 'Author FAQ')
  const [items, setItems] = useState<FaqFormItem[]>(initialData?.items || [])
  const [allowQuestions, setAllowQuestions] = useState<boolean>(!!initialData?.allowQuestions)

  // Reader-question inbox
  const [pending, setPending] = useState<InboxQuestion[]>([])
  const [answered, setAnswered] = useState<InboxQuestion[]>([])
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [inboxLoading, setInboxLoading] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const loadInbox = useCallback(async () => {
    setInboxLoading(true)
    try {
      const res = await fetch('/api/profile-questions/manage')
      if (res.ok) {
        const d = await res.json()
        setPending(d.pending || [])
        setAnswered(d.answered || [])
        const d0: Record<string, string> = {}
        ;(d.pending || []).forEach((q: InboxQuestion) => { if (q.answer) d0[q.id] = q.answer })
        setDrafts((prev) => ({ ...d0, ...prev }))
      }
    } catch { /* non-critical */ } finally {
      setInboxLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isOpen) return
    setTitle(initialData?.title || 'Author FAQ')
    setItems(initialData?.items?.length ? initialData.items : [{ q: '', a: '' }])
    setAllowQuestions(!!initialData?.allowQuestions)
    loadInbox()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  const updateItem = (idx: number, field: keyof FaqFormItem, value: string) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)))

  const addItem = () => setItems((prev) => [...prev, { q: '', a: '' }])
  const removeItem = (idx: number) => setItems((prev) => prev.filter((_, i) => i !== idx))

  const act = async (id: string, payload: any) => {
    setBusyId(id)
    try {
      const res = await fetch(`/api/profile-questions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(d.error || 'Could not update question')
      } else {
        await loadInbox()
        if (payload.action === 'answer') {
          setDrafts((prev) => { const n = { ...prev }; delete n[id]; return n })
        }
      }
    } catch {
      toast.error('Could not update question')
    } finally {
      setBusyId(null)
    }
  }

  const handleSave = () => {
    const cleaned = items
      .map((it) => ({ q: it.q.trim(), a: it.a.trim() }))
      .filter((it) => it.q && it.a)
    if (cleaned.length === 0 && !allowQuestions) {
      toast.warning(t('prof.faqRequired'))
      return
    }
    onSave({
      title: title.trim() || 'Author FAQ',
      items: cleaned,
      allowQuestions,
    })
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('prof.configureFaq')} size="md">
      <div className="space-y-5 max-h-[70vh] overflow-y-auto pr-1">
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">{t('prof.faqTitle')}</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
        </div>

        {/* Reader questions toggle */}
        <div className="rounded-lg border border-gray-700 bg-gray-900/60 p-4">
          <button
            type="button"
            onClick={() => setAllowQuestions((v) => !v)}
            className="flex items-start gap-3 text-left w-full"
          >
            <span
              className={`mt-0.5 w-10 h-5 rounded-full transition-colors relative shrink-0 ${
                allowQuestions ? 'bg-amber-500' : 'bg-gray-700'
              }`}
              aria-hidden
            >
              <span
                className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                  allowQuestions ? 'left-[22px]' : 'left-0.5'
                }`}
              />
            </span>
            <span>
              <span className="block text-sm font-medium text-gray-100">{t('prof.faqAllowQuestions')}</span>
              <span className="block text-xs text-gray-400 mt-1">{t('prof.faqAllowQuestionsDesc')}</span>
            </span>
          </button>

          {allowQuestions && (
            <div className="mt-4 pt-4 border-t border-gray-700/70">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-amber-300">
                  {t('prof.faqInbox')}{pending.length > 0 ? ` (${pending.length})` : ''}
                </span>
                <button
                  type="button"
                  onClick={loadInbox}
                  disabled={inboxLoading}
                  className="px-2 py-1 text-xs bg-gray-700 hover:bg-gray-600 rounded disabled:opacity-50"
                >
                  {t('prof.faqRefresh')}
                </button>
              </div>

              {inboxLoading && pending.length === 0 && answered.length === 0 ? (
                <p className="text-xs text-gray-500">…</p>
              ) : pending.length === 0 ? (
                <p className="text-xs text-gray-500">{t('prof.faqInboxEmpty')}</p>
              ) : (
                <div className="space-y-3">
                  {pending.map((q) => (
                    <div key={q.id} className="rounded-lg border border-amber-500/30 bg-gray-900 p-3 space-y-2">
                      <div className="text-[11px] text-gray-400">
                        {q.askerName || t('faq.askerAnon')}
                      </div>
                      <p className="text-sm text-gray-100">{q.question}</p>
                      <textarea
                        value={drafts[q.id] ?? ''}
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        rows={3}
                        className={`${inputCls} text-sm`}
                        placeholder={t('prof.faqAnswerPlaceholder')}
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          disabled={busyId === q.id}
                          onClick={() => act(q.id, { action: 'dismiss' })}
                          className="px-3 py-1.5 text-xs bg-gray-700 hover:bg-gray-600 rounded disabled:opacity-50"
                        >
                          {t('prof.faqDismiss')}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === q.id || !(drafts[q.id] || '').trim()}
                          onClick={() => act(q.id, { action: 'answer', answer: drafts[q.id] || '' })}
                          className="px-3 py-1.5 text-xs bg-amber-600 hover:bg-amber-500 rounded text-white font-medium disabled:opacity-50"
                        >
                          {t('prof.faqPublish')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {answered.length > 0 && (
                <div className="mt-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">
                    {t('prof.faqAnsweredSection')} ({answered.length})
                  </div>
                  <div className="space-y-2">
                    {answered.map((q) => (
                      <div key={q.id} className="rounded-lg border border-gray-700 bg-gray-900/70 p-3">
                        <p className="text-xs font-medium text-gray-200">{q.question}</p>
                        <p className="text-xs text-gray-400 mt-1 whitespace-pre-line">{q.answer}</p>
                        <div className="flex justify-end mt-2">
                          <button
                            type="button"
                            disabled={busyId === q.id}
                            onClick={() => act(q.id, { action: 'unpublish' })}
                            className="px-2 py-1 text-[11px] bg-gray-700 hover:bg-gray-600 rounded disabled:opacity-50"
                          >
                            {t('prof.faqUnpublish')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-medium text-gray-300">{t('prof.faqItems')}</label>
            <button type="button" onClick={addItem} className="px-2 py-1 text-xs bg-gray-700 hover:bg-gray-600 rounded">
              {t('prof.faqAdd')}
            </button>
          </div>
          <div className="space-y-3">
            {items.map((it, idx) => (
              <div key={idx} className="rounded-lg border border-gray-700 bg-gray-900/50 p-3 space-y-2">
                <div className="flex items-start gap-2">
                  <input
                    value={it.q}
                    onChange={(e) => updateItem(idx, 'q', e.target.value)}
                    className={inputCls}
                    placeholder={t('prof.faqQuestion')}
                  />
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      className="text-red-400 hover:text-red-300 text-xl leading-none px-1"
                      title={t('library.remove')}
                      aria-label={t('library.remove')}
                    >
                      ×
                    </button>
                  )}
                </div>
                <textarea
                  value={it.a}
                  onChange={(e) => updateItem(idx, 'a', e.target.value)}
                  className={`${inputCls} font-sans text-sm`}
                  placeholder={t('prof.faqAnswer')}
                  rows={3}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-gray-700">
          <button onClick={onClose} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm font-medium transition-colors">
            {t('canvas.cancel')}
          </button>
          <button onClick={handleSave} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium transition-colors">
            {t('canvas.save')}
          </button>
        </div>
      </div>
    </Modal>
  )
}
