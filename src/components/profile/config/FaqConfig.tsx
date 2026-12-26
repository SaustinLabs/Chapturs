'use client'

import { useEffect, useState } from 'react'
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

const inputCls =
  'w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded-lg text-gray-100 focus:border-blue-500 focus:outline-none'

export default function FaqConfig({ isOpen, onClose, onSave, initialData }: FaqConfigProps) {
  const { toast } = useToast()
  const { t } = useT()

  const [title, setTitle] = useState<string>(initialData?.title || 'Author FAQ')
  const [items, setItems] = useState<FaqFormItem[]>(initialData?.items || [])

  useEffect(() => {
    if (!isOpen) return
    setTitle(initialData?.title || 'Author FAQ')
    setItems(initialData?.items?.length ? initialData.items : [{ q: '', a: '' }])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  const updateItem = (idx: number, field: keyof FaqFormItem, value: string) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)))

  const addItem = () => setItems((prev) => [...prev, { q: '', a: '' }])
  const removeItem = (idx: number) => setItems((prev) => prev.filter((_, i) => i !== idx))

  const handleSave = () => {
    const cleaned = items
      .map((it) => ({ q: it.q.trim(), a: it.a.trim() }))
      .filter((it) => it.q && it.a)
    if (cleaned.length === 0) {
      toast.warning(t('prof.faqRequired'))
      return
    }
    onSave({ title: title.trim() || 'Author FAQ', items: cleaned })
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('prof.configureFaq')} size="md">
      <div className="space-y-5 max-h-[70vh] overflow-y-auto pr-1">
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">{t('prof.faqTitle')}</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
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
