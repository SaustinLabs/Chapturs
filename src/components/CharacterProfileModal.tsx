'use client'

import { useState, useEffect } from 'react'
import { X, User, Image as ImageIcon, BookOpen, Users as UsersIcon, Save } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import { useT } from '@/components/I18nProvider'

interface CategoryLabels {
  role?: string
  visualInfo?: string
  physicalDescription?: string
  age?: string
  height?: string
  appearanceNotes?: string
  backstory?: string
  personalityTraits?: string
  motivations?: string
  characterArc?: string
  authorNotes?: string
  [key: string]: string | undefined
}

interface CharacterProfile {
  id?: string
  name: string
  aliases: string[]
  role: string
  firstAppearance?: number
  imageUrl?: string
  quickGlance?: string
  physicalDescription?: string
  age?: string
  height?: string
  appearanceNotes?: string
  backstory?: string
  personalityTraits: string[]
  motivations?: string
  characterArc?: string
  authorNotes?: string
  categoryLabels?: CategoryLabels
  allowUserSubmissions?: boolean
}

interface CharacterProfileModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (character: CharacterProfile) => Promise<void>
  initialCharacter?: CharacterProfile | null
  currentChapter?: number
}

export default function CharacterProfileModal({
  isOpen,
  onClose,
  onSave,
  initialCharacter,
  currentChapter
}: CharacterProfileModalProps) {
  const [character, setCharacter] = useState<CharacterProfile>({
    name: '',
    aliases: [],
    role: '',
    firstAppearance: currentChapter || undefined,
    imageUrl: '',
    quickGlance: '',
    physicalDescription: '',
    age: '',
    height: '',
    appearanceNotes: '',
    backstory: '',
    personalityTraits: [],
    motivations: '',
    characterArc: '',
    authorNotes: '',
    categoryLabels: {},
    allowUserSubmissions: false
  })

  const [aliasInput, setAliasInput] = useState('')
  const [traitInput, setTraitInput] = useState('')
  const [saving, setSaving] = useState(false)
  const [showCustomizeLabels, setShowCustomizeLabels] = useState(false)
  const { toast } = useToast()
  const { t } = useT()

  useEffect(() => {
    if (initialCharacter) {
      setCharacter(initialCharacter)
    } else if (currentChapter) {
      setCharacter(prev => ({ ...prev, firstAppearance: currentChapter }))
    }
  }, [initialCharacter, currentChapter])

  const handleSave = async () => {
    if (!character.name) {
      toast.warning(t('extra.characterNameRequired'))
      return
    }

    setSaving(true)
    try {
      await onSave(character)
      onClose()
    } catch (error) {
      console.error('Error saving character:', error)
      toast.error(t('extra.saveCharacterFailed'))
    } finally {
      setSaving(false)
    }
  }

  const addAlias = () => {
    if (aliasInput.trim() && !character.aliases.includes(aliasInput.trim())) {
      setCharacter(prev => ({
        ...prev,
        aliases: [...prev.aliases, aliasInput.trim()]
      }))
      setAliasInput('')
    }
  }

  const removeAlias = (alias: string) => {
    setCharacter(prev => ({
      ...prev,
      aliases: prev.aliases.filter(a => a !== alias)
    }))
  }

  const addTrait = () => {
    if (traitInput.trim() && !character.personalityTraits.includes(traitInput.trim())) {
      setCharacter(prev => ({
        ...prev,
        personalityTraits: [...prev.personalityTraits, traitInput.trim()]
      }))
      setTraitInput('')
    }
  }

  const removeTrait = (trait: string) => {
    setCharacter(prev => ({
      ...prev,
      personalityTraits: prev.personalityTraits.filter(t => t !== trait)
    }))
  }

  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 bg-black/60 z-50 flex items-start md:items-center justify-center overflow-y-auto"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        className="bg-white dark:bg-gray-800 rounded-xl p-6 w-full max-w-4xl mx-4 my-8 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <User size={24} />
            {initialCharacter ? t('extra.charProfileEdit') : t('extra.charProfileAdd')}
          </h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
          >
            <X size={24} className="text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        <div className="space-y-6">
          {/* Basic Info Section */}
          <div className="border-b border-gray-200 dark:border-gray-700 pb-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{t('creator.basicInfo')}</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('extra.nameRequired')}
                </label>
                <input
                  type="text"
                  value={character.name}
                  onChange={(e) => setCharacter(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  placeholder={t('reader.characterNamePlaceholder')}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('extra.roleArchetype')}
                </label>
                <select
                  value={character.role}
                  onChange={(e) => setCharacter(prev => ({ ...prev, role: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                >
                  <option value="">{t('extra.selectRole')}</option>
                  <option value="protagonist">{t('extra.roleProtagonist')}</option>
                  <option value="antagonist">{t('extra.roleAntagonist')}</option>
                  <option value="supporting">{t('extra.roleSupporting')}</option>
                  <option value="mentor">{t('extra.roleMentor')}</option>
                  <option value="love_interest">{t('extra.roleLoveInterest')}</option>
                  <option value="comic_relief">{t('extra.roleComicRelief')}</option>
                  <option value="sidekick">{t('extra.roleSidekick')}</option>
                  <option value="villain">{t('extra.roleVillain')}</option>
                  <option value="other">{t('extra.roleOther')}</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('extra.firstAppearanceChapter')}
                </label>
                <input
                  type="number"
                  value={character.firstAppearance || ''}
                  onChange={(e) => setCharacter(prev => ({ ...prev, firstAppearance: parseInt(e.target.value) || undefined }))}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  placeholder={t('extra.chapterNumberPlaceholder')}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('extra.aliases')}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={aliasInput}
                    onChange={(e) => setAliasInput(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addAlias())}
                    className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    placeholder={t('extra.addAliasPlaceholder')}
                  />
                  <button
                    onClick={addAlias}
                    className="px-3 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                  >
                    {t('canvas.add')}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {character.aliases.map((alias, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded text-sm"
                    >
                      {alias}
                      <button onClick={() => removeAlias(alias)} className="hover:text-blue-600 dark:text-blue-400">
                        <X size={14} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Visual Section */}
          <div className="border-b border-gray-200 dark:border-gray-700 pb-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <ImageIcon size={20} />
              {t('extra.visualInformation')}
            </h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('extra.profileImageUrl')}
                </label>
                <input
                  type="text"
                  value={character.imageUrl || ''}
                  onChange={(e) => setCharacter(prev => ({ ...prev, imageUrl: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  placeholder="https://example.com/image.jpg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('extra.quickGlanceTooltip')}
                </label>
                <textarea
                  value={character.quickGlance || ''}
                  onChange={(e) => setCharacter(prev => ({ ...prev, quickGlance: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  placeholder={t('extra.quickGlanceExamplePlaceholder')}
                  rows={3}
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {t('extra.quickGlanceHelp')}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('extra.age')}
                  </label>
                  <input
                    type="text"
                    value={character.age || ''}
                    onChange={(e) => setCharacter(prev => ({ ...prev, age: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    placeholder={t('extra.agePlaceholder')}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('extra.height')}
                  </label>
                  <input
                    type="text"
                    value={character.height || ''}
                    onChange={(e) => setCharacter(prev => ({ ...prev, height: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    placeholder={t('extra.heightPlaceholder')}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('extra.physicalDescription')}
                </label>
                <textarea
                  value={character.physicalDescription || ''}
                  onChange={(e) => setCharacter(prev => ({ ...prev, physicalDescription: e.target.value }))}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  placeholder={t('extra.physicalDescPlaceholder')}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('extra.appearanceNotes')}
                </label>
                <input
                  type="text"
                  value={character.appearanceNotes || ''}
                  onChange={(e) => setCharacter(prev => ({ ...prev, appearanceNotes: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  placeholder={t('extra.appearanceNotesPlaceholder')}
                />
              </div>
            </div>
          </div>

          {/* Background Section */}
          <div className="border-b border-gray-200 dark:border-gray-700 pb-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <BookOpen size={20} />
              {t('extra.backgroundPersonality')}
            </h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('extra.backstory')}
                </label>
                <textarea
                  value={character.backstory || ''}
                  onChange={(e) => setCharacter(prev => ({ ...prev, backstory: e.target.value }))}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  placeholder={t('extra.backstoryPlaceholder')}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('extra.personalityTraits')}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={traitInput}
                    onChange={(e) => setTraitInput(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addTrait())}
                    className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    placeholder={t('extra.addTraitPlaceholder')}
                  />
                  <button
                    onClick={addTrait}
                    className="px-3 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                  >
                    {t('canvas.add')}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {character.personalityTraits.map((trait, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center gap-1 px-2 py-1 bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 rounded text-sm"
                    >
                      {trait}
                      <button onClick={() => removeTrait(trait)} className="hover:text-purple-600 dark:text-purple-400">
                        <X size={14} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('extra.motivationsGoals')}
                </label>
                <textarea
                  value={character.motivations || ''}
                  onChange={(e) => setCharacter(prev => ({ ...prev, motivations: e.target.value }))}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  placeholder={t('extra.motivationsPlaceholder')}
                />
              </div>
            </div>
          </div>

          {/* Customization Section */}
          <div className="border-b border-gray-200 dark:border-gray-700 pb-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{t('extra.profileCustomization')}</h3>
            
            <div className="space-y-4">
              {/* Allow User Submissions Toggle */}
              <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t('extra.allowFanartSubmissions')}
                  </label>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {t('extra.allowFanartSubmissionsDesc')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCharacter(prev => ({ ...prev, allowUserSubmissions: !prev.allowUserSubmissions }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    character.allowUserSubmissions ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-600'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      character.allowUserSubmissions ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Customize Category Labels */}
              <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                <button
                  type="button"
                  onClick={() => setShowCustomizeLabels(!showCustomizeLabels)}
                  className="w-full flex items-center justify-between text-sm font-medium text-gray-700 dark:text-gray-300"
                >
                  <span>{t('extra.customizeCategoryLabels')}</span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    {showCustomizeLabels ? t('extra.hide') : t('extra.show')}
                  </span>
                </button>
                
                {showCustomizeLabels && (
                  <div className="mt-4 space-y-3">
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                      {t('extra.renameCategoriesHelp')}
                    </p>
                    
                    {[
                      { key: 'role', default: t('extra.roleArchetype') },
                      { key: 'visualInfo', default: t('extra.visualInformation') },
                      { key: 'physicalDescription', default: t('extra.physicalDescription') },
                      { key: 'backstory', default: t('extra.backstory') },
                      { key: 'personalityTraits', default: t('extra.personalityTraits') },
                      { key: 'motivations', default: t('extra.motivationsGoals') },
                      { key: 'characterArc', default: t('extra.characterArcNotes') },
                      { key: 'authorNotes', default: t('extra.privateAuthorNotes') }
                    ].map(({ key, default: defaultLabel }) => (
                      <div key={key} className="grid grid-cols-2 gap-2 items-center">
                        <span className="text-xs text-gray-600 dark:text-gray-400">{defaultLabel}</span>
                        <input
                          type="text"
                          value={character.categoryLabels?.[key] || ''}
                          onChange={(e) => setCharacter(prev => ({
                            ...prev,
                            categoryLabels: {
                              ...prev.categoryLabels,
                              [key]: e.target.value
                            }
                          }))}
                          placeholder={defaultLabel}
                          className="px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded focus:ring-1 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Author Notes Section */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              {character.categoryLabels?.authorNotes || t('extra.authorNotes')}
            </h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('extra.characterArcNotes')}
                </label>
                <textarea
                  value={character.characterArc || ''}
                  onChange={(e) => setCharacter(prev => ({ ...prev, characterArc: e.target.value }))}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  placeholder={t('extra.characterArcPlaceholder')}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('extra.privateAuthorNotes')}
                </label>
                <textarea
                  value={character.authorNotes || ''}
                  onChange={(e) => setCharacter(prev => ({ ...prev, authorNotes: e.target.value }))}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  placeholder={t('extra.authorNotesPlaceholder')}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
          <button
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded disabled:opacity-50"
          >
            {t('translation.cancel')}
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !character.name}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <Save size={16} />
            {saving ? t('monet.saving') : t('extra.saveCharacter')}
          </button>
        </div>
      </div>
    </div>
  )
}
