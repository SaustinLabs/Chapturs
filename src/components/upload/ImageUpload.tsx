// ImageUpload Component - Reusable upload UI for all image types
// Free tier optimized with warnings and progress tracking

'use client'

import { useState, useRef, useEffect, ChangeEvent } from 'react'
import { EntityType } from '@/lib/image-processing'

interface ImageUploadProps {
  entityType: EntityType
  entityId?: string
  currentImage?: string
  onUploadComplete: (image: UploadedImage) => void
  onUploadError?: (error: string) => void
  onUploadingChange?: (uploading: boolean) => void
  className?: string
  label?: string
  hint?: string
  /** Visual theme. 'auto' (default) = light surface with dark-mode variants;
   *  'dark' = always-dark surfaces (e.g. dark-only pages, dark cards). */
  variant?: 'auto' | 'dark'
}

interface UploadedImage {
  id: string
  urls: {
    original: string
    thumbnail: string
    optimized: string
  }
  metadata: {
    width: number
    height: number
    size: number
    savedBytes: number
  }
  status: string
  needsReview: boolean
}

interface UsageWarning {
  level: 'safe' | 'warning' | 'critical'
  message?: string
}

export default function ImageUpload({
  entityType,
  entityId,
  currentImage,
  onUploadComplete,
  onUploadError,
  onUploadingChange,
  className = '',
  label,
  hint,
  variant = 'auto',
}: ImageUploadProps) {
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [preview, setPreview] = useState<string | null>(currentImage || null)
  const [error, setError] = useState<string | null>(null)
  const [usageWarning, setUsageWarning] = useState<UsageWarning | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Check usage on mount (client-side only)
  useEffect(() => {
    checkUsageStatus()
  }, [])

  async function checkUsageStatus() {
    // Only run on client-side
    if (typeof window === 'undefined') return
    
    try {
      const res = await fetch('/api/upload/request')
      if (res.ok) {
        const data = await res.json()
        if (data.status === 'critical') {
          setUsageWarning({
            level: 'critical',
            message: 'Storage limit reached. Only essential uploads allowed.',
          })
        } else if (data.status === 'warning') {
          setUsageWarning({
            level: 'warning',
            message: 'Approaching storage limit. Large files may be rejected.',
          })
        }
      }
    } catch (err) {
      console.warn('Failed to check usage:', err)
    }
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    // Reset state
    setError(null)
    setProgress(0)

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']
    if (!allowedTypes.includes(file.type)) {
      setError('Invalid file type. Please upload JPEG, PNG, WebP, or GIF.')
      return
    }

    // Show preview
    const reader = new FileReader()
    reader.onload = (e) => {
      setPreview(e.target?.result as string)
    }
    reader.readAsDataURL(file)

    // Start upload
    setUploading(true)
    if (onUploadingChange) onUploadingChange(true)

    try {
      // Use direct server-side upload for cover images
      if (entityType === 'cover') {
        setProgress(20)
        const formData = new FormData()
        formData.append('file', file)
        
        const uploadRes = await fetch('/api/upload/cover', {
          method: 'POST',
          body: formData,
        })

        if (!uploadRes.ok) {
          const errorData = await uploadRes.json()
          throw new Error(errorData.error || 'Failed to upload cover')
        }

        const result = await uploadRes.json()
        setProgress(100)
        setUploading(false)
        if (onUploadingChange) onUploadingChange(false)

        // Call with the optimized URL as the primary image
        onUploadComplete({
          id: 'temp-' + Date.now(),
          urls: {
            original: result.data.original,
            thumbnail: result.data.thumbnail,
            optimized: result.data.optimized,
          },
          metadata: {
            width: 0,
            height: 0,
            size: file.size,
            savedBytes: 0,
          },
          status: 'uploaded',
          needsReview: false,
        })
        return
      }

      // Original presigned URL flow for other entity types
      // 1. Request upload URL
      setProgress(10)
      const requestRes = await fetch('/api/upload/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type,
          fileSize: file.size,
          entityType,
          entityId,
        }),
      })

      if (!requestRes.ok) {
        const errorData = await requestRes.json()
        throw new Error(errorData.error || 'Failed to request upload')
      }

      const { uploadUrl, imageId, storageKey } = await requestRes.json()

      // 2. Upload directly to R2
      setProgress(30)
      // Don't set Content-Type - let the browser handle it to avoid CORS preflight issues
      const uploadRes = await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
      })

      if (!uploadRes.ok) {
        throw new Error('Failed to upload to storage')
      }

      setProgress(60)

      // 3. Confirm and process
      const confirmRes = await fetch('/api/upload/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageId,
          storageKey,
          entityType,
          entityId,
        }),
      })

      if (!confirmRes.ok) {
        const errorData = await confirmRes.json()
        throw new Error(errorData.error || 'Failed to process upload')
      }

      const { image } = await confirmRes.json()

      setProgress(100)
      setUploading(false)
      if (onUploadingChange) onUploadingChange(false)

      // Callback with result
      onUploadComplete(image)

      // Show warning if moderation needed
      if (image.needsReview) {
        setError('Image uploaded but pending moderation review.')
      }
    } catch (err) {
      setUploading(false)
      if (onUploadingChange) onUploadingChange(false)
      const errorMessage = err instanceof Error ? err.message : 'Upload failed'
      setError(errorMessage)
      if (onUploadError) {
        onUploadError(errorMessage)
      }
    }
  }

  function handleRemove() {
    setPreview(null)
    setError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const labels = {
    profile: 'Profile Picture',
    cover: 'Book Cover',
    fanart: 'Fan Art',
    chapter: 'Chapter Image',
  }

  const hints = {
    profile: 'Square image, 512x512px recommended. Max 3MB.',
    cover: 'Portrait format, 800x1200px recommended. Max 5MB.',
    fanart: 'Any size, 1200px recommended. Max 8MB.',
    chapter: 'Any size, 1600px recommended. Max 6MB.',
  }

  // Theme classes — light surfaces by default (with dark: variants for
  // class-based dark mode); explicit dark palette when variant="dark".
  const dark = variant === 'dark'
  const c = {
    label: dark ? 'text-gray-200' : 'text-gray-800 dark:text-gray-200',
    warnCritical: dark
      ? 'bg-red-900/20 border-red-700 text-red-400'
      : 'bg-red-50 border-red-300 text-red-700 dark:bg-red-900/20 dark:border-red-700 dark:text-red-400',
    warn: dark
      ? 'bg-yellow-900/20 border-yellow-700 text-yellow-400'
      : 'bg-yellow-50 border-yellow-300 text-yellow-800 dark:bg-yellow-900/20 dark:border-yellow-700 dark:text-yellow-400',
    previewBg: dark ? 'bg-gray-800' : 'bg-gray-100 dark:bg-gray-800',
    dropzone: dark
      ? 'border-gray-600 hover:border-blue-500 hover:bg-gray-800/50'
      : 'border-gray-400 hover:border-blue-500 hover:bg-blue-50 dark:border-gray-600 dark:hover:bg-gray-800/50',
    icon: dark ? 'text-gray-400' : 'text-gray-600 dark:text-gray-400',
    dropText: dark ? 'text-gray-200' : 'text-gray-800 dark:text-gray-200',
    progressText: dark ? 'text-gray-300' : 'text-gray-700 dark:text-gray-300',
    progressTrack: dark ? 'bg-gray-700' : 'bg-gray-200 dark:bg-gray-700',
    error: dark
      ? 'bg-red-900/20 border-red-700 text-red-400'
      : 'bg-red-50 border-red-300 text-red-700 dark:bg-red-900/20 dark:border-red-700 dark:text-red-400',
    hint: dark ? 'text-gray-400' : 'text-gray-600 dark:text-gray-400',
  }

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Label */}
      {label && (
        <label className={`block text-sm font-medium ${c.label}`}>
          {label}
        </label>
      )}

      {/* Usage Warning */}
      {usageWarning && usageWarning.level !== 'safe' && (
        <div
          className={`p-3 rounded-lg border text-sm ${
            usageWarning.level === 'critical' ? c.warnCritical : c.warn
          }`}
        >
          ⚠️ {usageWarning.message}
        </div>
      )}

      {/* Upload Area */}
      <div className="space-y-2">
        {preview ? (
          // Preview
          <div className="relative">
            <img
              src={preview}
              alt="Preview"
              className={`w-full h-auto max-h-64 object-contain rounded-lg ${c.previewBg}`}
            />
            {!uploading && (
              <button
                onClick={handleRemove}
                className="absolute top-2 right-2 px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm"
              >
                Remove
              </button>
            )}
          </div>
        ) : (
          // Upload Button
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className={`w-full h-32 border-2 border-dashed rounded-lg transition-colors flex flex-col items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${c.dropzone}`}
          >
            <svg
              className={`w-8 h-8 ${c.icon}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <span className={`text-sm font-medium ${c.dropText}`}>
              Click to upload {labels[entityType]}
            </span>
          </button>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
          onChange={handleFileSelect}
          className="hidden"
        />
      </div>

      {/* Progress Bar */}
      {uploading && (
        <div className="space-y-1">
          <div className={`flex items-center justify-between text-xs ${c.progressText}`}>
            <span>Uploading...</span>
            <span>{progress}%</span>
          </div>
          <div className={`w-full rounded-full h-2 ${c.progressTrack}`}>
            <div
              className="bg-blue-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className={`p-3 border rounded-lg text-sm ${c.error}`}>
          {error}
        </div>
      )}

      {/* Hint */}
      {hint && !error && (
        <p className={`text-xs ${c.hint}`}>{hint}</p>
      )}
      {!hint && !error && (
        <p className={`text-xs ${c.hint}`}>{hints[entityType]}</p>
      )}
    </div>
  )
}
