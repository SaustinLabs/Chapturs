'use client'

import { useEffect, useState } from 'react'
import Modal from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { useT } from '@/components/I18nProvider'

interface SupportBlockConfigProps {
  isOpen: boolean
  onClose: () => void
  onSave: (data: any) => void
  initialData?: any
  username?: string
}

interface SecondaryLinkForm {
  title: string
  url: string
  icon?: string
}

type SupportMode = 'chapturs' | 'external'

const PLATFORMS: Array<{ id: string; label: string; placeholder: string }> = [
  { id: 'patreon', label: 'Patreon', placeholder: 'https://patreon.com/yourname' },
  { id: 'kofi', label: 'Ko-fi', placeholder: 'https://ko-fi.com/yourname' },
  { id: 'buymeacoffee', label: 'Buy Me a Coffee', placeholder: 'https://buymeacoffee.com/yourname' },
  { id: 'subscribestar', label: 'SubscribeStar', placeholder: 'https://subscribestar.com/yourname' },
  { id: 'other', label: 'Other link', placeholder: 'https://...' },
]

const inputCls =
  'w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded-lg text-gray-100 focus:border-blue-500 focus:outline-none'

/**
 * SupportBlockConfig - v0.2
 * Support block settings. Defaults to the Chapturs tip page (readers tip you
 * on-platform, you keep 95%); optional toggle to send readers to an external
 * page (Patreon, Ko-fi, Buy Me a Coffee, …) instead.
 */
export default function SupportBlockConfig({
  isOpen,
  onClose,
  onSave,
  initialData,
  username
}: SupportBlockConfigProps) {
  const { toast } = useToast()
  const { t } = useT()

  const chaptursDefault = username ? `/support/${username}` : ''
  const initialMode: SupportMode = initialData?.mode
    ? initialData.mode
    : initialData?.externalUrl && !initialData?.chaptursUrl
      ? 'external'
      : 'chapturs'

  const [mode, setMode] = useState<SupportMode>(initialMode)
  const [chaptursUrl, setChaptursUrl] = useState<string>(initialData?.chaptursUrl || chaptursDefault)
  const [platform, setPlatform] = useState<string>(initialData?.externalPlatform || 'patreon')
  const [externalUrl, setExternalUrl] = useState<string>(initialData?.externalUrl || '')
  const [title, setTitle] = useState<string>(initialData?.title || 'Support My Work')
  const [subtitle, setSubtitle] = useState<string>(initialData?.subtitle || 'Your support helps me create more chapters, faster.')
  const [buttonLabel, setButtonLabel] = useState<string>(initialData?.buttonLabel || '')
  const [accentColor, setAccentColor] = useState<string>(initialData?.accentColor || '#ec4899')
  const [backgroundImage, setBackgroundImage] = useState<string>(initialData?.backgroundImage || '')
  const [secondaryLinks, setSecondaryLinks] = useState<SecondaryLinkForm[]>(initialData?.secondaryLinks || [])

  // Reset form whenever the modal (re)opens for a different block/data
  useEffect(() => {
    if (!isOpen) return
    setMode(initialMode)
    setChaptursUrl(initialData?.chaptursUrl || chaptursDefault)
    setPlatform(initialData?.externalPlatform || 'patreon')
    setExternalUrl(initialData?.externalUrl || '')
    setTitle(initialData?.title || 'Support My Work')
    setSubtitle(initialData?.subtitle || 'Your support helps me create more chapters, faster.')
    setButtonLabel(initialData?.buttonLabel || '')
    setAccentColor(initialData?.accentColor || '#ec4899')
    setBackgroundImage(initialData?.backgroundImage || '')
    setSecondaryLinks(initialData?.secondaryLinks || [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  const platformInfo = PLATFORMS.find((p) => p.id === platform) || PLATFORMS[0]
  const defaultLabel = mode === 'external'
    ? platform === 'other'
      ? 'Support Me'
      : `Support on ${platformInfo.label}`
    : 'Support on Chapturs'
  const effectiveLabel = buttonLabel.trim() || defaultLabel

  const addSecondary = () => setSecondaryLinks((prev) => [...prev, { title: '', url: '', icon: '' }])
  const updateSecondary = (idx: number, field: keyof SecondaryLinkForm, value: string) =>
    setSecondaryLinks((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)))
  const removeSecondary = (idx: number) => setSecondaryLinks((prev) => prev.filter((_, i) => i !== idx))

  const handleSave = () => {
    let finalChaptursUrl = chaptursUrl.trim() || chaptursDefault
    if (mode === 'chapturs') {
      if (!finalChaptursUrl) {
        toast.warning(t('prof.supportUrlRequired'))
        return
      }
      // Allow an on-platform path (/support/name) or an absolute URL.
      if (!finalChaptursUrl.startsWith('/')) {
        try {
          new URL(finalChaptursUrl)
        } catch {
          toast.warning(t('prof.supportUrlInvalid'))
          return
        }
      }
    } else {
      const url = externalUrl.trim()
      if (!url) {
        toast.warning(t('prof.supportExternalUrlRequired'))
        return
      }
      try {
        const parsed = new URL(url)
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('bad protocol')
      } catch {
        toast.warning(t('prof.supportUrlInvalid'))
        return
      }
    }

    const cleanedSecondaries = secondaryLinks
      .filter((s) => s.title.trim() && s.url.trim())
      .map((s) => ({ title: s.title.trim(), url: s.url.trim(), icon: s.icon?.trim() || undefined }))

    onSave({
      mode,
      // keep the chapturs default path so switching modes never loses it
      chaptursUrl: finalChaptursUrl || undefined,
      externalUrl: mode === 'external' ? externalUrl.trim() : (externalUrl.trim() || undefined),
      externalPlatform: mode === 'external' ? platform : undefined,
      title: title.trim(),
      subtitle: subtitle.trim(),
      buttonLabel: effectiveLabel,
      accentColor: accentColor || '#ec4899',
      backgroundImage: backgroundImage.trim() || undefined,
      secondaryLinks: cleanedSecondaries
    })
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('prof.configureSupport')} size="md">
      <div className="space-y-5 max-h-[70vh] overflow-y-auto pr-1">
        {/* Destination mode */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            {t('prof.supportDestination')}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('chapturs')}
              className={`text-left p-3 rounded-lg border transition-colors ${
                mode === 'chapturs'
                  ? 'border-pink-500 bg-pink-500/10'
                  : 'border-gray-700 bg-gray-900 hover:border-gray-600'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-100">
                <span aria-hidden>❤️</span> {t('prof.supportDestChapturs')}
              </div>
              <p className="text-xs text-gray-400 mt-1">{t('prof.supportDestChaptursDesc')}</p>
            </button>
            <button
              type="button"
              onClick={() => setMode('external')}
              className={`text-left p-3 rounded-lg border transition-colors ${
                mode === 'external'
                  ? 'border-pink-500 bg-pink-500/10'
                  : 'border-gray-700 bg-gray-900 hover:border-gray-600'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-100">
                <span aria-hidden>🔗</span> {t('prof.supportDestExternal')}
              </div>
              <p className="text-xs text-gray-400 mt-1">{t('prof.supportDestExternalDesc')}</p>
            </button>
          </div>
        </div>

        {/* Destination details */}
        {mode === 'chapturs' ? (
          <div className="rounded-lg border border-gray-700 bg-gray-900/60 p-4">
            <div className="text-xs text-gray-400 mb-1">{t('prof.chaptursSupportUrl')}</div>
            <div className="font-mono text-sm text-pink-300 break-all">
              {chaptursUrl || chaptursDefault || t('prof.supportUrlRequired')}
            </div>
            <p className="text-xs text-gray-500 mt-2">{t('prof.chaptursSupportUrlHint')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">{t('prof.supportPlatform')}</label>
              <div className="flex flex-wrap gap-2">
                {PLATFORMS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlatform(p.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      platform === p.id
                        ? 'border-pink-500 bg-pink-500/15 text-pink-200'
                        : 'border-gray-700 bg-gray-900 text-gray-300 hover:border-gray-600'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">{t('prof.supportExternalUrl')}</label>
              <input
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                className={inputCls}
                placeholder={platformInfo.placeholder}
              />
            </div>
          </div>
        )}

        {/* Copy */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">{t('prof.subtitle')}</label>
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            className={inputCls}
            placeholder={t('prof.supportSubtitlePlaceholder')}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">{t('prof.buttonLabel')}</label>
            <input
              type="text"
              value={buttonLabel}
              onChange={(e) => setButtonLabel(e.target.value)}
              className={inputCls}
              placeholder={defaultLabel}
            />
            <p className="text-xs text-gray-500 mt-1">{t('prof.supportAutoLabel', { label: effectiveLabel })}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">{t('prof.accentColor')}</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="w-16 h-10 bg-gray-900 border border-gray-700 rounded-lg cursor-pointer"
              />
              <input
                type="text"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className={`${inputCls} flex-1`}
                placeholder="#ec4899"
              />
            </div>
          </div>
        </div>

        {/* Optional extra links */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-medium text-gray-300">{t('prof.secondaryLinks')}</label>
            <button
              type="button"
              onClick={addSecondary}
              className="px-2 py-1 text-xs bg-gray-700 hover:bg-gray-600 rounded"
            >
              {t('work.add')}
            </button>
          </div>
          <div className="space-y-2">
            {secondaryLinks.length === 0 && (
              <p className="text-xs text-gray-500">{t('prof.noSecondaryLinks')}</p>
            )}
            {secondaryLinks.map((link, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={link.title}
                  onChange={(e) => updateSecondary(idx, 'title', e.target.value)}
                  className="col-span-4 px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-gray-100 text-sm focus:border-blue-500 focus:outline-none"
                  placeholder={t('prof.titlePatreonPlaceholder')}
                />
                <input
                  type="url"
                  value={link.url}
                  onChange={(e) => updateSecondary(idx, 'url', e.target.value)}
                  className="col-span-6 px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-gray-100 text-sm focus:border-blue-500 focus:outline-none"
                  placeholder="https://..."
                />
                <input
                  type="text"
                  value={link.icon}
                  onChange={(e) => updateSecondary(idx, 'icon', e.target.value)}
                  className="col-span-1 px-2 py-2 bg-gray-900 border border-gray-700 rounded-lg text-gray-100 text-sm focus:border-blue-500 focus:outline-none text-center"
                  placeholder="☕"
                  maxLength={2}
                />
                <button
                  type="button"
                  onClick={() => removeSecondary(idx)}
                  className="col-span-1 text-red-400 hover:text-red-300 text-lg leading-none"
                  aria-label={t('library.remove')}
                  title={t('library.remove')}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-4 border-t border-gray-700">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm font-medium transition-colors"
          >
            {t('canvas.cancel')}
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium transition-colors"
          >
            {t('canvas.save')}
          </button>
        </div>
      </div>
    </Modal>
  )
}
