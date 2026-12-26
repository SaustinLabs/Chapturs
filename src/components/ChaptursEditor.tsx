'use client'

import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { ChaptDocument, ContentBlock, BlockType, ProseBlock, HeadingBlock, DividerBlock, DialogueBlock, ChatBlock, PhoneBlock, NarrationBlock, ImageBlock, EditorState, ChatPlatform } from '@/types/chapt'
import { ChatBlockEditor, PhoneBlockEditor, DialogueBlockEditor, NarrationBlockEditor, ImageBlockEditor } from './BlockEditors'
import { PlusCircle, Save, Eye, Edit3, Type, MessageSquare, Smartphone, Users, SplitSquareVertical, Image as ImageIcon, AlignLeft, AlignCenter, AlignRight, Maximize, Sparkles, X, ChevronRight, UserPlus } from 'lucide-react'
import EditorSidebar from './EditorSidebar'
import HtmlWithHighlights from './HtmlWithHighlights'
import SelectionActionToolbar from './SelectionActionToolbar'
import CharacterProfileModal from './CharacterProfileModal'
import QualityReportModal from './QualityReportModal'
import PrePublishChecklist from './PrePublishChecklist'
import ChapterEditor from './editor/ChapterEditor'
import { Activity, Clock } from 'lucide-react'
import { measureTextRows } from '@/hooks/usePretext'
import { buildEditorSelectionActions } from '@/lib/selectionActionRegistry'
import { useToast } from '@/components/ui/Toast'
import Modal from '@/components/ui/Modal'
import { useT } from '@/components/I18nProvider'

interface ChaptursEditorProps {
  workId: string
  chapterId?: string
  initialDocument?: ChaptDocument
  onSave?: (document: ChaptDocument) => Promise<void>
  onPublish?: (document: ChaptDocument) => Promise<void>
}

export default function ChaptursEditor({
  workId, 
  chapterId, 
  initialDocument,
  onSave,
  onPublish 
}: ChaptursEditorProps) {
  const router = useRouter()
  const { toast } = useToast()
  const { t } = useT()

  // Suggest Edit modal state
  const [showSuggestModal, setShowSuggestModal] = useState(false)
  const [suggestComment, setSuggestComment] = useState("")
  const [suggestLoading, setSuggestLoading] = useState(false)
  const [suggestError, setSuggestError] = useState("")
  const [suggested, setSuggested] = useState(false)
  
  // Initialize editor state
  const [editorState, setEditorState] = useState<EditorState>(() => ({
    document: initialDocument || createEmptyDocument(workId, chapterId),
    currentBlockId: null,
    selection: null,
    mode: 'edit',
    language: 'en',
    isDirty: false,
    lastSaved: null
  }))

  const [showBlockMenu, setShowBlockMenu] = useState(false)
  const [blockMenuPosition, setBlockMenuPosition] = useState({ top: 0, left: 0 })
  const [insertAfterBlockId, setInsertAfterBlockId] = useState<string | null>(null)
  
  const autoSaveTimer = useRef<NodeJS.Timeout | null>(null)

  // Glossary system state
        const [localGlossary, setLocalGlossary] = useState<any[]>([])
  const [selectedText, setSelectedText] = useState('')
  const [showGlossaryModal, setShowGlossaryModal] = useState(false)
  const [glossaryTerm, setGlossaryTerm] = useState('')
  const [glossaryDefinition, setGlossaryDefinition] = useState('')

  // Character profile state
  const [localCharacters, setLocalCharacters] = useState<any[]>([])
  const [showCharacterModal, setShowCharacterModal] = useState(false)

  // Quality Assessment state
  const [showQualityModal, setShowQualityModal] = useState(false)
  const [isAssessing, setIsAssessing] = useState(false)
  const [assessmentData, setAssessmentData] = useState<any>(null)

  // Sidebar state
  const [showSidebar, setShowSidebar] = useState(false)
  const [glossaryRefreshKey, setGlossaryRefreshKey] = useState(0)
  const [characterRefreshKey, setCharacterRefreshKey] = useState(0)
  const glossaryDefinitionRows = useMemo(
    () => measureTextRows(glossaryDefinition, '14px Inter', 520, 20, { whiteSpace: 'pre-wrap' }, 4, 14),
    [glossaryDefinition]
  )
  
  // Checklist & Scheduling state
  const [showChecklist, setShowChecklist] = useState(false)
  const [isScheduling, setIsScheduling] = useState(false)
  const [isSplitPreview, setIsSplitPreview] = useState(false)
  const [selectionPosition, setSelectionPosition] = useState({ top: 0, left: 0 })
  const previewPaneRef = useRef<HTMLDivElement | null>(null)
  const [lockError, setLockError] = useState<string | null>(null)
  const [hasChapterLock, setHasChapterLock] = useState(false)

  // Track text selection
  useEffect(() => {
    const handleSelectionChange = () => {
      const selection = window.getSelection()
      const text = selection?.toString().trim() || ''
      setSelectedText(text)

      if (selection && !selection.isCollapsed && text) {
        const range = selection.getRangeAt(0)
        const rect = range.getBoundingClientRect()
        setSelectionPosition({
          top: rect.bottom + window.scrollY + 10,
          left: rect.left + window.scrollX
        })
      }
    }

    document.addEventListener('selectionchange', handleSelectionChange)
    return () => document.removeEventListener('selectionchange', handleSelectionChange)
  }, [])

  // Update editor state when initialDocument changes (for loading existing chapters)
  useEffect(() => {
    if (!initialDocument) return
    setEditorState(prevState => {
      // Don't let a reload of the same chapter wipe in-progress edits
      if (prevState.isDirty && prevState.document.metadata.id === initialDocument.metadata.id) {
        return prevState
      }
      return { ...prevState, document: initialDocument, isDirty: false }
    })
  }, [initialDocument])

  useEffect(() => {
    if (!chapterId) return

    let cancelled = false

    const acquireOrRenew = async () => {
      try {
        const response = await fetch(`/api/works/${workId}/sections/${chapterId}/lock`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ttlMs: 90_000 }),
        })

        if (cancelled) return

        if (response.status === 423) {
          const data = await response.json().catch(() => null)
          const holder = data?.lock?.displayName || data?.lock?.username || t('canvas.anotherCollaborator')
          setHasChapterLock(false)
          setLockError(t('canvas.lockedBy', { name: holder }))
          return
        }

        if (!response.ok) {
          setHasChapterLock(false)
          setLockError(t('canvas.lockUnavailable'))
          return
        }

        setHasChapterLock(true)
        setLockError(null)
      } catch {
        if (cancelled) return
        setHasChapterLock(false)
        setLockError(t('canvas.lockUnavailable'))
      }
    }

    acquireOrRenew()
    const interval = setInterval(acquireOrRenew, 30_000)

    return () => {
      cancelled = true
      clearInterval(interval)
      fetch(`/api/works/${workId}/sections/${chapterId}/lock`, {
        method: 'DELETE',
        keepalive: true,
      }).catch(() => {})
    }
  }, [chapterId, workId, t])

  // Glossary handlers
  const handleAddToGlossary = () => {
    if (!selectedText) return
    setGlossaryTerm(selectedText)
    setGlossaryDefinition('')
    setShowGlossaryModal(true)
  }

  // Character handlers
  const handleAddCharacterProfile = () => {
    if (!selectedText) return
    setShowCharacterModal(true)
  }

  const selectionActions = useMemo(
    () =>
      buildEditorSelectionActions({
        onAddGlossary: handleAddToGlossary,
        onAddCharacter: handleAddCharacterProfile
      }),
    [selectedText]
  )

  // Load glossary entries for this work and expose them globally so preview/reader renderers can highlight
  useEffect(() => {
    let mounted = true
    const loadGlossary = async () => {
      try {
        const currentChapterNum = editorState.document.metadata.chapterNumber || 1
        const res = await fetch(`/api/works/${workId}/glossary?chapter=${currentChapterNum}`)
        if (!res.ok) return
        const data = await res.json()
        const entries = data?.entries || []
        if (!mounted) return
        setLocalGlossary(entries)
        try { (window as any).__CURRENT_GLOSSARY_TERMS__ = entries } catch (e) {}
      } catch (e) {
        console.error('Failed to load glossary for editor preview', e)
      }
    }

    loadGlossary()

    return () => { mounted = false }
  }, [workId, glossaryRefreshKey, editorState.document.metadata.chapterNumber])

  // Load character profiles for this work
  useEffect(() => {
    let mounted = true
    const loadCharacters = async () => {
      try {
        const currentChapterNum = editorState.document.metadata.chapterNumber || 1
        const res = await fetch(`/api/works/${workId}/characters?chapter=${currentChapterNum}`)
        if (!res.ok) return
        const data = await res.json()
        const characters = data?.characters || []
        if (!mounted) return
        setLocalCharacters(characters)
        try { (window as any).__CURRENT_CHARACTERS__ = characters } catch (e) {}
      } catch (e) {
        console.error('Failed to load characters for editor preview', e)
      }
    }

    loadCharacters()

    return () => { mounted = false }
  }, [workId, characterRefreshKey, editorState.document.metadata.chapterNumber])

  const handleSaveGlossary = async () => {
    if (!glossaryTerm || !glossaryDefinition) return

    try {
      const currentChapterNum = editorState.document.metadata.chapterNumber || 1
      
      const response = await fetch(`/api/works/${workId}/glossary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          term: glossaryTerm,
          definition: glossaryDefinition,
          currentChapter: currentChapterNum, // Track which chapter this definition is for
          category: 'general',
          chapters: [currentChapterNum]
        })
      })

      if (response.ok) {
        setShowGlossaryModal(false)
        setGlossaryTerm('')
        setGlossaryDefinition('')
        setSelectedText('')
        // Trigger sidebar to reload glossary
        setGlossaryRefreshKey(prev => prev + 1)
      } else {
        const error = await response.json()
        toast.error(t('canvas.glossarySaveFailedDetail', { error: error.error || t('canvas.unknownError') }))
      }
    } catch (error) {
      console.error('Error saving glossary:', error)
      toast.error(t('canvas.glossarySaveFailed'))
    }
  }

  const handleSaveCharacter = async (characterData: any) => {
    try {
      const currentChapterNum = editorState.document.metadata.chapterNumber || 1
      
      const response = await fetch(`/api/works/${workId}/characters`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...characterData,
          firstAppearance: characterData.firstAppearance || currentChapterNum
        })
      })

      if (response.ok) {
        setShowCharacterModal(false)
        setSelectedText('')
        // Trigger sidebar to reload characters
        setCharacterRefreshKey(prev => prev + 1)
      } else {
        const error = await response.json()
        throw new Error(error.error || t('canvas.saveCharacterFailed'))
      }
    } catch (error) {
      console.error('Error saving character:', error)
      throw error
    }
  }


  // Auto-save functionality
  useEffect(() => {
    if (!editorState.isDirty || !onSave) return

    if (autoSaveTimer.current) {
      clearTimeout(autoSaveTimer.current)
    }

    autoSaveTimer.current = setTimeout(() => {
      handleSave()
    }, 2000) // Auto-save after 2 seconds of inactivity

    return () => {
      if (autoSaveTimer.current) {
        clearTimeout(autoSaveTimer.current)
      }
    }
  }, [editorState.document, editorState.isDirty])

  useEffect(() => {
    if (!isSplitPreview || !editorState.currentBlockId || !previewPaneRef.current) return

    const previewNode = previewPaneRef.current.querySelector<HTMLElement>(
      `[data-preview-block-id="${editorState.currentBlockId}"]`
    )

    if (previewNode) {
      previewNode.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
  }, [isSplitPreview, editorState.currentBlockId])

  // Save handler
  const handleSave = useCallback(async () => {
    if (!onSave) return
    if (chapterId && !hasChapterLock) {
      toast.warning(t('canvas.lockNotHeld'))
      return
    }

    try {
      // Update word count before saving
      const wordCount = calculateWordCount(editorState.document.content)
      const updatedDocument = {
        ...editorState.document,
        metadata: {
          ...editorState.document.metadata,
          wordCount,
          modified: new Date().toISOString()
        }
      }

      await onSave(updatedDocument)
      
      setEditorState(prev => ({
        ...prev,
        document: updatedDocument,
        isDirty: false,
        lastSaved: new Date().toISOString()
      }))
    } catch (error) {
      console.error('Failed to save:', error)
      toast.error(t('canvas.saveFailed'))
    }
  }, [editorState.document, onSave, toast, chapterId, hasChapterLock, t])

  const handleRunQualityCheck = async () => {
    if (!chapterId) {
      toast.warning(t('canvas.saveBeforeAssess'))
      return
    }
    
    setShowQualityModal(true)
    setIsAssessing(true)
    
    try {
      // We must pass sectionId to our backend route
      const response = await fetch(`/api/works/${workId}/assess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sectionId: chapterId })
      })

      if (response.ok) {
        const data = await response.json()
        setAssessmentData(data.assessment)
      } else {
        const err = await response.json()
        toast.error(t('canvas.assessmentFailedDetail', { error: err.error || t('canvas.unknownError') }))
        setShowQualityModal(false)
      }
    } catch (error) {
      console.error(error)
      toast.error(t('canvas.assessmentConnectFailed'))
      setShowQualityModal(false)
    } finally {
      setIsAssessing(false)
    }
  }

  // Block manipulation
  const addBlock = useCallback((type: BlockType, afterBlockId: string | null = null) => {
    const newBlock = createBlockByType(type)
    
    setEditorState(prev => {
      const content = [...prev.document.content]
      
      if (afterBlockId === null) {
        // Add to end
        content.push(newBlock)
      } else {
        // Insert after specific block
        const index = content.findIndex(b => b.id === afterBlockId)
        if (index !== -1) {
          content.splice(index + 1, 0, newBlock)
        } else {
          content.push(newBlock)
        }
      }

      return {
        ...prev,
        document: {
          ...prev.document,
          content
        },
        currentBlockId: newBlock.id,
        isDirty: true
      }
    })

    setShowBlockMenu(false)
  }, [])

  const updateBlock = useCallback((blockId: string, updates: Partial<ContentBlock>) => {
    setEditorState(prev => ({
      ...prev,
      document: {
        ...prev.document,
        content: prev.document.content.map(block =>
          block.id === blockId ? { ...block, ...updates } as ContentBlock : block
        )
      },
      isDirty: true
    }))
  }, [])

  const deleteBlock = useCallback((blockId: string) => {
    setEditorState(prev => ({
      ...prev,
      document: {
        ...prev.document,
        content: prev.document.content.filter(block => block.id !== blockId)
      },
      isDirty: true
    }))
  }, [])

  const moveBlock = useCallback((blockId: string, direction: 'up' | 'down') => {
    setEditorState(prev => {
      const content = [...prev.document.content]
      const index = content.findIndex(b => b.id === blockId)
      
      if (index === -1) return prev
      if (direction === 'up' && index === 0) return prev
      if (direction === 'down' && index === content.length - 1) return prev

      const newIndex = direction === 'up' ? index - 1 : index + 1
      const [movedBlock] = content.splice(index, 1)
      content.splice(newIndex, 0, movedBlock)

      return {
        ...prev,
        document: {
          ...prev.document,
          content
        },
        isDirty: true
      }
    })
  }, [])

  // Block menu handlers
  const showBlockMenuAt = (afterBlockId: string | null, event: React.MouseEvent) => {
    const rect = (event.target as HTMLElement).getBoundingClientRect()
    const menuHeight = 400 // Approximate max height of menu
    const viewportHeight = window.innerHeight
    
    // Calculate position - if menu would overflow bottom, position it above the button
    let top = rect.bottom + 10
    if (top + menuHeight > viewportHeight) {
      top = Math.max(10, viewportHeight - menuHeight - 10)
    }
    
    setBlockMenuPosition({ top, left: rect.left })
    setInsertAfterBlockId(afterBlockId)
    setShowBlockMenu(true)
  }

  // Toggle preview mode
  const toggleMode = () => {
    setEditorState(prev => ({
      ...prev,
      mode: prev.mode === 'edit' ? 'preview' : 'edit'
    }))
  }

  // Calculate word count
  const wordCount = editorState.document.metadata.wordCount

  // Permission logic (MVP: only show Suggest Edit if user can edit but not publish)
  // TODO: Replace with real permission check from props/context
  const canEdit = typeof onSave === 'function' && !onPublish

  return (
    <div className="h-full flex flex-col bg-gray-900 overflow-hidden relative">
      {/* Toolbar */}
      <div className="bg-gray-800 border-b border-gray-700 px-6 py-3 flex items-center justify-between sticky top-0 z-10 flex-shrink-0">
        <div className="flex items-center gap-4">
          <input
            type="text"
            value={editorState.document.metadata.title}
            disabled={Boolean(chapterId && !hasChapterLock)}
            onChange={(e) => setEditorState(prev => ({
              ...prev,
              document: {
                ...prev.document,
                metadata: { ...prev.document.metadata, title: e.target.value }
              },
              isDirty: true
            }))}
            placeholder={t('canvas.chapterTitle')}
            className="text-xl font-semibold border-none outline-none focus:ring-2 focus:ring-blue-500 rounded px-2 py-1 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400"
          />
          <span className="text-sm text-gray-900 dark:text-gray-100 font-medium">{t('canvas.wordCount', { n: wordCount })}</span>
          
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleMode}
            className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-2 text-gray-900 dark:text-gray-100"
          >
            {editorState.mode === 'edit' ? (
              <><Eye size={16} /> {t('canvas.preview')}</>
            ) : (
              <><Edit3 size={16} /> {t('canvas.edit')}</>
            )}
          </button>

          <button
            onClick={() => {
              setIsSplitPreview(prev => !prev)
              setEditorState(prev => ({ ...prev, mode: 'edit' }))
            }}
            className={`px-3 py-1.5 text-sm border rounded flex items-center gap-2 ${{
              true: 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
              false: 'border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700'
            }[String(isSplitPreview) as 'true' | 'false']}`}
            title={t('canvas.toggleSplitPreview')}
          >
            <SplitSquareVertical size={16} />
            {t('canvas.split')}
          </button>
          

          <button
            onClick={handleRunQualityCheck}
            disabled={!chapterId || editorState.isDirty}
            title={editorState.isDirty ? t('canvas.saveChapterFirst') : t('canvas.assessQuality')}
            className="px-3 py-1.5 text-sm bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300 rounded hover:bg-indigo-200 dark:hover:bg-indigo-800 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <Activity size={16} />
            {t('canvas.assess')}
          </button>

          {/* Suggest Edit button (only for collaborators with edit but not publish) */}
          {canEdit && (
            <button
              onClick={() => setShowSuggestModal(true)}
              disabled={suggested}
              className={`px-3 py-1.5 text-sm bg-yellow-500 text-white rounded hover:bg-yellow-600 flex items-center gap-2 ${suggested ? 'opacity-60 cursor-not-allowed' : ''}`}
              title={t('canvas.suggestEditTitle')}
            >
              {t('canvas.suggestEdit')}
              {suggested && <span className="ml-2 bg-yellow-700 text-xs px-2 py-0.5 rounded">{t('canvas.suggested')}</span>}
            </button>
          )}
      {/* Suggest Edit Modal */}
      <Modal isOpen={showSuggestModal} onClose={() => setShowSuggestModal(false)} title={t('canvas.suggestEdit')} size="md">
        <div className="mb-3">
          <label className="block text-sm font-medium text-gray-300 mb-1">{t('canvas.proposedContent')}</label>
          <pre className="w-full p-3 bg-gray-900 text-gray-100 rounded border border-gray-700 whitespace-pre-wrap text-sm max-h-64 overflow-y-auto">{JSON.stringify(editorState.document.content, null, 2)}</pre>
        </div>
        <div className="mb-3">
          <label className="block text-sm font-medium text-gray-300 mb-1">{t('canvas.commentOptional')}</label>
          <input
            type="text"
            value={suggestComment}
            onChange={e => setSuggestComment(e.target.value)}
            className="w-full px-3 py-2 border border-gray-600 rounded bg-gray-900 text-gray-100"
            placeholder={t('canvas.suggestCommentPlaceholder')}
            disabled={suggestLoading}
          />
        </div>
        {suggestError && <div className="text-red-400 mb-2">{suggestError}</div>}
        <div className="flex justify-end gap-2 mt-4">
          <button
            onClick={() => setShowSuggestModal(false)}
            className="px-4 py-2 text-sm text-gray-500 hover:text-gray-200 dark:text-gray-400"
            disabled={suggestLoading}
          >{t('canvas.cancel')}</button>
          <button
            onClick={async () => {
              setSuggestLoading(true);
              setSuggestError("");
              try {
                const res = await fetch(`/api/works/${workId}/sections/${chapterId}/suggestions`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    proposedContent: JSON.stringify(editorState.document.content),
                    proposerComment: suggestComment,
                  }),
                });
                if (!res.ok) throw new Error(t('canvas.proposeFailed'));
                toast.success(t('canvas.suggestionSubmitted'));
                setSuggested(true);
                setShowSuggestModal(false);
                setSuggestComment("");
              } catch (err) {
                setSuggestError(err instanceof Error ? err.message : t('canvas.proposeFailed'));
              } finally {
                setSuggestLoading(false);
              }
            }}
            disabled={suggestLoading}
            className="px-4 py-2 text-sm bg-yellow-500 text-white rounded hover:bg-yellow-600 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {suggestLoading ? t('canvas.proposing') : t('canvas.propose')}
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-3 dark:text-gray-400">{t('canvas.suggestionReviewNote')}</p>
      </Modal>

          <button
            onClick={handleSave}
            disabled={!editorState.isDirty || Boolean(chapterId && !hasChapterLock)}
            className="px-4 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <Save size={16} />
            {editorState.isDirty ? t('canvas.save') : t('canvas.saved')}
          </button>

          {onPublish && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setIsScheduling(true)
                  setShowChecklist(true)
                }}
                className="px-3 py-1.5 text-sm bg-gray-700 text-gray-300 rounded hover:bg-gray-600 flex items-center gap-2"
                title={t('canvas.scheduleTitle')}
              >
                <Clock size={16} />
                {t('canvas.schedule')}
              </button>
              <button
                onClick={() => {
                  setIsScheduling(false)
                  setShowChecklist(true)
                }}
                disabled={Boolean(chapterId && !hasChapterLock)}
                className="px-4 py-1.5 text-sm bg-green-600 text-white rounded hover:bg-green-700 font-bold"
              >
                {t('canvas.publish')}
              </button>
            </div>
          )}
        </div>
      </div>

      {chapterId && lockError && (
        <div className="bg-amber-900/50 border-b border-amber-700 px-6 py-3 text-amber-200 text-sm">
          {t('canvas.lockBanner', { message: lockError })}
        </div>
      )}

      {/* Pre-Publish Checklist Modal */}
      <PrePublishChecklist
        isOpen={showChecklist}
        onClose={() => setShowChecklist(false)}
        document={editorState.document}
        workId={workId}
        isScheduling={isScheduling}
        onConfirm={async (scheduledDate) => {
          setShowChecklist(false)
          if (scheduledDate) {
            // Call scheduling API
            try {
              const res = await fetch(`/api/works/${workId}/sections/${chapterId}/schedule`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ scheduledDate })
              })
              if (res.ok) {
                toast.success(t('canvas.scheduledFor', { date: new Date(scheduledDate).toLocaleString() }))
              }
            } catch (e) {
              console.error('Scheduling failed')
              toast.error(t('canvas.schedulingFailed'))
            }
          } else if (onPublish) {
            // Immediate publish
            onPublish(editorState.document)
          }
        }}
      />

      {/* Floating Sidebar Toggle Button - positioned below this component's toolbar */}
      <button
        onClick={() => setShowSidebar(!showSidebar)}
        className={`absolute right-0 top-[57px] z-20 py-3 px-2 rounded-l-lg shadow-lg transition-all ${
          showSidebar 
            ? 'bg-blue-600 text-white' 
            : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
        }`}
        title={showSidebar ? t('canvas.closeResources') : t('canvas.openResources')}
      >
        <ChevronRight 
          size={20} 
          className={`transform transition-transform ${showSidebar ? '' : 'rotate-180'}`}
        />
      </button>

      {/* Editor Content — sidebar is absolute/overlay so no margin needed */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden bg-white dark:bg-gray-900">
        <div className="max-w-4xl mx-auto py-8 px-6 pb-96">
          {isSplitPreview ? (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {/* Left: TipTap editor */}
              <div className="min-w-0">
                <div className="mb-3 text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">{t('canvas.editorLabel')}</div>
                <ChapterEditor
                  initialBlocks={editorState.document.content}
                  chapterKey={chapterId || 'new'}
                  onChange={(blocks) => {
                    if (chapterId && !hasChapterLock) return
                    setEditorState(prev => ({
                      ...prev,
                      document: { ...prev.document, content: blocks },
                      isDirty: true
                    }))
                  }}
                />
              </div>

              {/* Right: read-only preview */}
              <div ref={previewPaneRef} className="min-w-0 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 max-h-[70vh] overflow-y-auto">
                <div className="mb-3 text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">{t('canvas.livePreview')}</div>
                {editorState.document.content.map((block, index) => (
                  <div
                    key={`preview-${block.id}`}
                    data-preview-block-id={block.id}
                    onClick={() => setEditorState(prev => ({ ...prev, currentBlockId: block.id }))}
                    className="cursor-pointer"
                  >
                    <BlockRenderer
                      block={block}
                      mode="preview"
                      isActive={editorState.currentBlockId === block.id}
                      onUpdate={() => {}}
                      onDelete={() => {}}
                      onMoveUp={() => {}}
                      onMoveDown={() => {}}
                      onFocus={() => {}}
                      onAddBlockAfter={() => {}}
                      canMoveUp={index > 0}
                      canMoveDown={index < editorState.document.content.length - 1}
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : editorState.mode === 'edit' ? (
            /* Edit mode: single TipTap document editor */
            <ChapterEditor
              initialBlocks={editorState.document.content}
              chapterKey={chapterId || 'new'}
              onChange={(blocks) => {
                if (chapterId && !hasChapterLock) return
                setEditorState(prev => ({
                  ...prev,
                  document: { ...prev.document, content: blocks },
                  isDirty: true
                }))
              }}
            />
          ) : (
            /* Preview mode: read-only block rendering with glossary highlights */
            <>
              {editorState.document.content.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-gray-500 dark:text-gray-400">{t('canvas.noContent')}</p>
                </div>
              ) : (
                editorState.document.content.map((block, index) => (
                  <BlockRenderer
                    key={block.id}
                    block={block}
                    mode="preview"
                    isActive={editorState.currentBlockId === block.id}
                    onUpdate={() => {}}
                    onDelete={() => {}}
                    onMoveUp={() => {}}
                    onMoveDown={() => {}}
                    onFocus={() => {}}
                    onAddBlockAfter={() => {}}
                    canMoveUp={index > 0}
                    canMoveDown={index < editorState.document.content.length - 1}
                  />
                ))
              )}
            </>
          )}
        </div>
      </div>

      {/* Block Type Menu */}
      {showBlockMenu && (
        <>
          <div
            className="fixed inset-0 z-20"
            onClick={() => setShowBlockMenu(false)}
          />
          <div
            className="fixed z-30 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-2 w-64 max-h-[80vh] overflow-y-auto"
            style={{ top: blockMenuPosition.top, left: blockMenuPosition.left }}
          >
            <BlockTypeMenu onSelectBlock={(type) => addBlock(type, insertAfterBlockId)} />
          </div>
        </>
      )}

      {/* Character Profile Modal */}
      <CharacterProfileModal
        isOpen={showCharacterModal}
        onClose={() => {
          setShowCharacterModal(false)
          setSelectedText('')
        }}
        onSave={handleSaveCharacter}
        initialCharacter={selectedText ? { 
          name: selectedText, 
          aliases: [], 
          role: '', 
          personalityTraits: [] 
        } : null}
        currentChapter={editorState.document.metadata.chapterNumber || 1}
      />

      {/* Glossary Modal */}
      {showGlossaryModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-lg mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">{t('canvas.addGlossaryEntry')}</h3>
              <button
                onClick={() => {
                  setShowGlossaryModal(false)
                  setGlossaryTerm('')
                  setGlossaryDefinition('')
                }}
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
              >
                <X size={20} className="text-gray-500 dark:text-gray-400" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('canvas.term')}
                </label>
                <input
                  type="text"
                  value={glossaryTerm}
                  onChange={(e) => setGlossaryTerm(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-purple-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  placeholder={t('canvas.termPlaceholder')}
                  autoFocus
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('canvas.definition')}
                </label>
                <textarea
                  value={glossaryDefinition}
                  onChange={(e) => setGlossaryDefinition(e.target.value)}
                  rows={glossaryDefinitionRows}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-purple-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  placeholder={t('canvas.definitionPlaceholder')}
                />
              </div>
            </div>
            
            <div className="flex items-center justify-end space-x-3 mt-6">
              <button
                onClick={() => {
                  setShowGlossaryModal(false)
                  setGlossaryTerm('')
                  setGlossaryDefinition('')
                }}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
              >
                {t('canvas.cancel')}
              </button>
              <button
                onClick={handleSaveGlossary}
                disabled={!glossaryTerm || !glossaryDefinition}
                className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <Sparkles size={16} />
                {t('canvas.saveEntry')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Text Selection Toolbar */}
      <SelectionActionToolbar
        visible={Boolean(selectedText && editorState.mode === 'edit' && !showGlossaryModal && !showCharacterModal)}
        position={selectionPosition}
        actions={selectionActions}
        onClose={() => setSelectedText('')}
      />

      {/* Quality Report Modal */}
      <QualityReportModal 
        isOpen={showQualityModal}
        isLoading={isAssessing}
        assessment={assessmentData}
        onClose={() => setShowQualityModal(false)}
      />

      {/* Editor Sidebar */}
      <EditorSidebar
        key={`${glossaryRefreshKey}-${characterRefreshKey}`}
        isOpen={showSidebar}
        onClose={() => setShowSidebar(false)}
        workId={workId}
        currentChapterId={chapterId}
        document={editorState.document}
        characters={localCharacters}
        onCharacterRefresh={() => setCharacterRefreshKey(prev => prev + 1)}
        onNavigateToChapter={(id) => {
          // This would navigate to a different chapter
          // For now, we could reload the page with new chapterId
          if (workId) {
            router.push(`/creator/editor?workId=${workId}&chapterId=${id}`)
          }
        }}
      />
    </div>
  )
}

// ============================================================================
// BLOCK CONVERSION HELPER
// ============================================================================

function convertBlockType(block: ContentBlock, newType: BlockType): Partial<ContentBlock> {
  // If converting to the same type, no change needed
  if (block.type === newType) return {}

  const baseBlock = {
    type: newType,
    id: block.id,
  }

  // Extract text content from current block if applicable
  let textContent = ''
  if (block.type === 'prose') {
    textContent = (block as ProseBlock).text || ''
  } else if (block.type === 'heading') {
    textContent = (block as HeadingBlock).text || ''
  } else if (block.type === 'narration') {
    textContent = (block as NarrationBlock).text || ''
  } else if (block.type === 'dialogue') {
    // Get first line of dialogue
    const dialogueBlock = block as DialogueBlock
    if (dialogueBlock.lines && dialogueBlock.lines.length > 0) {
      textContent = dialogueBlock.lines[0].text || ''
    }
  }

  // Create appropriate structure for new type
  switch (newType) {
    case 'prose':
      return { ...baseBlock, text: textContent } as Partial<ProseBlock>
    
    case 'heading':
      return { ...baseBlock, text: textContent, level: 2 } as Partial<HeadingBlock>
    
    case 'narration':
      return { 
        ...baseBlock, 
        text: textContent,
        style: { variant: 'box' }
      } as Partial<NarrationBlock>
    
    case 'dialogue':
      return {
        ...baseBlock,
        lines: textContent ? [{
          speaker: 'Speaker',
          text: textContent
        }] : []
      } as Partial<DialogueBlock>
    
    case 'chat':
      return {
        ...baseBlock,
        platform: 'generic' as ChatPlatform,
        messages: textContent ? [{
          id: crypto.randomUUID(),
          user: 'User',
          text: textContent,
          timestamp: new Date().toISOString(),
          status: 'sent'
        }] : []
      } as Partial<ChatBlock>
    
    case 'phone':
      return {
        ...baseBlock,
        phoneType: 'generic',
        content: textContent ? [{
          id: crypto.randomUUID(),
          user: 'Contact',
          text: textContent,
          timestamp: new Date().toISOString()
        }] : []
      } as Partial<PhoneBlock>
    
    case 'divider':
      return { ...baseBlock, style: 'line' } as Partial<DividerBlock>
    
    default:
      return baseBlock as Partial<ContentBlock>
  }
}

// ============================================================================
// BLOCK RENDERER
// ============================================================================

interface BlockRendererProps {
  block: ContentBlock
  mode: 'edit' | 'preview' | 'translate'
  isActive: boolean
  onUpdate: (updates: Partial<ContentBlock>) => void
  onDelete: () => void
  onMoveUp: () => void
  onMoveDown: () => void
  onFocus: () => void
  onAddBlockAfter: (e: React.MouseEvent) => void
  canMoveUp: boolean
  canMoveDown: boolean
}

function BlockRenderer({ 
  block, 
  mode, 
  isActive, 
  onUpdate, 
  onDelete, 
  onMoveUp, 
  onMoveDown,
  onFocus,
  onAddBlockAfter,
  canMoveUp,
  canMoveDown
}: BlockRendererProps) {
  
  const [showControls, setShowControls] = useState(false)
  const [showTypeMenu, setShowTypeMenu] = useState(false)
  const [showAlignMenu, setShowAlignMenu] = useState(false)
  const { t } = useT()

  // Show controls when block is active (focused) OR when hovering
  const controlsVisible = (mode === 'edit' && (showControls || isActive))

  // Determine alignment class
  const alignmentClass = block.align === 'left' ? 'mr-auto' :
                        block.align === 'right' ? 'ml-auto' :
                        block.align === 'center' ? 'mx-auto' :
                        block.align === 'full' ? 'w-full' :
                        'w-full' // default to full width

  // Determine max width based on alignment
  const maxWidthClass = block.align === 'full' ? 'max-w-full' :
                       block.type === 'phone' ? 'max-w-md' :
                       'max-w-2xl'

  return (
    <div
      className={`group relative mb-4 ${alignmentClass} ${maxWidthClass}`}
      onMouseEnter={() => setShowControls(true)}
      onMouseLeave={() => setShowControls(false)}
    >
      <div 
        className={`relative ${isActive ? 'ring-2 ring-blue-500 rounded' : ''}`}
        onClick={onFocus}
      >
        {/* Block Controls */}
        {controlsVisible && (
          <div className="absolute -left-12 top-0 flex flex-col gap-1 bg-white dark:bg-gray-800 rounded shadow-sm p-1 border border-gray-200 dark:border-gray-700 z-20">
            <button
              onClick={onMoveUp}
              disabled={!canMoveUp}
              className="p-1 text-gray-900 hover:text-blue-600 dark:text-gray-100 dark:hover:text-blue-400 disabled:opacity-30 font-bold"
              title={t('canvas.moveUp')}
            >
              ↑
            </button>
            <button
              onClick={onMoveDown}
              disabled={!canMoveDown}
              className="p-1 text-gray-900 hover:text-blue-600 dark:text-gray-100 dark:hover:text-blue-400 disabled:opacity-30 font-bold"
              title={t('canvas.moveDown')}
            >
              ↓
            </button>
            <button
              onClick={() => setShowAlignMenu(!showAlignMenu)}
              className="p-1 text-gray-900 hover:text-blue-600 dark:text-gray-100 dark:hover:text-blue-400"
              title={t('canvas.alignBlock')}
            >
              {block.align === 'left' && <AlignLeft size={16} />}
              {block.align === 'right' && <AlignRight size={16} />}
              {block.align === 'center' && <AlignCenter size={16} />}
              {(block.align === 'full' || !block.align) && <Maximize size={16} />}
            </button>
            <button
              onClick={() => setShowTypeMenu(!showTypeMenu)}
              className="p-1 text-gray-900 hover:text-blue-600 dark:text-gray-100 dark:hover:text-blue-400"
              title={t('canvas.changeBlockType')}
            >
              <Edit3 size={16} />
            </button>
            <button
              onClick={onAddBlockAfter}
              className="p-1 text-gray-900 hover:text-blue-600 dark:text-gray-100 dark:hover:text-blue-400"
              title={t('canvas.addBlock')}
            >
              <PlusCircle size={16} />
            </button>
            <button
              onClick={onDelete}
              className="p-1 text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 font-bold"
              title={t('canvas.delete')}
            >
              ×
            </button>
          </div>
        )}

      {/* Alignment Menu */}
      {showAlignMenu && (
        <div className="absolute -left-48 top-12 w-40 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded shadow-lg p-2 z-30">
          <div className="text-xs font-medium text-gray-900 dark:text-gray-100 mb-2">{t('canvas.align')}</div>
          <button
            onClick={() => {
              onUpdate({ align: 'left' })
              setShowAlignMenu(false)
            }}
            className="w-full text-left px-2 py-1 text-sm text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
          >
            <AlignLeft size={14} className="inline mr-2" />
            {t('canvas.alignLeft')}
          </button>
          <button
            onClick={() => {
              onUpdate({ align: 'center' })
              setShowAlignMenu(false)
            }}
            className="w-full text-left px-2 py-1 text-sm text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
          >
            <AlignCenter size={14} className="inline mr-2" />
            {t('canvas.alignCenter')}
          </button>
          <button
            onClick={() => {
              onUpdate({ align: 'right' })
              setShowAlignMenu(false)
            }}
            className="w-full text-left px-2 py-1 text-sm text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
          >
            <AlignRight size={14} className="inline mr-2" />
            {t('canvas.alignRight')}
          </button>
          <button
            onClick={() => {
              onUpdate({ align: 'full' })
              setShowAlignMenu(false)
            }}
            className="w-full text-left px-2 py-1 text-sm text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
          >
            <Maximize size={14} className="inline mr-2" />
            {t('canvas.fullWidth')}
          </button>
        </div>
      )}

      {/* Block Type Change Menu */}
      {showTypeMenu && (
        <div className="absolute -left-48 top-0 w-40 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded shadow-lg p-2 z-30">
          <div className="text-xs font-medium text-gray-900 dark:text-gray-100 mb-2">{t('canvas.changeTo')}</div>
          <button
            onClick={() => {
              onUpdate(convertBlockType(block, 'prose'))
              setShowTypeMenu(false)
            }}
            disabled={block.type === 'prose'}
            className="w-full text-left px-2 py-1 text-sm text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 rounded disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Type size={14} className="inline mr-2" />
            {t('canvas.blockProse')}
          </button>
          <button
            onClick={() => {
              onUpdate(convertBlockType(block, 'heading'))
              setShowTypeMenu(false)
            }}
            disabled={block.type === 'heading'}
            className="w-full text-left px-2 py-1 text-sm text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 rounded disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Type size={14} className="inline mr-2" />
            {t('canvas.blockHeading')}
          </button>
          <button
            onClick={() => {
              onUpdate(convertBlockType(block, 'narration'))
              setShowTypeMenu(false)
            }}
            disabled={block.type === 'narration'}
            className="w-full text-left px-2 py-1 text-sm text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 rounded disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <SplitSquareVertical size={14} className="inline mr-2" />
            {t('canvas.blockNarration')}
          </button>
          <button
            onClick={() => {
              onUpdate(convertBlockType(block, 'dialogue'))
              setShowTypeMenu(false)
            }}
            disabled={block.type === 'dialogue'}
            className="w-full text-left px-2 py-1 text-sm text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 rounded disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Users size={14} className="inline mr-2" />
            {t('canvas.blockDialogue')}
          </button>
          <button
            onClick={() => {
              onUpdate(convertBlockType(block, 'chat'))
              setShowTypeMenu(false)
            }}
            disabled={block.type === 'chat'}
            className="w-full text-left px-2 py-1 text-sm text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 rounded disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <MessageSquare size={14} className="inline mr-2" />
            {t('canvas.blockChat')}
          </button>
          <button
            onClick={() => {
              onUpdate(convertBlockType(block, 'phone'))
              setShowTypeMenu(false)
            }}
            disabled={block.type === 'phone'}
            className="w-full text-left px-2 py-1 text-sm text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 rounded disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Smartphone size={14} className="inline mr-2" />
            {t('canvas.blockPhone')}
          </button>
          <button
            onClick={() => {
              onUpdate(convertBlockType(block, 'image'))
              setShowTypeMenu(false)
            }}
            disabled={block.type === 'image'}
            className="w-full text-left px-2 py-1 text-sm text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 rounded disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ImageIcon size={14} className="inline mr-2" />
            {t('canvas.blockImage')}
          </button>
          <hr className="my-1 border-gray-200 dark:border-gray-700" />
          <button
            onClick={() => setShowTypeMenu(false)}
            className="w-full text-left px-2 py-1 text-xs text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
          >
            {t('canvas.cancel')}
          </button>
        </div>
      )}

      {/* Block Content */}
      <div className="min-h-[40px]">
        {block.type === 'prose' && (
          <ProseBlockEditor block={block as ProseBlock} mode={mode} onUpdate={onUpdate} />
        )}
        {block.type === 'heading' && (
          <HeadingBlockEditor block={block as HeadingBlock} mode={mode} onUpdate={onUpdate} />
        )}
        {block.type === 'divider' && (
          <DividerBlockEditor block={block as DividerBlock} mode={mode} />
        )}
        {block.type === 'dialogue' && (
          <DialogueBlockEditor block={block as DialogueBlock} mode={mode} onUpdate={onUpdate} />
        )}
        {block.type === 'chat' && (
          <ChatBlockEditor block={block as ChatBlock} mode={mode} onUpdate={onUpdate} />
        )}
        {block.type === 'phone' && (
          <PhoneBlockEditor block={block as PhoneBlock} mode={mode} onUpdate={onUpdate} />
        )}
        {block.type === 'narration' && (
          <NarrationBlockEditor block={block as NarrationBlock} mode={mode} onUpdate={onUpdate} />
        )}
        {block.type === 'image' && (
          <ImageBlockEditor block={block as ImageBlock} mode={mode} onUpdate={onUpdate} />
        )}
      </div>
      </div>
    </div>
  )
}

// ============================================================================
// BLOCK TYPE EDITORS
// ============================================================================

function ProseBlockEditor({ 
  block, 
  mode, 
  onUpdate 
}: { 
  block: ProseBlock
  mode: 'edit' | 'preview' | 'translate'
  onUpdate: (updates: Partial<ProseBlock>) => void
}) {
  if (mode === 'preview' || mode === 'translate') {
    return (
      <div className="mx-auto max-w-4xl px-8">
        <div 
          className="prose max-w-none text-gray-900 dark:text-gray-100 text-base leading-relaxed mb-4" 
          style={{ textAlign: block.style?.textAlign }}
        >
          {/* Use HtmlWithHighlights to highlight both glossary terms and characters in preview */}
          <HtmlWithHighlights 
            html={block.text} 
            glossaryTerms={(window as any).__CURRENT_GLOSSARY_TERMS__ || []}
            characters={(window as any).__CURRENT_CHARACTERS__ || []}
          />
        </div>
      </div>
    )
  }

  // Edit mode is handled by ChapterEditor — ProseBlockEditor is preview/translate only
  return null
}

function HeadingBlockEditor({ 
  block, 
  mode, 
  onUpdate 
}: { 
  block: HeadingBlock
  mode: 'edit' | 'preview' | 'translate'
  onUpdate: (updates: Partial<HeadingBlock>) => void
}) {
  const { t } = useT()
  const className = "font-bold"
  const textSizeClass = block.level === 1 ? 'text-4xl' : 
                        block.level === 2 ? 'text-3xl' : 
                        block.level === 3 ? 'text-2xl' : 'text-xl'

  if (mode === 'preview' || mode === 'translate') {
    const HeadingComponent = block.level === 1 ? 'h1' :
                            block.level === 2 ? 'h2' :
                            block.level === 3 ? 'h3' : 'h4'
    
    return (
      <div className="mx-auto max-w-4xl px-8">
        <HeadingComponent className={`${className} ${textSizeClass} text-gray-900 dark:text-gray-100 mb-4`}>{block.text}</HeadingComponent>
      </div>
    )
  }

  return (
    <input
      type="text"
      value={block.text}
      onChange={(e) => onUpdate({ text: e.target.value })}
      placeholder={t('canvas.headingLevel', { n: block.level })}
      className={`w-full border-none outline-none bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 ${className} ${textSizeClass}`}
    />
  )
}

function DividerBlockEditor({ block }: { block: DividerBlock; mode: 'edit' | 'preview' | 'translate' }) {
  return (
    <div className="py-4">
      <hr className="border-gray-300" />
    </div>
  )
}

// ImageBlockEditor is imported from ./BlockEditors

// ============================================================================
// BLOCK TYPE MENU
// ============================================================================

function BlockTypeMenu({ onSelectBlock }: { onSelectBlock: (type: BlockType) => void }) {
  const { t } = useT()
  const blockTypes: Array<{ type: BlockType; label: string; icon: any; description: string }> = [
    { type: 'prose', label: t('canvas.blockProse'), icon: Type, description: t('canvas.blockProseDesc') },
    { type: 'heading', label: t('canvas.blockHeading'), icon: Type, description: t('canvas.blockHeadingDesc') },
    { type: 'dialogue', label: t('canvas.blockDialogue'), icon: Users, description: t('canvas.blockDialogueDesc') },
    { type: 'chat', label: t('canvas.blockChat'), icon: MessageSquare, description: t('canvas.blockChatDesc') },
    { type: 'phone', label: t('canvas.blockPhone'), icon: Smartphone, description: t('canvas.blockPhoneDesc') },
    { type: 'narration', label: t('canvas.blockNarration'), icon: SplitSquareVertical, description: t('canvas.blockNarrationDesc') },
    { type: 'image', label: t('canvas.blockImage'), icon: ImageIcon, description: t('canvas.blockImageDesc') },
    { type: 'divider', label: t('canvas.blockDivider'), icon: SplitSquareVertical, description: t('canvas.blockDividerDesc') },
  ]

  return (
    <div className="space-y-1">
      {blockTypes.map(({ type, label, icon: Icon, description }) => (
        <button
          key={type}
          onClick={() => onSelectBlock(type)}
          className="w-full flex items-start gap-3 px-3 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded text-left"
        >
          <Icon size={18} className="mt-0.5 flex-shrink-0 text-gray-900 dark:text-gray-100" />
          <div>
            <div className="font-medium text-sm text-gray-900 dark:text-gray-100">{label}</div>
            <div className="text-xs text-gray-700 dark:text-gray-300">{description}</div>
          </div>
        </button>
      ))}
    </div>
  )
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function createEmptyDocument(workId: string, chapterId?: string): ChaptDocument {
  return {
    type: 'chapter',
    version: '1.0.0',
    metadata: {
      id: chapterId || crypto.randomUUID(),
      title: 'Untitled Chapter',
      author: {
        id: '', // Will be filled by parent component
        name: ''
      },
      language: 'en',
      wordCount: 0,
      created: new Date().toISOString(),
      modified: new Date().toISOString(),
      status: 'draft'
    },
    content: []
  }
}

function createBlockByType(type: BlockType): ContentBlock {
  const baseBlock = {
    id: crypto.randomUUID(),
    metadata: {
      created: new Date().toISOString(),
      modified: new Date().toISOString()
    }
  }

  switch (type) {
    case 'prose':
      return { ...baseBlock, type: 'prose', text: '' }
    case 'heading':
      return { ...baseBlock, type: 'heading', text: '', level: 2 }
    case 'divider':
      return { ...baseBlock, type: 'divider' }
    case 'dialogue':
      return { ...baseBlock, type: 'dialogue', lines: [] }
    case 'chat':
      return { ...baseBlock, type: 'chat', platform: 'generic', messages: [] }
    case 'phone':
      return { ...baseBlock, type: 'phone', content: [], phoneType: 'ios' }
    case 'narration':
      return { ...baseBlock, type: 'narration', text: '', style: { variant: 'box', position: 'center' } }
    case 'image':
      return { ...baseBlock, type: 'image', url: '', alt: '' }
    default:
      return { ...baseBlock, type: 'prose', text: '' }
  }
}

function calculateWordCount(blocks: ContentBlock[]): number {
  let count = 0
  
  for (const block of blocks) {
    if (block.type === 'prose') {
      count += (block as ProseBlock).text.split(/\s+/).filter(w => w.length > 0).length
    } else if (block.type === 'heading') {
      count += (block as HeadingBlock).text.split(/\s+/).filter(w => w.length > 0).length
    } else if (block.type === 'dialogue') {
      const dialogueBlock = block as DialogueBlock
      dialogueBlock.lines.forEach(line => {
        count += line.text.split(/\s+/).filter(w => w.length > 0).length
      })
    } else if (block.type === 'chat') {
      const chatBlock = block as ChatBlock
      chatBlock.messages.forEach(msg => {
        count += msg.text.split(/\s+/).filter(w => w.length > 0).length
      })
    } else if (block.type === 'phone') {
      const phoneBlock = block as PhoneBlock
      phoneBlock.content.forEach(msg => {
        count += msg.text.split(/\s+/).filter(w => w.length > 0).length
      })
    } else if (block.type === 'narration') {
      count += (block as NarrationBlock).text.split(/\s+/).filter(w => w.length > 0).length
    }
  }
  
  return count
}
