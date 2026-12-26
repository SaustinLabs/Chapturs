'use client'

import { useState } from 'react'
import { PhotoIcon, PencilIcon } from '@heroicons/react/24/outline'
import ReactMarkdown from 'react-markdown'
import ImageUpload from '@/components/upload/ImageUpload'
import { useToast } from '@/components/ui/Toast'
import { useT } from '@/components/I18nProvider'

interface BasicInfoEditorProps {
  displayName: string
  bio: string
  profileImage?: string
  coverImage?: string
  featuredType: 'work' | 'block' | 'none'
  featuredWorkId?: string
  featuredBlockId?: string
  availableWorks: any[]
  availableBlocks: any[]
  onUpdate: (field: string, value: string) => void
  onImageUpload: (type: 'profile' | 'cover', file: File) => void
}

/**
 * BasicInfoEditor - v0.3 with ImageUpload integration
 * Edit basic profile information: name, bio, images, and featured content
 */
export default function BasicInfoEditor({
  displayName,
  bio,
  profileImage,
  coverImage,
  featuredType,
  featuredWorkId,
  featuredBlockId,
  availableWorks,
  availableBlocks,
  onUpdate,
  onImageUpload
}: BasicInfoEditorProps) {
  const [isEditingBio, setIsEditingBio] = useState(false)
  const [bioText, setBioText] = useState(bio)
  const { toast } = useToast()
  const { t } = useT()

  const handleBioSave = () => {
    onUpdate('bio', bioText)
    setIsEditingBio(false)
  }

  return (
    <div className="space-y-6">
      {/* Cover Image */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-2">
          {t('prof.coverImage')}
        </label>
        <ImageUpload
          entityType="cover"
          variant="dark"
          currentImage={coverImage}
          onUploadComplete={(image) => {
            onUpdate('coverImage', image.urls.optimized)
          }}
          onUploadError={(error) => {
            console.error('Cover upload error:', error)
            toast.error(t('prof.coverUploadFailed', { error }))
          }}
          label={t('prof.coverLabel')}
          hint={t('prof.coverHint')}
        />
      </div>

      {/* Profile Image */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-2">
          {t('prof.profileImage')}
        </label>
        <ImageUpload
          entityType="profile"
          variant="dark"
          currentImage={profileImage}
          onUploadComplete={(image) => {
            onUpdate('profileImage', image.urls.optimized)
          }}
          onUploadError={(error) => {
            console.error('Profile upload error:', error)
            toast.error(t('prof.profileUploadFailed', { error }))
          }}
          label={t('prof.profileLabel')}
          hint={t('prof.profileHint')}
        />
      </div>

      {/* Display Name */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-2">
          {t('prof.displayName')}
        </label>
        <input
          type="text"
          value={displayName}
          onChange={(e) => onUpdate('displayName', e.target.value)}
          className="w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded-lg text-gray-100 focus:border-blue-500 focus:outline-none"
          placeholder={t('prof.displayNamePlaceholder')}
        />
        <p className="text-xs text-gray-500 mt-1 dark:text-gray-400">{t('pen.desc')}</p>
      </div>

      {/* Bio */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-sm font-medium text-gray-300">
            {t('prof.bio')}
          </label>
          <button
            onClick={() => isEditingBio ? handleBioSave() : setIsEditingBio(true)}
            className="text-xs text-blue-400 hover:text-blue-300"
          >
            {isEditingBio ? t('canvas.save') : t('canvas.edit')}
          </button>
        </div>
        
        {isEditingBio ? (
          <div>
            <textarea
              value={bioText}
              onChange={(e) => setBioText(e.target.value)}
              className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-gray-100 focus:border-blue-500 focus:outline-none font-mono text-sm"
              placeholder={t('prof.bioPlaceholder')}
              rows={6}
            />
            <p className="text-xs text-gray-500 mt-1 dark:text-gray-400">
              {t('prof.bioMarkdownHint')}
            </p>
            <div className="flex gap-2 mt-2">
              <button
                onClick={handleBioSave}
                className="px-3 py-1 bg-blue-600 hover:bg-blue-700 rounded text-sm font-medium"
              >
                {t('canvas.save')}
              </button>
              <button
                onClick={() => {
                  setBioText(bio)
                  setIsEditingBio(false)
                }}
                className="px-3 py-1 bg-gray-700 hover:bg-gray-600 rounded text-sm font-medium"
              >
                {t('canvas.cancel')}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 bg-gray-900 border border-gray-700 rounded-lg min-h-[100px]">
            {bio ? (
              <div className="prose prose-invert prose-sm max-w-none">
                <ReactMarkdown>{bio}</ReactMarkdown>
              </div>
            ) : (
              <p className="text-gray-500 text-sm dark:text-gray-400">{t('prof.noBioYet')}</p>
            )}
          </div>
        )}
      </div>

      {/* Featured Content */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-2">
          {t('prof.featuredContent')}
          <span className="text-xs text-gray-500 ml-2 dark:text-gray-400">
            {t('prof.featuredContentHint')}
          </span>
        </label>
        
        {/* Featured Type Selector */}
        <div className="space-y-3">
          {/* Option 1: Featured Work */}
          <label className="flex items-start gap-3 p-3 bg-gray-900 border border-gray-700 rounded-lg cursor-pointer hover:border-gray-600 transition-colors">
            <input
              type="radio"
              name="featuredType"
              value="work"
              checked={featuredType === 'work'}
              onChange={(e) => onUpdate('featuredType', e.target.value)}
              className="mt-1"
            />
            <div className="flex-1">
              <div className="font-medium text-gray-100">{t('prof.featuredWork')}</div>
              <p className="text-xs text-gray-500 mt-1 dark:text-gray-400">
                {t('prof.featuredWorkDesc')}
              </p>
              
              {featuredType === 'work' && (
                <select
                  value={featuredWorkId || ''}
                  onChange={(e) => onUpdate('featuredWorkId', e.target.value)}
                  className="w-full mt-2 px-3 py-2 bg-gray-800 border border-gray-600 rounded text-sm text-gray-100 focus:border-blue-500 focus:outline-none"
                >
                  <option value="">{t('prof.selectWorkPlaceholder')}</option>
                  {availableWorks.map((work) => (
                    <option key={work.id} value={work.id}>
                      {work.title}
                    </option>
                  ))}
                </select>
              )}
              
              {featuredType === 'work' && availableWorks.length === 0 && (
                <p className="text-xs text-yellow-500 mt-2">
                  {t('prof.noPublishedWorks')}
                </p>
              )}
            </div>
          </label>

          {/* Option 2: Featured Block */}
          <label className="flex items-start gap-3 p-3 bg-gray-900 border border-gray-700 rounded-lg cursor-pointer hover:border-gray-600 transition-colors">
            <input
              type="radio"
              name="featuredType"
              value="block"
              checked={featuredType === 'block'}
              onChange={(e) => onUpdate('featuredType', e.target.value)}
              className="mt-1"
            />
            <div className="flex-1">
              <div className="font-medium text-gray-100">{t('prof.featuredBlock')}</div>
              <p className="text-xs text-gray-500 mt-1 dark:text-gray-400">
                {t('prof.featuredBlockDesc')}
              </p>
              
              {featuredType === 'block' && (
                <select
                  value={featuredBlockId || ''}
                  onChange={(e) => onUpdate('featuredBlockId', e.target.value)}
                  className="w-full mt-2 px-3 py-2 bg-gray-800 border border-gray-600 rounded text-sm text-gray-100 focus:border-blue-500 focus:outline-none"
                >
                  <option value="">{t('prof.selectBlockPlaceholder')}</option>
                  {availableBlocks.map((block) => (
                    <option key={block.id} value={block.id}>
                      {block.type.replace('-', ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())} - {block.id.slice(0, 8)}
                    </option>
                  ))}
                </select>
              )}
              
              {featuredType === 'block' && availableBlocks.length === 0 && (
                <p className="text-xs text-yellow-500 mt-2">
                  {t('prof.noBlocksToFeature')}
                </p>
              )}
            </div>
          </label>

          {/* Option 3: None */}
          <label className="flex items-start gap-3 p-3 bg-gray-900 border border-gray-700 rounded-lg cursor-pointer hover:border-gray-600 transition-colors">
            <input
              type="radio"
              name="featuredType"
              value="none"
              checked={featuredType === 'none'}
              onChange={(e) => onUpdate('featuredType', e.target.value)}
              className="mt-1"
            />
            <div className="flex-1">
              <div className="font-medium text-gray-100">{t('prof.noFeaturedContentOption')}</div>
              <p className="text-xs text-gray-500 mt-1 dark:text-gray-400">
                {t('prof.noFeaturedOptionDesc')}
              </p>
            </div>
          </label>
        </div>
      </div>
    </div>
  )
}
