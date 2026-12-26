'use client'

import { useState } from 'react'
import Modal from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { useT } from '@/components/I18nProvider'

interface TwitchChannelConfigProps {
  isOpen: boolean
  onClose: () => void
  onSave: (data: any) => void
  initialData?: any
}

/**
 * TwitchChannelConfig - v0.2
 * Configuration modal for TwitchChannelBlock
 */
export default function TwitchChannelConfig({
  isOpen,
  onClose,
  onSave,
  initialData
}: TwitchChannelConfigProps) {
  const { toast } = useToast()
  const { t } = useT()
  const [channelName, setChannelName] = useState(initialData?.channelName || '')
  const [displayName, setDisplayName] = useState(initialData?.displayName || '')
  const [profileImage, setProfileImage] = useState(initialData?.profileImage || '')

  const handleSave = () => {
    if (!channelName.trim()) {
      toast.warning(t('prof.channelNameRequired'))
      return
    }

    onSave({
      channelName: channelName.trim(),
      displayName: displayName.trim() || channelName.trim(),
      profileImage: profileImage.trim() || undefined
    })
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('prof.configureTwitch')} size="md">
      <div className="space-y-4">
        {/* Channel Name */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            {t('prof.twitchUsername')}
            <span className="text-xs text-gray-500 ml-2 dark:text-gray-400">
              {t('prof.twitchUsernameHint')}
            </span>
          </label>
          <input
            type="text"
            value={channelName}
            onChange={(e) => setChannelName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
            className="w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded-lg text-gray-100 focus:border-blue-500 focus:outline-none"
            placeholder="yourname"
          />
          {channelName && (
            <p className="text-xs text-green-400 mt-1">
              Channel: twitch.tv/{channelName}
            </p>
          )}
        </div>

        {/* Display Name */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            {t('prof.displayNameOptional')}
          </label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded-lg text-gray-100 focus:border-blue-500 focus:outline-none"
            placeholder={t('prof.displayNamePlaceholder')}
          />
          <p className="text-xs text-gray-500 mt-1 dark:text-gray-400">
            {t('prof.leaveEmptyUsername')}
          </p>
        </div>

        {/* Profile Image */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            {t('prof.profileImageUrlOptional')}
          </label>
          <input
            type="url"
            value={profileImage}
            onChange={(e) => setProfileImage(e.target.value)}
            className="w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded-lg text-gray-100 focus:border-blue-500 focus:outline-none"
            placeholder="https://..."
          />
        </div>

        {/* Note about live data */}
        <div className="bg-blue-900/20 border border-blue-700 rounded-lg p-3">
          <p className="text-xs text-blue-300">
            💡 <strong>{t('prof.note')}</strong> {t('prof.twitchLiveNote')}
          </p>
        </div>

        {/* Preview */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            {t('prof.previewOffline')}
          </label>
          <div className="p-4 rounded-lg bg-gradient-to-br from-[#9146FF] to-[#772CE8] text-white">
            <div className="flex items-center gap-3 mb-3">
              {profileImage ? (
                <img src={profileImage} alt={displayName || channelName} className="w-12 h-12 rounded-full" />
              ) : (
                <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center">
                  <span className="text-2xl">🎮</span>
                </div>
              )}
              <div className="flex-1">
                <h4 className="font-bold text-sm">{displayName || channelName || t('prof.channelNameFallback')}</h4>
                <p className="text-xs text-white/70">twitch.tv/{channelName || t('prof.usernameFallback')}</p>
              </div>
            </div>
            <div className="text-center py-4 text-white/60 text-sm">
              {t('prof.channelOffline')}
            </div>
            <div className="flex items-center justify-between text-xs text-white/70">
              <span>{t('prof.watchOnTwitch')}</span>
              <span>→</span>
            </div>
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
