'use client'

import { useState, useEffect } from 'react'
import AppLayout from '@/components/AppLayout'
import { FeatureHint } from '@/components/ui/FeatureHint'
import { useT } from '@/components/I18nProvider'

export default function FanContentSettingsPage() {
  const { t } = useT()
  const [settings, setSettings] = useState({
    allowTier3Translations: true,
    allowTier3Audiobooks: true,
    defaultTranslationRevenueShare: 0.30,
    defaultAudiobookRevenueShare: 0.40,
    requireCustomDealApproval: false,
    autoApproveFanArt: false,
    autoConfirmProvisionalCharacters: false,
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    fetchSettings()
  }, [])

  const fetchSettings = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/creator/fan-content-settings')
      if (response.ok) {
        const data = await response.json()
        if (data.settings) {
          setSettings(data.settings)
        }
      }
    } catch (error) {
      console.error('Failed to fetch settings:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    try {
      setSaving(true)
      setMessage(null)

      const response = await fetch('/api/creator/fan-content-settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(settings),
      })

      if (response.ok) {
        setMessage({ type: 'success', text: t('monet.settingsSaved') })
      } else {
        const data = await response.json()
        setMessage({ type: 'error', text: data.error || t('monet.saveSettingsFailed') })
      }
    } catch (error) {
      console.error('Failed to save settings:', error)
      setMessage({ type: 'error', text: t('monet.saveSettingsFailed') })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <AppLayout>
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto py-8 px-4">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            {t('monet.fanContentSettings')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            {t('monet.fanContentSubtitle')}
          </p>
        </div>

        {message && (
          <div
            className={`mb-6 p-4 rounded-lg ${
              message.type === 'success'
                ? 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 border border-green-200 dark:border-green-800'
                : 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800'
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6 space-y-6">
          {/* Tier 3 Toggles */}
          <div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              {t('monet.allowTier3')}
              <FeatureHint title={t('monet.tierHintTitle')}>
                <p>{t('monet.tierIntro')}</p>
                <ul className="mt-1 space-y-1 list-none">
                  <li><strong>{t('monet.tier1Label')}</strong> {t('monet.tier1Desc')}</li>
                  <li><strong>{t('monet.tier2Label')}</strong> {t('monet.tier2Desc')}</li>
                  <li><strong>{t('monet.tier3Label')}</strong> {t('monet.tier3Desc')}</li>
                </ul>
                <p className="mt-2">{t('monet.tier3Note')}</p>
              </FeatureHint>
            </h2>
            <div className="space-y-4">
              <label className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                <div>
                  <div className="font-medium text-gray-900 dark:text-white">
                    {t('monet.allowTier3Translations')}
                  </div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    {t('monet.allowTier3TranslationsDesc')}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.allowTier3Translations}
                  onChange={(e) =>
                    setSettings({ ...settings, allowTier3Translations: e.target.checked })
                  }
                  className="w-5 h-5 text-blue-500 rounded focus:ring-2 focus:ring-blue-500"
                />
              </label>

              <label className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                <div>
                  <div className="font-medium text-gray-900 dark:text-white">
                    {t('monet.allowTier3Audiobooks')}
                  </div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    {t('monet.allowTier3AudiobooksDesc')}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.allowTier3Audiobooks}
                  onChange={(e) =>
                    setSettings({ ...settings, allowTier3Audiobooks: e.target.checked })
                  }
                  className="w-5 h-5 text-blue-500 rounded focus:ring-2 focus:ring-blue-500"
                />
              </label>
            </div>
          </div>

          {/* Revenue Share */}
          <div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              {t('monet.defaultRevenueShare')}
              <FeatureHint title={t('monet.revenueShareHintTitle')}>
                <p>{t('monet.revenueShareHint1')}</p>
                <p className="mt-1">{t('monet.revenueShareHint2')}</p>
              </FeatureHint>
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {t('monet.translationShare')}
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={settings.defaultTranslationRevenueShare * 100}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      defaultTranslationRevenueShare: parseFloat(e.target.value) / 100,
                    })
                  }
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {t('monet.translationShareHint')}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {t('monet.audiobookShare')}
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={settings.defaultAudiobookRevenueShare * 100}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      defaultAudiobookRevenueShare: parseFloat(e.target.value) / 100,
                    })
                  }
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {t('monet.audiobookShareHint')}
                </p>
              </div>
            </div>
          </div>

          {/* Custom Deal Approval */}
          <div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
              {t('monet.dealApproval')}
            </h2>
            <label className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
              <div>
                <div className="font-medium text-gray-900 dark:text-white">
                  {t('monet.requireDealApproval')}
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400">
                  {t('monet.requireDealApprovalDesc')}
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.requireCustomDealApproval}
                onChange={(e) =>
                  setSettings({ ...settings, requireCustomDealApproval: e.target.checked })
                }
                className="w-5 h-5 text-blue-500 rounded focus:ring-2 focus:ring-blue-500"
              />
            </label>
          </div>

          {/* Fan Art Automation */}
          <div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
              {t('monet.fanArtAutomation')}
            </h2>
            <div className="space-y-4">
              <label className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                <div>
                  <div className="font-medium text-gray-900 dark:text-white">
                    {t('monet.autoConfirmChars')}
                  </div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    {t('monet.autoConfirmCharsDesc')}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoConfirmProvisionalCharacters}
                  onChange={(e) =>
                    setSettings({ ...settings, autoConfirmProvisionalCharacters: e.target.checked })
                  }
                  className="w-5 h-5 text-blue-500 rounded focus:ring-2 focus:ring-blue-500"
                />
              </label>

              <label className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                <div>
                  <div className="font-medium text-gray-900 dark:text-white">
                    {t('monet.autoApproveFanArt')}
                  </div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    {t('monet.autoApproveFanArtDesc')}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoApproveFanArt}
                  onChange={(e) =>
                    setSettings({ ...settings, autoApproveFanArt: e.target.checked })
                  }
                  className="w-5 h-5 text-blue-500 rounded focus:ring-2 focus:ring-blue-500"
                />
              </label>
            </div>
          </div>

          {/* Info Box */}
          <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-blue-900 dark:text-blue-100 mb-2">
              {t('monet.howFanContentWorks')}
            </h3>
            <ul className="text-xs text-blue-700 dark:text-blue-300 space-y-1">
              <li>• <strong>{t('monet.tier1OfficialLabel')}</strong> {t('monet.tier1OfficialDesc')}</li>
              <li>• <strong>{t('monet.tier2OfficialLabel')}</strong> {t('monet.tier2OfficialDesc')}</li>
              <li>• <strong>{t('monet.tier3OfficialLabel')}</strong> {t('monet.tier3OfficialDesc')}</li>
              <li>• {t('monet.infoFanArt')}</li>
              <li>• {t('monet.infoContributors')}</li>
              <li>• {t('monet.infoQuality')}</li>
            </ul>
          </div>

          {/* Save Button */}
          <div className="flex justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-medium transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              {saving ? t('monet.saving') : t('monet.saveSettings')}
            </button>
          </div>
        </div>
      </div>
    </AppLayout>
  )
}
