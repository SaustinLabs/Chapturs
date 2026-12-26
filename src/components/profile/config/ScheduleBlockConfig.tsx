'use client'

import { useEffect, useState } from 'react'
import Modal from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { useT } from '@/components/I18nProvider'

interface ScheduleBlockConfigProps {
  isOpen: boolean
  onClose: () => void
  onSave: (data: any) => void
  initialData?: any
}

const DAY_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
const CADENCES = ['weekly', 'biweekly', 'irregular', 'paused'] as const

const inputCls =
  'w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded-lg text-gray-100 focus:border-blue-500 focus:outline-none'

export default function ScheduleBlockConfig({
  isOpen,
  onClose,
  onSave,
  initialData,
}: ScheduleBlockConfigProps) {
  const { toast } = useToast()
  const { t } = useT()

  const [title, setTitle] = useState<string>(initialData?.title || 'Update Schedule')
  const [days, setDays] = useState<string[]>(initialData?.days || [])
  const [cadence, setCadence] = useState<string>(initialData?.cadence || 'weekly')
  const [timeNote, setTimeNote] = useState<string>(initialData?.timeNote || '')
  const [statusNote, setStatusNote] = useState<string>(initialData?.statusNote || '')
  const [dayLabels, setDayLabels] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])

  useEffect(() => {
    if (!isOpen) return
    setTitle(initialData?.title || 'Update Schedule')
    setDays(initialData?.days || [])
    setCadence(initialData?.cadence || 'weekly')
    setTimeNote(initialData?.timeNote || '')
    setStatusNote(initialData?.statusNote || '')
    try {
      const lang = document.documentElement.lang || 'en'
      const fmt = new Intl.DateTimeFormat(lang, { weekday: 'short' })
      setDayLabels(DAY_ORDER.map((_, i) => fmt.format(new Date(2024, 0, 1 + i))))
    } catch { /* keep default */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  const toggleDay = (d: string) =>
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]))

  const cadenceLabel = (c: string) =>
    c === 'paused'
      ? t('prof.scheduleCadencePaused')
      : c === 'biweekly'
        ? t('prof.scheduleCadenceBiweekly')
        : c === 'irregular'
          ? t('prof.scheduleCadenceIrregular')
          : t('prof.scheduleCadenceWeekly')

  const handleSave = () => {
    if (cadence !== 'paused' && days.length === 0) {
      toast.warning(t('prof.scheduleDaysRequired'))
      return
    }
    onSave({
      title: title.trim() || 'Update Schedule',
      days: cadence === 'paused' ? [] : DAY_ORDER.filter((d) => days.includes(d)),
      cadence,
      timeNote: timeNote.trim() || undefined,
      statusNote: statusNote.trim() || undefined,
    })
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('prof.configureSchedule')} size="md">
      <div className="space-y-5 max-h-[70vh] overflow-y-auto pr-1">
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">{t('prof.scheduleTitle')}</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputCls}
            placeholder={t('prof.scheduleHeadline')}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">{t('prof.scheduleCadence')}</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CADENCES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCadence(c)}
                className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                  cadence === c
                    ? 'border-indigo-400 bg-indigo-500/20 text-indigo-100'
                    : 'border-gray-700 bg-gray-900 text-gray-300 hover:border-gray-600'
                }`}
              >
                {cadenceLabel(c)}
              </button>
            ))}
          </div>
        </div>

        {cadence !== 'paused' && (
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">{t('prof.scheduleDays')}</label>
            <div className="flex flex-wrap gap-2">
              {DAY_ORDER.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDay(d)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wide border transition-colors ${
                    days.includes(d)
                      ? 'border-indigo-400 bg-indigo-500/25 text-indigo-100'
                      : 'border-gray-700 bg-gray-900 text-gray-400 hover:border-gray-600'
                  }`}
                >
                  {dayLabels[i]}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">{t('prof.scheduleTimeNote')}</label>
            <input
              type="text"
              value={timeNote}
              onChange={(e) => setTimeNote(e.target.value)}
              className={inputCls}
              placeholder={t('prof.scheduleTimeNotePlaceholder')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">{t('prof.scheduleStatusNote')}</label>
            <input
              type="text"
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              className={inputCls}
              placeholder={t('prof.scheduleStatusNotePlaceholder')}
            />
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
