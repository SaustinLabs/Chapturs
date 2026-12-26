'use client'

import { useState, useEffect, useMemo } from 'react'
import { formatDistanceToNow } from 'date-fns'
import {
  ThumbsUp,
  Reply,
  MoreVertical,
  Edit3,
  Trash2,
  Flag,
  Pin,
  EyeOff,
  Eye,
  SmilePlus,
  Sparkles
} from 'lucide-react'
import CommentForm from './CommentForm'
import ReportModal from './ReportModal'
import EmojiPicker from './EmojiPicker'
import type { Comment, CommentUser } from '@/types/comment'
import { measureTextRows } from '@/hooks/usePretext'
import { Tooltip } from '@/components/ui/Tooltip'
import { useT } from '@/components/I18nProvider'

interface CommentItemProps {
  comment: Comment
  workId: string
  isCreator: boolean
  currentUserId?: string
  depth?: number
  onCommentUpdated: (comment: Comment) => void
  onCommentDeleted: (commentId: string) => void
  onReplyAdded: (parentId: string, reply: Comment) => void
}

export default function CommentItem({
  comment,
  workId,
  isCreator,
  currentUserId,
  depth = 0,
  onCommentUpdated,
  onCommentDeleted,
  onReplyAdded
}: CommentItemProps) {
  const { t } = useT()
  const [showReplyForm, setShowReplyForm] = useState(false)
  const [showReplies, setShowReplies] = useState(true)
  const [isEditing, setIsEditing] = useState(false)
  const [editContent, setEditContent] = useState(comment.content)
  const [showMenu, setShowMenu] = useState(false)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [showReportModal, setShowReportModal] = useState(false)
  const [loading, setLoading] = useState(false)
  const [liked, setLiked] = useState(
    comment.likes?.some(like => like.userId === currentUserId) || false
  )
  const [likeCount, setLikeCount] = useState(comment.likeCount)
  const [reactions, setReactions] = useState<{ emoji: string, userIds: string[] }[]>([])
  const [spoilerIndices, setSpoilerIndices] = useState(new Set<number>())

  // Parse reactions on mount
  useEffect(() => {
    if (comment.reactions && Array.isArray(comment.reactions)) {
      setReactions(comment.reactions.map(r => ({ emoji: r.emoji, userIds: r.users.map(u => u.id) })))
    } else if (typeof comment.reactions === 'string') {
      try {
        setReactions(JSON.parse(comment.reactions))
      } catch (e) {
        setReactions([])
      }
    }
  }, [comment.reactions])

  const [isContentBlurred, setIsContentBlurred] = useState(false)

  const isOwner = currentUserId === comment.userId
  const canEdit = isOwner && !comment.isEdited && isWithinEditWindow()
  const canDelete = isOwner || isCreator
  const canModerate = isCreator

  function isWithinEditWindow() {
    const fiveMinutesAgo = Date.now() - 5 * 60 * 1000
    return new Date(comment.createdAt).getTime() > fiveMinutesAgo
  }

  const handleLike = async () => {
    if (!currentUserId || loading) return

    setLoading(true)
    try {
      const response = await fetch(`/api/comments/${comment.id}/like`, {
        method: 'POST'
      })

      const data = await response.json()

      if (response.ok) {
        setLiked(data.liked)
        setLikeCount(prev => prev + (data.liked ? 1 : -1))
      }
    } catch (error) {
    } finally {
      setLoading(false)
    }
  }

  const handleReaction = async (emoji: string) => {
    if (!currentUserId || loading) return

    setLoading(true)
    try {
      const response = await fetch(`/api/comments/${comment.id}/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emoji })
      })

      if (response.ok) {
        const data = await response.json()
        if (data.success && data.reactions) {
          setReactions(data.reactions)
        }
      } else {
      }
    } catch (error) {
    } finally {
      setLoading(false)
      setShowEmojiPicker(false)
    }
  }

  const handleEdit = async () => {
    if (!editContent.trim()) return

    setLoading(true)
    try {
      const response = await fetch(`/api/comments/${comment.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: editContent })
      })

      const data = await response.json()

      if (response.ok) {
        onCommentUpdated(data.comment)
        setIsEditing(false)
      }
    } catch (error) {
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm(t('social.confirmDelete'))) return

    setLoading(true)
    try {
      const response = await fetch(`/api/comments/${comment.id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        onCommentDeleted(comment.id)
      }
    } catch (error) {
    } finally {
      setLoading(false)
    }
  }

  const handleFeature = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/comments/${comment.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isFeatured: !comment.isFeatured })
      })

      const data = await response.json()

      if (response.ok) {
        onCommentUpdated(data.comment)
      }
    } catch (error) {
    } finally {
      setLoading(false)
    }
  }

  const handlePin = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/comments/${comment.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPinned: !comment.isPinned })
      })

      const data = await response.json()

      if (response.ok) {
        onCommentUpdated(data.comment)
      }
    } catch (error) {
    } finally {
      setLoading(false)
    }
  }

  const handleHide = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/comments/${comment.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isHidden: !comment.isHidden })
      })

      const data = await response.json()

      if (response.ok) {
        onCommentUpdated(data.comment)
      }
    } catch (error) {
    } finally {
      setLoading(false)
    }
  }

  const maxDepth = 3
  const canReply = depth < maxDepth && currentUserId
  const editRows = useMemo(
    () => measureTextRows(editContent, '14px Inter', 560, 20, { whiteSpace: 'pre-wrap' }, 3, 14),
    [editContent]
  )
  const sortedReplies = useMemo(() => {
    if (!comment.replies) return []
    return [...comment.replies].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
  }, [comment.replies])

  return (
    <div className={`${depth > 0 ? 'ml-8 mt-4' : ''}`}>
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white font-medium">
              {comment.user.displayName?.[0] || comment.user.username[0].toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-medium text-gray-900 dark:text-gray-100">
                  {comment.user.displayName || comment.user.username}
                </span>
                {comment.user.isPremium && (
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" aria-label={t('social.premiumMember')} />
                )}
                {comment.isPinned && (
                  <Pin className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                )}
                {comment.isFeatured && (
                  <Sparkles className="w-4 h-4 text-amber-500" aria-label={t('story.featuredComment')} />
                )}
              </div>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
                {comment.isEdited && t('social.edited')}
              </span>
            </div>
          </div>

          {/* Actions menu */}
          {currentUserId && (
            <div className="relative">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="p-1 hover:bg-gray-100 rounded"
              >
                <MoreVertical className="w-5 h-5 text-gray-500 dark:text-gray-400" />
              </button>

              {showMenu && (
                <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-10">
                  {canEdit && (
                    <button
                      onClick={() => {
                        setIsEditing(true)
                        setShowMenu(false)
                      }}
                      className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 dark:text-gray-300"
                    >
                      <Edit3 className="w-4 h-4" />
                      {t('social.edit')}
                    </button>
                  )}
                  {canDelete && (
                    <button
                      onClick={() => {
                        handleDelete()
                        setShowMenu(false)
                      }}
                      className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-gray-50 dark:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                      {t('social.delete')}
                    </button>
                  )}
                  {canModerate && (
                    <>
                      <Tooltip content={t('social.featureTooltip')} side="top">
                      <button
                        onClick={() => {
                          handleFeature()
                          setShowMenu(false)
                        }}
                        className="w-full flex items-center gap-2 px-4 py-2 text-sm text-amber-600 hover:bg-amber-50 dark:text-amber-400"
                      >
                        <Sparkles className="w-4 h-4" />
                        {comment.isFeatured ? t('social.unfeature') : t('social.feature')}
                      </button>
                      </Tooltip>
                      <Tooltip content={t('social.pinTooltip')} side="top">
                      <button
                        onClick={() => {
                          handlePin()
                          setShowMenu(false)
                        }}
                        className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 dark:text-gray-300"
                      >
                        <Pin className="w-4 h-4" />
                        {comment.isPinned ? t('social.unpin') : t('social.pin')}
                      </button>
                      </Tooltip>
                      <Tooltip content={comment.isHidden ? t('social.unhideTooltip') : t('social.hideTooltip')} side="top">
                      <button
                        onClick={() => {
                          handleHide()
                          setShowMenu(false)
                        }}
                        className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 dark:text-gray-300"
                      >
                        {comment.isHidden ? (
                          <>
                            <Eye className="w-4 h-4" />
                            {t('social.show')}
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-4 h-4" />
                            {t('social.hide')}
                          </>
                        )}
                      </button>
                      </Tooltip>
                    </>
                  )}
                  {!isOwner && (
                    <button
                      onClick={() => {
                        setShowReportModal(true)
                        setShowMenu(false)
                      }}
                      className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 dark:text-gray-300"
                    >
                      <Flag className="w-4 h-4" />
                      {t('social.report')}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Content */}
        {isEditing ? (
          <div className="mb-3">
            <textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={editRows}
            />
            <div className="flex items-center gap-2 mt-2">
              <button
                onClick={handleEdit}
                disabled={loading}
                className="px-3 py-1 text-sm font-medium text-white bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-50"
              >
                {t('social.save')}
              </button>
              <button
                onClick={() => {
                  setIsEditing(false)
                  setEditContent(comment.content)
                }}
                className="px-3 py-1 text-sm font-medium text-gray-700 hover:text-gray-900 dark:text-gray-100"
              >
                {t('translation.cancel')}
              </button>
            </div>
          </div>
        ) : (
          <>
            <p
              className="text-gray-800 mb-3 whitespace-pre-wrap dark:text-gray-200"
              style={{
                filter: isContentBlurred ? 'blur(8px)' : 'none',
                transition: 'filter 0.2s ease'
              }}
            >
              {comment.content}
            </p>
            {isContentBlurred && (
              <button
                onClick={() => setIsContentBlurred(false)}
                className="text-sm text-blue-600 hover:text-blue-800 dark:text-blue-200"
              >
                {t('social.showSpoiler')}
              </button>
            )}
          </>
        )}

        {/* Reactions Display */}
        {reactions && reactions.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {reactions.map((reaction, idx) => {
              const hasReacted = currentUserId ? reaction.userIds.includes(currentUserId) : false
              return (
                <button
                  key={idx}
                  onClick={() => handleReaction(reaction.emoji)}
                  disabled={!currentUserId || loading}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-sm border transition-colors ${
                    hasReacted
                      ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/30 dark:border-blue-800 dark:text-blue-300'
                      : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-gray-700'
                  }`}
                  title={reaction.userIds.length === 1 ? t('reactions.countOne') : t('reactions.count', { count: reaction.userIds.length })}
                >
                  <span className="text-base leading-none">{reaction.emoji}</span>
                  <span className="text-xs font-medium ml-1">{reaction.userIds.length}</span>
                </button>
              )
            })}
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-4 relative">
          <button
            onClick={handleLike}
            disabled={!currentUserId || loading}
            className={`flex items-center gap-1 text-sm ${
              liked ? 'text-blue-600 font-medium' : 'text-gray-500 hover:text-blue-600'
            } disabled:opacity-50`}
          >
            <ThumbsUp className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
            {likeCount > 0 && <span>{likeCount}</span>}
          </button>

          {canReply && (
            <button
              onClick={() => setShowReplyForm(!showReplyForm)}
              className="flex items-center gap-1 text-sm text-gray-500 hover:text-blue-600 dark:text-gray-400"
            >
              <Reply className="w-4 h-4" />
              {t('social.reply')}
            </button>
          )}

          {currentUserId && (
            <div className="relative">
              <button
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                className="flex items-center gap-1 text-sm text-gray-500 hover:text-blue-600 dark:text-gray-400"
                title={t('social.addReaction')}
              >
                <SmilePlus className="w-4 h-4" />
                {t('social.react')}
              </button>

              {showEmojiPicker && (
                <div className="absolute top-full mt-2 left-0 z-50">
                  <EmojiPicker
                    onSelect={(emoji) => handleReaction(emoji)}
                    onClose={() => setShowEmojiPicker(false)}
                  />
                </div>
              )}
            </div>
          )}

          {comment.replyCount > 0 && !comment.replies && (
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {comment.replyCount === 1 ? t('social.replyOne') : t('social.replyCount', { count: comment.replyCount })}
            </span>
          )}

          {comment.replies && comment.replies.length > 0 && (
            <button
              onClick={() => setShowReplies(prev => !prev)}
              className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-300"
            >
              {showReplies ? t('social.hideReplies') : t('social.showReplies', { count: comment.replies.length })}
            </button>
          )}
        </div>

        {/* Reply form */}
        {showReplyForm && (
          <div className="mt-4">
            <CommentForm
              workId={workId}
              sectionId={comment.sectionId || undefined}
              parentId={comment.id}
              onCommentAdded={(reply) => {
                onReplyAdded(comment.id, reply)
                setShowReplyForm(false)
              }}
              onCancel={() => setShowReplyForm(false)}
              placeholder={t('social.replyPlaceholder')}
              autoFocus
            />
          </div>
        )}
      </div>

      {/* Replies */}
      {showReplies && comment.replies && comment.replies.length > 0 && (
        <div className="mt-2">
          {sortedReplies.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              workId={workId}
              isCreator={isCreator}
              currentUserId={currentUserId}
              depth={depth + 1}
              onCommentUpdated={onCommentUpdated}
              onCommentDeleted={onCommentDeleted}
              onReplyAdded={onReplyAdded}
            />
          ))}
        </div>
      )}

      {/* Report Modal */}
      <ReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        targetId={comment.id}
        targetType="comment"
      />
    </div>
  )
}
