'use client'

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
}

interface FaqBlockProps {
  data: FaqBlockData
  width?: number
  height?: number
  isOwner?: boolean
  onDelete?: () => void
  onExpand?: (direction: 'width' | 'height') => void
}

/**
 * FaqBlock - collapsible author FAQ (e.g. "Do you use AI?", "When is the next
 * chapter?"). Native <details> so it works without JS state. Default 1x2.
 */
export default function FaqBlock({
  data,
  width = 1,
  height = 2,
  isOwner = false,
  onDelete,
  onExpand
}: FaqBlockProps) {
  const { t } = useT()
  const items = (data.items || []).filter((i) => i.q?.trim() && i.a?.trim())
  const title = data.title || 'Author FAQ'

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

        {items.length === 0 ? (
          <p className="text-xs text-gray-500">{t('prof.faqEmpty')}</p>
        ) : (
          <div className="flex-1 overflow-y-auto pr-1 space-y-1.5">
            {items.map((item, i) => (
              <details key={i} className="group rounded-lg border border-gray-700/70 bg-gray-800/60 open:bg-gray-800">
                <summary className="cursor-pointer list-none px-3 py-2 text-sm font-medium text-gray-100 flex items-start justify-between gap-2">
                  <span>{item.q}</span>
                  <span className="text-gray-500 group-open:rotate-45 transition-transform text-lg leading-none">+</span>
                </summary>
                <div className="px-3 pb-3 text-sm text-gray-300 whitespace-pre-line leading-relaxed">{item.a}</div>
              </details>
            ))}
          </div>
        )}
      </div>
    </BaseBlock>
  )
}
