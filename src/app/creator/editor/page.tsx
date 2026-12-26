'use client'

import React, { useState, useEffect } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import ChaptursEditor from '@/components/ChaptursEditor'
import ConfirmMatureModal from '@/components/ConfirmMatureModal'
import AdvancedUploader from '@/components/AdvancedUploader'
import AppLayout from '@/components/AppLayout'
import { useToast } from '@/components/ui/Toast'
import { useT } from '@/components/I18nProvider'
import { Badge } from '@/components/ui/Badge'
import { ContentFormat } from '@/types'
import { ChaptDocument } from '@/types/chapt'
import {
  ArrowLeft,
  Save,
  Eye,
  Settings,
  Upload,
  BookOpen,
  FileText,
  Image as ImageIcon,
  Palette,
  Users,
  Calendar,
  Zap,
  Download,
  Share,
  MoreHorizontal
} from 'lucide-react'

interface EditorMode {
  type: 'editor' | 'uploader'
  subMode?: 'text' | 'file' | 'bulk'
}

export default function CreatorEditorPage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const router = useRouter()
  const { toast } = useToast()
  const { t } = useT()
  
  // URL parameters - with safe fallbacks
  const workId = searchParams?.get('workId') || (params?.workId as string | undefined) || undefined
  const draftId = searchParams?.get('draftId') || undefined
  const chapterId = searchParams?.get('chapterId') || (params?.chapterId as string | undefined) || undefined
  const formatType = (searchParams?.get('format') || 'novel') as ContentFormat
  const mode = searchParams?.get('mode') === 'edit' ? 'edit' : 'create'


  // Safety check - if we're in an invalid state, show loading
  if (!searchParams) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-500 dark:text-gray-400">{t('editor.loadingEditor')}</p>
          </div>
        </div>
      </AppLayout>
    )
  }

  // UI State
  const [editorMode, setEditorMode] = useState<EditorMode>({ type: 'editor' })
  const [showSettings, setShowSettings] = useState(false)
  const [loadedContent, setLoadedContent] = useState<ChaptDocument | undefined>(undefined)
  const [currentWork, setCurrentWork] = useState({
    id: workId || draftId,
    title: '',
    description: '',
    formatType,
    status: mode === 'create' ? 'unpublished' : 'draft' as 'draft' | 'ongoing' | 'completed' | 'unpublished',
    chaptersCount: 0,
    wordsCount: 0,
    subscribers: 0,
    isDraft: Boolean(draftId), // Track if this is working with a draft
    hasContent: false // Track if work has any content yet
  })

  // Project statistics
  const [projectStats, setProjectStats] = useState({
    totalWords: 0,
    chaptersWritten: 0,
    timeSpent: 0, // in minutes
    lastSaved: new Date(),
    targetWords: 0, // default off - enabled via settings
    dailyGoal: 1000
  })

  // Quick actions state
  const [quickActions, setQuickActions] = useState({
    autoSave: true,
    livePreview: false,
    focusMode: false,
    darkMode: false,
    goalMode: false // NaNoWriMo-style goal tracking
  })

  // UI state
  const [showStatsBar, setShowStatsBar] = useState(false) // Quick stats bar toggle

  // Publishing flow entry picker (#105)
  const [startPickerDismissed, setStartPickerDismissed] = useState(false)
  const [pasteMode, setPasteMode] = useState(false)
  const [pasteText, setPasteText] = useState('')
  // Show the "how do you want to start?" picker for new chapters (not when editing an existing one)
  const showStartPicker = mode === 'create' && !chapterId && !startPickerDismissed

  useEffect(() => {
    // Load work data if workId provided (load existing work + sections)
    if (workId) {
      loadWorkData(workId)
      
      // If chapterId is provided, load that specific chapter for editing
      if (chapterId) {
        loadSpecificChapter(workId, chapterId)
      } else {
        // Otherwise just load sections list
        loadWorkSections(workId)
      }
    } else if (draftId) {
      loadDraftData(draftId)
    } else {
    }
  }, [mode, workId, draftId, chapterId])

  const loadWorkData = async (workId: string) => {
    try {
      const response = await fetch(`/api/works/${workId}`)
      if (response.ok) {
        const work = await response.json()
        
        // Safely parse statistics if it's a JSON string
        let statistics = work.statistics
        if (typeof statistics === 'string') {
          try {
            statistics = JSON.parse(statistics)
          } catch (e) {
            statistics = { wordCount: 0 }
          }
        }
        
        setCurrentWork(prev => ({
          ...prev,
          title: work.title || '',
          description: work.description || '',
          formatType: work.formatType || prev.formatType,
          status: work.status || prev.status,
          chaptersCount: work.sections?.length || 0,
          // statistics.wordCount is not maintained; sections carry per-chapter wordCount
          wordsCount: (work.sections || []).reduce((sum: number, sec: any) => sum + (sec.wordCount || 0), 0) || statistics?.wordCount || 0,
          hasContent: (work.sections?.length || 0) > 0
        }))
      } else {
      }
    } catch (error) {
    }
  }

  const loadSpecificChapter = async (workId: string, chapterId: string) => {
    try {
      
      // Load work data first to get the title
      const workResponse = await fetch(`/api/works/${workId}`)
      if (workResponse.ok) {
        const workData = await workResponse.json()
        setCurrentWork(prev => ({
          ...prev,
          title: workData.title,
          description: workData.description || '',
          chaptersCount: workData.sections?.length || 0,
          wordsCount: (workData.sections || []).reduce((sum: number, sec: any) => sum + (sec.wordCount || 0), 0),
          hasContent: true
        }))
      }
      
      // Fetch the single section — the sections LIST endpoint omits `content`
      // by design, so loading from the list wiped the editor state on open.
      const response = await fetch(`/api/works/${workId}/sections/${chapterId}`)
      if (response.ok) {
        const result = await response.json()
        const targetChapter = result.section || result.data?.section
        if (targetChapter) {
          try {
            // Tolerate legacy double-encoded content (a JSON string containing JSON)
            let contentBlocks: any = targetChapter.content
            for (let depth = 0; depth < 3 && typeof contentBlocks === 'string'; depth++) {
              try { contentBlocks = JSON.parse(contentBlocks) } catch { break }
            }
            
            // Construct a full ChaptDocument with metadata
            const chaptDocument = {
              type: 'chapter' as const,
              version: '1.0.0',
              metadata: {
                id: targetChapter.id,
                title: targetChapter.title || 'Untitled Chapter',
                chapterNumber: targetChapter.chapterNumber || 1,
                author: {
                  id: 'current-user', // Will be filled from session
                  name: 'Current User'
                },
                language: 'en',
                wordCount: targetChapter.wordCount || 0,
                created: targetChapter.createdAt || new Date().toISOString(),
                modified: targetChapter.updatedAt || new Date().toISOString(),
                status: (targetChapter.status || 'draft') as 'draft' | 'published' | 'archived',
                tags: []
              },
              content: Array.isArray(contentBlocks) ? contentBlocks : []
            }
            
            setLoadedContent(chaptDocument)
          } catch (e) {
          }
        } else {
          toast.error(t('editor.chapterNotFound'))
        }
      }
    } catch (error) {
      toast.error(t('editor.loadChapterFailed'))
    }
  }

  const loadWorkSections = async (workId: string) => {
    try {
      const response = await fetch(`/api/works/${workId}/sections`)
      if (response.ok) {
        const result = await response.json()
        
        if (result.sections && result.sections.length > 0) {
          // Load existing chapter content
          const firstSection = result.sections[0]
          try {
            const content = typeof firstSection.content === 'string' 
              ? JSON.parse(firstSection.content) 
              : firstSection.content
            setLoadedContent(content)
          } catch (e) {
          }
        } else {
          // No chapters yet - work needs first chapter created
        }
      } else {
      }
    } catch (error) {
    }
  }

  const loadDraftData = async (draftId: string) => {
    try {
      const response = await fetch(`/api/works/drafts`)
      if (response.ok) {
        const result = await response.json()
        const draft = result.drafts.find((d: any) => d.id === draftId)
        if (draft) {
          setCurrentWork(prev => ({
            ...prev,
            title: draft.title,
            description: draft.description,
            formatType: draft.formatType || prev.formatType,
            status: draft.status || prev.status,
            hasContent: false // Drafts start with no content
          }))
        } else {
        }
      } else {
      }
    } catch (error) {
    }
  }

  const handleSave = async (data: any) => {
    
    // Update content tracking
    if (data.content && data.content.trim().length > 100) { // Require meaningful content
      setCurrentWork(prev => ({ ...prev, hasContent: true }))
    }
    
    try {
      // If no workId or draftId, create a new draft
      if (!workId && !draftId) {
        const response = await fetch('/api/works/drafts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: currentWork.title || 'Untitled Work',
            description: currentWork.description || 'A new work in progress',
            formatType: currentWork.formatType || 'novel'
          })
        })

        if (response.ok) {
          const result = await response.json()
          
          // Update URL with draftId and reload
          const newDraftId = result.draft?.id
          if (newDraftId) {
            toast.success(t('editor.draftCreated'))
            router.push(`/creator/editor?draftId=${newDraftId}&format=${currentWork.formatType}`)
            return
          }
        } else {
          const error = await response.json()
          toast.error(t('editor.saveDraftFailed', { error: error.error || t('editor.unknownError') }))
          return
        }
      } else if (draftId) {
        // Update existing draft - save chapter content
        
        // For now, just show success since we need the sections API
        toast.info(t('editor.chapterSavedPending'))
        setProjectStats(prev => ({
          ...prev,
          lastSaved: new Date(),
          totalWords: data.wordCount || prev.totalWords
        }))
        return
      } else if (workId) {
        // Save chapter to existing work
        
        // Determine if this is an update or new chapter
        const isUpdate = !!chapterId
        const endpoint = isUpdate 
          ? `/api/works/${workId}/sections/${chapterId}`
          : `/api/works/${workId}/sections`
        const method = isUpdate ? 'PATCH' : 'POST'
        
        
        const response = await fetch(endpoint, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: data.title || 'Untitled Chapter',
            content: data.content,
            wordCount: data.wordCount || 0,
            status: 'draft'
          })
        })

        if (response.ok) {
          const result = await response.json()
          
          // If this was a new chapter, update the URL with the chapterId
          if (!isUpdate && result.section?.id) {
            const newChapterId = result.section.id
            // Update URL without reload to track chapterId for future saves
            window.history.replaceState(
              {},
              '',
              `/creator/editor?workId=${workId}&chapterId=${newChapterId}`
            )
          }
        } else {
          const error = await response.json()
          toast.error(t('editor.saveChapterFailed', { error: error.error || t('editor.unknownError') }))
        }
      }
    } catch (error) {
      toast.error(t('editor.saveFailed'))
    }
    
    setProjectStats(prev => ({
      ...prev,
      lastSaved: new Date(),
      totalWords: data.wordCount || prev.totalWords
    }))
  }

  const handlePublish = async (data: any) => {
    // Check if work has content before publishing
    if (!currentWork.hasContent) {
      toast.warning(t('editor.cannotPublishEmpty'))
      return
    }

    // If this is a draft, we need to convert it to a published work
    if (currentWork.isDraft && draftId) {
      try {
        const response = await fetch(`/api/works/publish`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            draftId: draftId,
            publishData: data
          })
        })


        if (response.ok) {
          const result = await response.json()
          
          // If the server says confirmation is required for mature content, prompt the author
            if (result.confirmationRequired) {
              // Open modal with details and wait for user action
              setModalState({
                open: true,
                suggestedRating: result.suggestedRating,
                validationDetails: result.validationDetails || result.validation || result.details || {}
              })
              return
            }

          // Build success message based on review status
          let successMessage = result.status === 'pending_review'
            ? t('editor.submittedForReview')
            : t('editor.publishedSuccess')
          if (result.assessment?.completed) {
            successMessage += ` ${t('editor.quality', { tier: result.assessment.tier, score: result.assessment.score })}`
          } else if (result.assessment?.rateLimited) {
            successMessage += ` ${result.assessment.message}`
          }

          toast.success(successMessage)
          
          // Redirect to the story page
          router.push(`/story/${result.workId}`)
        } else {
          const error = await response.json()
          toast.error(t('editor.publishFailed', { error: error.error || t('editor.unknownError') }))
        }
      } catch (error) {
        toast.error(t('editor.publishWorkFailed'))
      }
    } else {
      // For existing works, just update the content
      toast.success(t('editor.contentSavedUpdated'))
    }
  }

  // Modal state and handlers
  const [modalState, setModalState] = useState({ open: false, suggestedRating: undefined as string | undefined, validationDetails: undefined as any })

  const handleModalConfirm = async () => {
    if (!draftId) return
    setModalState(prev => ({ ...prev, open: false }))
    try {
      const overrideResp = await fetch(`/api/works/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draftId: draftId, publishData: { authorOverride: true } })
      })
      if (overrideResp.ok) {
        const final = await overrideResp.json()
        toast.success(t('editor.publishedSuccess'))
        router.push(`/story/${final.workId}`)
        return
      } else {
        const err = await overrideResp.json()
        toast.error(t('editor.publishConfirmFailed', { error: err.error || t('editor.unknownError') }))
        return
      }
    } catch (e) {
      toast.error(t('editor.publishConfirmRetry'))
    }
  }

  const handleModalCancel = () => {
    setModalState(prev => ({ ...prev, open: false }))
    toast.info(t('editor.publishingCancelled'))
  }

  const handleUploadComplete = (results: any[]) => {
    
    // Track if content was uploaded
    if (results.length > 0 && results[0].sections?.length > 0) {
      setCurrentWork(prev => ({ ...prev, hasContent: true }))
      setEditorMode({ type: 'editor' }) // Switch to editor mode to edit uploaded content
    }
  }

  const getFormatIcon = (format: ContentFormat) => {
    switch (format) {
      case 'novel': return <BookOpen size={20} />
      case 'article': return <FileText size={20} />
      case 'comic': return <ImageIcon size={20} />
      case 'hybrid': return <Palette size={20} />
      default: return <FileText size={20} />
    }
  }

  const getProgressPercentage = () => {
    if (projectStats.targetWords === 0) return 0
    return Math.min((projectStats.totalWords / projectStats.targetWords) * 100, 100)
  }

  return (
    <AppLayout>
      <div className="fixed inset-0 left-0 md:left-64 flex flex-col bg-white dark:bg-gray-900">
        {/* Header */}
        <div className="bg-gray-800 border-b border-gray-700 px-6 py-4 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button 
                onClick={() => window.history.back()}
                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
              >
                <ArrowLeft size={20} />
              </button>
              
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
                  {getFormatIcon(formatType)}
                </div>
                <div>
                  <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
                    {currentWork.title || (mode === 'create' ? t('editor.newFormat', { format: formatType }) : t('editor.untitledWork'))}
                    {currentWork.isDraft && (
                      <Badge variant="warning" className="ml-2">{t('story.draft')}</Badge>
                    )}
                  </h1>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {currentWork.title 
                      ? t('editor.statsLine', { chapters: currentWork.chaptersCount, words: currentWork.wordsCount.toLocaleString() })
                      : mode === 'create' 
                        ? currentWork.isDraft 
                          ? t('editor.workingOnDraft')
                          : t('editor.createMasterpiece')
                        : t('comments.loading')
                    }
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              {/* Mode Toggle */}
              <div className="flex bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
                <button
                  onClick={() => setEditorMode({ type: 'editor' })}
                  className={`px-3 py-1 text-sm rounded-md transition-colors ${
                    editorMode.type === 'editor'
                      ? 'bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  <FileText size={14} className="inline mr-1" />
                  {t('editor.editorTab')}
                </button>
                <button
                  onClick={() => setEditorMode({ type: 'uploader' })}
                  className={`px-3 py-1 text-sm rounded-md transition-colors ${
                    editorMode.type === 'uploader'
                      ? 'bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  <Upload size={14} className="inline mr-1" />
                  {t('nav.upload')}
                </button>
              </div>

              {/* Quick Actions */}
              <div className="flex items-center space-x-2">
                {/* Publish Button - only show for drafts with content */}
                {currentWork.isDraft && currentWork.hasContent && (
                  <button
                    onClick={() => handlePublish({ 
                      content: 'current_content', // This would be the actual content from the editor
                      readyForReview: true 
                    })}
                    className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors flex items-center space-x-1"
                  >
                    <Upload size={16} />
                    <span>{t('editor.publishWork')}</span>
                  </button>
                )}
                
                {/* Content Warning for empty drafts */}
                {currentWork.isDraft && !currentWork.hasContent && (
                  <div className="px-3 py-2 bg-orange-100 dark:bg-orange-900 text-orange-700 dark:text-orange-300 rounded-lg text-sm">
                    {t('editor.addContentToPublish')}
                  </div>
                )}

                <button
                  onClick={() => setQuickActions(prev => ({ ...prev, autoSave: !prev.autoSave }))}
                  className={`p-2 rounded-lg transition-colors ${
                    quickActions.autoSave 
                      ? 'bg-green-100 dark:bg-green-900 text-green-600 dark:text-green-400' 
                      : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                  title={t('editor.autoSave')}
                >
                  <Save size={16} />
                </button>
                
                <button
                  onClick={() => setQuickActions(prev => ({ ...prev, livePreview: !prev.livePreview }))}
                  className={`p-2 rounded-lg transition-colors ${
                    quickActions.livePreview 
                      ? 'bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400' 
                      : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                  title={t('editor.livePreview')}
                >
                  <Eye size={16} />
                </button>

                <button
                  onClick={() => setShowStatsBar(!showStatsBar)}
                  className={`p-2 rounded-lg transition-colors ${
                    showStatsBar 
                      ? 'bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-400' 
                      : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                  title={t('editor.toggleStatsBar')}
                >
                  <Zap size={16} />
                </button>

                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
                  title={t('nav.settings')}
                >
                  <Settings size={16} />
                </button>

                <button className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">
                  <MoreHorizontal size={16} />
                </button>
              </div>
            </div>
          </div>

          {/* Progress Bar - NaNoWriMo Style Goal Tracking */}
          {formatType === 'novel' && quickActions.goalMode && projectStats.targetWords > 0 && (
            <div className="mt-4">
              <div className="flex items-center justify-between text-sm mb-1">
                <span className="text-gray-600 dark:text-gray-400">
                  {t('editor.progress', { current: projectStats.totalWords.toLocaleString(), target: projectStats.targetWords.toLocaleString() })}
                </span>
                <span className="text-gray-600 dark:text-gray-400">
                  {getProgressPercentage().toFixed(1)}%
                </span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                <div
                  className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${getProgressPercentage()}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Quick Stats Bar - Toggleable */}
        {showStatsBar && (
          <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-2">
            <div className="flex items-center justify-between text-sm">
            <div className="flex items-center space-x-6">
              <div className="flex items-center space-x-1 text-gray-600 dark:text-gray-400">
                <BookOpen size={14} />
                <span>{t('editor.chapterCount', { count: projectStats.chaptersWritten })}</span>
              </div>
              <div className="flex items-center space-x-1 text-gray-600 dark:text-gray-400">
                <FileText size={14} />
                <span>{t('reader.words', { count: projectStats.totalWords.toLocaleString() })}</span>
              </div>
              <div className="flex items-center space-x-1 text-gray-600 dark:text-gray-400">
                <Users size={14} />
                <span>{t('editor.subscriberCount', { count: currentWork.subscribers })}</span>
              </div>
              <div className="flex items-center space-x-1 text-gray-600 dark:text-gray-400">
                <Calendar size={14} />
                <span>{t('editor.lastSavedAt', { time: projectStats.lastSaved ? new Date(projectStats.lastSaved).toLocaleTimeString() : t('editor.never') })}</span>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="text-green-600 dark:text-green-400">
                {t('editor.dailyGoalLine', { count: projectStats.dailyGoal })}
              </div>
              <div className="text-blue-600 dark:text-blue-400">
                {t('editor.timeLine', { h: Math.floor(projectStats.timeSpent / 60), m: projectStats.timeSpent % 60 })}
              </div>
            </div>
          </div>
          </div>
        )}

        {/* Main Content */}
        <div className="flex-1 overflow-hidden">
          {showStartPicker ? (
            /* ── Publishing flow entry picker (#105) ─────────────────────── */
            <div className="flex items-center justify-center h-full bg-gray-50 dark:bg-gray-900 p-6">
              <div className="max-w-lg w-full">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white text-center mb-2">
                  {t('editor.startTitle')}
                </h2>
                <p className="text-gray-500 dark:text-gray-400 text-center text-sm mb-8">
                  {t('editor.startSubtitle')}
                </p>
                <div className="grid grid-cols-1 gap-4">
                  <button
                    onClick={() => setStartPickerDismissed(true)}
                    className="flex items-start gap-4 p-5 bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 rounded-xl hover:border-blue-500 dark:hover:border-blue-500 hover:shadow-md transition-all text-left"
                  >
                    <span className="text-3xl flex-shrink-0 mt-0.5">✍️</span>
                    <div>
                      <p className="font-semibold text-gray-900 dark:text-white">{t('editor.startScratch')}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                        {t('editor.startScratchDesc')}
                      </p>
                    </div>
                  </button>

                  <button
                    onClick={() => { setEditorMode({ type: 'uploader' }); setStartPickerDismissed(true) }}
                    className="flex items-start gap-4 p-5 bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 rounded-xl hover:border-purple-500 dark:hover:border-purple-500 hover:shadow-md transition-all text-left"
                  >
                    <span className="text-3xl flex-shrink-0 mt-0.5">📄</span>
                    <div>
                      <p className="font-semibold text-gray-900 dark:text-white">{t('editor.startUpload')}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                        {t('editor.startUploadDesc')}
                      </p>
                    </div>
                  </button>

                  <button
                    onClick={() => { setPasteMode(true); setStartPickerDismissed(true) }}
                    className="flex items-start gap-4 p-5 bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 rounded-xl hover:border-green-500 dark:hover:border-green-500 hover:shadow-md transition-all text-left"
                  >
                    <span className="text-3xl flex-shrink-0 mt-0.5">📋</span>
                    <div>
                      <p className="font-semibold text-gray-900 dark:text-white">{t('editor.startPaste')}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                        {t('editor.startPasteDesc')}
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          ) : pasteMode ? (
            /* ── Paste text panel (#105) ─────────────────────────────────── */
            <div className="flex flex-col h-full bg-gray-50 dark:bg-gray-900 p-6 overflow-auto">
              <div className="max-w-2xl w-full mx-auto flex flex-col flex-1">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t('editor.pasteTitle')}</h2>
                  <button
                    onClick={() => { setPasteMode(false); setStartPickerDismissed(false) }}
                    className="text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 dark:text-gray-300"
                  >
                    ← {t('reader.back')}
                  </button>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
                  {t('editor.pasteHelp')}
                </p>
                <textarea
                  value={pasteText}
                  onChange={e => setPasteText(e.target.value)}
                  placeholder={t('editor.pastePlaceholder')}
                  className="flex-1 min-h-64 w-full px-4 py-3 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl text-sm font-mono resize-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
                <div className="flex items-center justify-between mt-4">
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {pasteText.trim() ? t('editor.approxWords', { count: pasteText.trim().split(/\s+/).length }) : t('editor.nothingPasted')}
                  </p>
                  <button
                    disabled={!pasteText.trim()}
                    onClick={() => {
                      const paragraphs = pasteText.split(/\n\n+/).filter(p => p.trim())
                      const blocks = paragraphs.map(para => ({
                        id: Math.random().toString(36).slice(2, 10),
                        type: 'prose' as const,
                        text: para.trim(),
                      }))
                      const doc = {
                        type: 'chapter' as const,
                        version: '1.0.0',
                        metadata: {
                          id: 'new',
                          title: 'Chapter 1',
                          chapterNumber: 1,
                          author: { id: '', name: '' },
                          language: 'en',
                          wordCount: pasteText.trim().split(/\s+/).filter(Boolean).length,
                          created: new Date().toISOString(),
                          modified: new Date().toISOString(),
                          status: 'draft' as const,
                          tags: [],
                        },
                        content: blocks,
                      }
                      setLoadedContent(doc)
                      setPasteMode(false)
                      setEditorMode({ type: 'editor' })
                    }}
                    className="px-6 py-2.5 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    {t('editor.importIntoEditor')}
                  </button>
                </div>
              </div>
            </div>
          ) : editorMode.type === 'editor' ? (
            <ChaptursEditor
              workId={workId || 'new'}
              chapterId={chapterId}
              initialDocument={loadedContent}
              onSave={async (document: ChaptDocument) => {
                
                // Convert ChaptDocument to API format
                const saveData = {
                  title: document.metadata.title,
                  content: JSON.stringify(document.content),
                  wordCount: document.metadata.wordCount,
                  status: document.metadata.status,
                  chaptNumber: document.metadata.chapterNumber
                }
                
                await handleSave(saveData)
              }}
              onPublish={async (document: ChaptDocument) => {
                
                // Convert ChaptDocument to API format
                const publishData = {
                  title: document.metadata.title,
                  content: JSON.stringify(document.content),
                  wordCount: document.metadata.wordCount,
                  status: 'published',
                  chaptNumber: document.metadata.chapterNumber
                }
                
                
                // Use handlePublish for drafts, or direct API call for existing works
                if (currentWork.isDraft && draftId) {
                  await handlePublish(publishData)
                } else if (workId) {
                  // Publishing a chapter on an existing work
                  try {
                    // Determine if this is an update or new chapter
                    const isUpdate = !!chapterId
                    const endpoint = isUpdate 
                      ? `/api/works/${workId}/sections/${chapterId}`
                      : `/api/works/${workId}/sections`
                    const method = isUpdate ? 'PATCH' : 'POST'
                    
                    
                    const response = await fetch(endpoint, {
                      method,
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(publishData)
                    })

                    
                    if (response.ok) {
                      const result = await response.json()

                      // If this was a new chapter, update the URL with the chapterId
                      if (!isUpdate && result.section?.id) {
                        const newChapterId = result.section.id
                        // Update URL without reload to track chapterId for future saves
                        window.history.replaceState(
                          {},
                          '',
                          `/creator/editor?workId=${workId}&chapterId=${newChapterId}`
                        )
                      }

                      // Build success message with assessment info if available
                      let successMessage = t('editor.chapterPublished')
                      if (result.assessment?.success) {
                        const { tier, score, feedback } = result.assessment
                        successMessage += t('editor.qualityAssessmentComplete', { tier, score })
                        if (feedback) {
                          successMessage += t('editor.feedbackLine', { feedback })
                        }
                      } else if (result.rateLimited) {
                        successMessage += t('editor.assessmentQueued')
                      }

                      toast.success(successMessage)
                      // Redirect to the published work story page (has proper navigation)
                      router.push(`/story/${workId}`)
                    } else {
                      const error = await response.json()
                      
                      // Show detailed validation errors if available
                      if (error.validationErrors && error.details) {
                        
                        const errorDetails = error.validationErrors.join('\n• ')
                        toast.error(t('editor.publishChapterIssues', { error: error.error, issues: errorDetails }))
                      } else {
                        toast.error(t('editor.publishChapterFailed', { error: error.error || t('editor.unknownError') }))
                      }
                    }
                  } catch (error) {
                    toast.error(t('editor.publishChapterRetry'))
                  }
                } else {
                  // No workId or draftId - need to create work first
                  toast.warning(t('editor.saveDraftFirst'))
                }
              }}
            />
          ) : (
            <div className="h-full overflow-auto p-6">
              <div className="max-w-4xl mx-auto">
                <div className="mb-6">
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                    {t('editor.uploadContent')}
                  </h2>
                  <p className="text-gray-600 dark:text-gray-400">
                    {t('editor.uploadContentDesc', { format: formatType })}
                  </p>
                </div>

                <AdvancedUploader
                  formatType={formatType}
                  workId={draftId || workId} // Use draftId for new drafts, workId for existing works
                  onUploadComplete={handleUploadComplete}
                  maxFileSize={20} // server caps parse-document at 20MB
                />
              </div>
            </div>
          )}
        </div>

        {/* Settings Panel */}
        {showSettings && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-2xl mx-4 max-h-[80vh] overflow-auto">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white">{t('editor.projectSettings')}</h3>
                <button
                  onClick={() => setShowSettings(false)}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
                >
                  ×
                </button>
              </div>

              <div className="space-y-6">
                {/* Basic Settings */}
                <div>
                  <h4 className="text-lg font-medium text-gray-900 dark:text-white mb-4">{t('creator.basicInfo')}</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        {t('creator.workTitle')}
                      </label>
                      <input
                        type="text"
                        value={currentWork.title}
                        onChange={(e) => setCurrentWork(prev => ({ ...prev, title: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        {t('editor.formatType')}
                      </label>
                      <select
                        value={currentWork.formatType}
                        onChange={(e) => setCurrentWork(prev => ({ ...prev, formatType: e.target.value as ContentFormat }))}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700"
                      >
                        <option value="novel">{t('search.novel')}</option>
                        <option value="article">{t('search.article')}</option>
                        <option value="comic">{t('search.comic')}</option>
                        <option value="hybrid">{t('search.hybrid')}</option>
                      </select>
                    </div>
                  </div>
                  
                  <div className="mt-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      {t('creator.description')}
                    </label>
                    <textarea
                      value={currentWork.description}
                      onChange={(e) => setCurrentWork(prev => ({ ...prev, description: e.target.value }))}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700"
                    />
                  </div>
                </div>

                {/* Writing Goals */}
                {/* Writing Goals - only show when goal mode is enabled */}
                {formatType === 'novel' && quickActions.goalMode && (
                  <div>
                    <h4 className="text-lg font-medium text-gray-900 dark:text-white mb-4">{t('editor.writingGoals')}</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          {t('editor.targetWordCount')}
                        </label>
                        <input
                          type="number"
                          value={projectStats.targetWords}
                          onChange={(e) => setProjectStats(prev => ({ ...prev, targetWords: parseInt(e.target.value) || 0 }))}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          {t('editor.dailyWordGoal')}
                        </label>
                        <input
                          type="number"
                          value={projectStats.dailyGoal}
                          onChange={(e) => setProjectStats(prev => ({ ...prev, dailyGoal: parseInt(e.target.value) || 0 }))}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Editor Preferences */}
                <div>
                  <h4 className="text-lg font-medium text-gray-900 dark:text-white mb-4">{t('editor.editorPreferences')}</h4>
                  <div className="space-y-3">
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={quickActions.autoSave}
                        onChange={(e) => setQuickActions(prev => ({ ...prev, autoSave: e.target.checked }))}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:text-blue-400"
                      />
                      <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">{t('editor.autoSaveChanges')}</span>
                    </label>
                    
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={quickActions.livePreview}
                        onChange={(e) => setQuickActions(prev => ({ ...prev, livePreview: e.target.checked }))}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:text-blue-400"
                      />
                      <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">{t('editor.livePreviewMode')}</span>
                    </label>
                    
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={quickActions.focusMode}
                        onChange={(e) => setQuickActions(prev => ({ ...prev, focusMode: e.target.checked }))}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:text-blue-400"
                      />
                      <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">{t('editor.focusMode')}</span>
                    </label>
                    
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={quickActions.goalMode}
                        onChange={(e) => {
                          setQuickActions(prev => ({ ...prev, goalMode: e.target.checked }))
                          // Set default target when enabling goal mode
                          if (e.target.checked && projectStats.targetWords === 0) {
                            setProjectStats(prev => ({ 
                              ...prev, 
                              targetWords: formatType === 'novel' ? 50000 : 10000 
                            }))
                          }
                        }}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:text-blue-400"
                      />
                      <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">
                        {t('editor.goalMode')}
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 mt-8">
                <button
                  onClick={() => setShowSettings(false)}
                  className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
                >
                  {t('editor.cancel')}
                </button>
                <button
                  onClick={() => {
                    // Save settings
                    setShowSettings(false)
                  }}
                  className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                >
                  {t('editor.saveSettings')}
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Maturity confirmation modal */}
        <ConfirmMatureModal
          open={modalState.open}
          suggestedRating={modalState.suggestedRating}
          validationDetails={modalState.validationDetails}
          onConfirm={handleModalConfirm}
          onCancel={handleModalCancel}
        />
      </div>
    </AppLayout>
  )
}
