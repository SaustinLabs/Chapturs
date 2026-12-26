'use client'

import { useEffect, useState } from 'react'
import BaseBlock from './BaseBlock'
import { QuestionMarkCircleIcon } from '@heroicons/react/24/outline'
import { useT } from '@/components/I18nProvider'

export interface FaqItem {
  q: string
  a: string
}

export interface FaqBlockData {
  title?: string
  items?: FaqItem[]
  allowQuestions?: boolean // let readers submit questions from the profile
}

interface ReaderQuestion {
  id: string
  question: string
  answer: string | null
  askerName: string | null
  answeredAt: string | null
}

interface FaqBlockProps {
  data: FaqBlockData
  width?: number
  height?: number
  isOwner?: boolean
  onDelete?: () => void
  onExpand?: (direction: 'width' | 'height') => void
  authorId?: string // authors.id of the profile owner (for reader questions)
}

/**
 * FaqBlock - author FAQ. Manual Q&A entries (edited in the block config) plus,
 * optionally, reader-submitted questions the author chose to answer.
 * Native <details> so it works without JS state. Default 1x2.
 */
export default function FaqBlock({
  data,
  width = 1,
  height = 2,
  isOwner = false,
  onDelete,
  onExpand,
  authorId
}: FaqBlockProps) {
  const { t } = useT()
  const manualItems = (data.items || []).filter((i) => i.q?.trim() && i.a?.trim())
  const allowQuestions = !!data.allowQuestions
  const title = data.title || 'Author FAQ'

  const [readerQs, setReaderQs] = useState<ReaderQuestion[]>([])
  const [askText, setAskText] = useState('')
  const [asking, setAsking] = useState(false)
  const [askMsg, setAskMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [needSignIn, setNeedSignIn] = useState(false)

  useEffect(() => {
    if (!authorId) return
    let cancelled = false
    fetch(`/api/profile-questions?authorId=${encodeURIComponent(authorId)}`)
      .then((r) => (r.ok ? r.json() : { questions: [] }))
      .then((d) => {
        if (!cancelled) setReaderQs(d.questions || [])
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [authorId])

  const submitQuestion = async () => {
    if (!authorId) return
    setAskMsg(null)
    setNeedSignIn(false)
    if (askText.trim().length < 5) {
      setAskMsg({ kind: 'err', text: t('faq.askShort') })
      return
    }
    setAsking(true)
    try {
      const res = await fetch('/api/profile-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ authorId, question: askText.trim() }),
      })
      const d = await res.json().catch(() => ({}))
      if (res.status === 401) {
        setNeedSignIn(true)
      } else if (!res.ok) {
        setAskMsg({ kind: 'err', text: d.error || t('faq.askError') })
      } else {
        setAskText('')
        setAskMsg({ kind: 'ok', text: t('faq.askSubmitted') })
      }
    } catch {
      setAskMsg({ kind: 'err', text: t('faq.askError') })
    } finally {
      setAsking(false)
    }
  }

  const hasAny = manualItems.length > 0 || readerQs.length > 0

  return (
    <BaseBlock
      width={width}
      height={height}
      isOwner={isOwner}
      onDelete={onDelete}
      onExpand={onExpand}
      canExpandWidth={false}
      canExpandHeight={false}
      className="overflow-hidden"
    >
      <div className="h-full w-full p-5 flex flex-col bg-gray-900">
        <div className="flex items-center gap-2 text-amber-300 mb-2">
          <QuestionMarkCircleIcon className="w-5 h-5" />
          <span className="text-xs font-semibold uppercase tracking-wide">{t('prof.faqEyebrow')}</span>
        </div>
        <h3 className="text-base font-bold text-gray-100 mb-2">{title}</h3>

        {!hasAny && !allowQuestions ? (
          <p className="text-xs text-gray-500">{t('prof.faqEmpty')}</p>
        ) : (
          <div className="flex-1 overflow-y-auto pr-1 space-y-1.5">
            {manualItems.map((item, i) => (
              <details key={`m-${i}`} className="group rounded-lg border border-gray-700/70 bg-gray-800/60 open:bg-gray-800">
                <summary className="cursor-pointer list-none px-3 py-2 text-sm font-medium text-gray-100 flex items-start justify-between gap-2">
                  <span>{item.q}</span>
                  <span className="text-gray-500 group-open:rotate-45 transition-transform text-lg leading-none">+</span>
                </summary>
                <div className="px-3 pb-3 text-sm text-gray-300 whitespace-pre-line leading-relaxed">{item.a}</div>
              </details>
            ))}
            {readerQs.map((item) => (
              <details key={`r-${item.id}`} className="group rounded-lg border border-amber-500/25 bg-gray-800/60 open:bg-gray-800">
                <summary className="cursor-pointer list-none px-3 py-2 text-sm font-medium text-gray-100 flex items-start justify-between gap-2">
                  <span>
                    <span className="block text-[10px] font-semibold uppercase tracking-wide text-amber-300/90">
                      {t('faq.readerBadge')}{item.askerName ? ` · ${item.askerName}` : ''}
                    </span>
                    {item.question}
                  </span>
                  <span className="text-gray-500 group-open:rotate-45 transition-transform text-lg leading-none">+</span>
                </summary>
                <div className="px-3 pb-3 text-sm text-gray-300 whitespace-pre-line leading-relaxed">{item.answer}</div>
              </details>
            ))}
          </div>
        )}

        {allowQuestions && authorId && (
          <div className="mt-3 pt-3 border-t border-gray-700/70">
            <p className="text-xs font-semibold text-gray-200 mb-1.5">{t('faq.askHeading')}</p>
            <textarea
              value={askText}
              onChange={(e) => setAskText(e.target.value)}
              maxLength={600}
              rows={2}
              placeholder={t('faq.askPlaceholder')}
              className="w-full px-2.5 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-100 text-sm focus:border-amber-400 focus:outline-none resize-none"
            />
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <div className="text-[11px] min-h-[1rem]">
                {needSignIn ? (
                  <a href="/auth/signin" className="text-amber-300 hover:underline">{t('faq.askSignIn')}</a>
                ) : askMsg ? (
                  <span className={askMsg.kind === 'ok' ? 'text-green-400' : 'text-red-400'}>{askMsg.text}</span>
                ) : null}
              </div>
              <button
                type="button"
                onClick={submitQuestion}
                disabled={asking}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-medium transition-colors"
              >
                {asking ? '…' : t('faq.askSubmit')}
              </button>
            </div>
          </div>
        )}
      </div>
    </BaseBlock>
  )
}
