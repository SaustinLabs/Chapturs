'use client'

import { useEffect, useState } from 'react'
import BaseBlock from './BaseBlock'
import { CalendarDaysIcon } from '@heroicons/react/24/outline'
import { useT } from '@/components/I18nProvider'

export type ScheduleCadence = 'weekly' | 'biweekly' | 'irregular' | 'paused'

export interface ScheduleBlockData {
  title?: string
  days?: string[] // ['mon','tue','wed','thu','fri','sat','sun']
  cadence?: ScheduleCadence
  timeNote?: string // e.g. "around 6pm ET"
  statusNote?: string // e.g. "Next chapter: Friday"
}

const DAY_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

interface ScheduleBlockProps {
  data: ScheduleBlockData
  width?: number
  height?: number
  isOwner?: boolean
  onDelete?: () => void
  onExpand?: (direction: 'width' | 'height') => void
}

/**
 * UpdateScheduleBlock - tells readers when new chapters drop.
 * Default size 2x1. Pure display; edited via ScheduleBlockConfig.
 */
export default function ScheduleBlock({
  data,
  width = 2,
  height = 1,
  isOwner = false,
  onDelete,
  onExpand
}: ScheduleBlockProps) {
  const { t } = useT()
  const days = data.days || []
  const cadence: ScheduleCadence = data.cadence || 'weekly'
  const title = data.title || 'Update Schedule'

  // Locale-aware short weekday labels (Jan 1 2024 is a Monday)
  const [labels, setLabels] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
  useEffect(() => {
    try {
      const lang = document.documentElement.lang || 'en'
      const fmt = new Intl.DateTimeFormat(lang, { weekday: 'short' })
      setLabels(DAY_ORDER.map((_, i) => fmt.format(new Date(2024, 0, 1 + i))))
    } catch { /* keep default */ }
  }, [])

  const cadenceText =
    cadence === 'paused'
      ? t('prof.scheduleCadencePaused')
      : cadence === 'biweekly'
        ? t('prof.scheduleCadenceBiweekly')
        : cadence === 'irregular'
          ? t('prof.scheduleCadenceIrregular')
          : t('prof.scheduleCadenceWeekly')

  const paused = cadence === 'paused'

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
      <div className="h-full w-full p-5 flex flex-col bg-gradient-to-br from-indigo-950/60 to-gray-900">
        <div className="flex items-center gap-2 text-indigo-300">
          <CalendarDaysIcon className="w-5 h-5" />
          <span className="text-xs font-semibold uppercase tracking-wide">{t('prof.scheduleEyebrow')}</span>
        </div>

        <h3 className="mt-2 text-lg font-bold text-gray-100">{title}</h3>
        <p className="text-sm text-gray-300">{cadenceText}</p>

        {!paused && days.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {DAY_ORDER.map((d, i) => {
              const active = days.includes(d)
              return (
                <span
                  key={d}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold uppercase tracking-wide border ${
                    active
                      ? 'bg-indigo-500/25 border-indigo-400/60 text-indigo-100'
                      : 'bg-gray-800/50 border-gray-700/60 text-gray-500'
                  }`}
                >
                  {labels[i]}
                </span>
              )
            })}
          </div>
        )}

        {paused && (
          <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-yellow-500/10 border border-yellow-500/30 text-yellow-200 text-xs font-medium w-fit">
            ⏸ {t('prof.scheduleCadencePaused')}
          </div>
        )}

        <div className="mt-auto pt-3 space-y-1">
          {data.timeNote && <p className="text-xs text-gray-400">{data.timeNote}</p>}
          {data.statusNote && <p className="text-xs text-gray-300">{data.statusNote}</p>}
        </div>
      </div>
    </BaseBlock>
  )
}
