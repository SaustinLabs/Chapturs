'use client'

import { useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import AppLayout from '@/components/AppLayout'
import { CloudArrowUpIcon, CheckCircleIcon, LinkIcon } from '@heroicons/react/24/outline'

export default function BulkImportPage() {
  const { id } = useParams()
  const router = useRouter()
  const [text, setText] = useState('')
  const [url, setUrl] = useState('')
  const [splitPattern, setSplitPattern] = useState('')
  const [loading, setLoading] = useState<'paste' | 'url' | 'file' | null>(null)
  const [success, setSuccess] = useState<number | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const fail = (message: string) => setError(message)

  const importText = async (source: 'paste' | 'url' | 'file', payloadText: string) => {
    const res = await fetch(`/api/works/${id}/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: payloadText, splitPattern: splitPattern.trim() || undefined }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data?.error || data?.message || `Import failed (HTTP ${res.status})`)
    setSuccess(data?.data?.count ?? 0)
  }

  const handleImport = async () => {
    if (!text.trim()) return
    setLoading('paste')
    setError(null)
    try {
      await importText('paste', text)
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Import failed — please check your connection and try again.')
    } finally {
      setLoading(null)
    }
  }

  const handleUrlImport = async () => {
    if (!url.trim()) return
    setLoading('url')
    setError(null)
    setNotice(null)
    try {
      const res = await fetch(`/api/works/${id}/import/url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim(), splitPattern: splitPattern.trim() || undefined }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || `Import failed (HTTP ${res.status})`)
      setNotice(data?.note || null)
      setSuccess(data?.count ?? 0)
    } catch (e) {
      fail(e instanceof Error ? e.message : 'URL import failed.')
    } finally {
      setLoading(null)
    }
  }

  const handleFile = async (file: File) => {
    setLoading('file')
    setError(null)
    try {
      const name = file.name.toLowerCase()
      if (name.endsWith('.txt') || name.endsWith('.md')) {
        const body = await file.text()
        if (!body.trim()) throw new Error('That file is empty.')
        await importText('file', body)
        return
      }
      if (name.endsWith('.html') || name.endsWith('.htm')) {
        // Let the server strip tags: upload through the same parse endpoint? No —
        // send as text to the paste importer after a quick client-side strip.
        const html = await file.text()
        const doc = new DOMParser().parseFromString(html, 'text/html')
        const body = doc.body?.innerText || ''
        if (!body.trim()) throw new Error('No readable text found in that HTML file.')
        await importText('file', body)
        return
      }
      // .docx / .pdf → existing server-side parser
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch('/api/upload/parse-document', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || `Could not read that file (HTTP ${res.status})`)
      if (!data?.text?.trim()) throw new Error('No readable text found in that file.')
      await importText('file', data.text)
    } catch (e) {
      fail(e instanceof Error ? e.message : 'File import failed.')
    } finally {
      setLoading(null)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto p-8">
        <div className="mb-10">
          <h1 className="text-3xl font-black text-gray-900 dark:text-white mb-2 tracking-tight">Bulk Chapter Import</h1>
          <p className="text-gray-500 dark:text-gray-400">
            Bring your chapters from anywhere — paste your manuscript, import from a link, or upload a file. We&apos;ll detect chapter breaks and create drafts.
          </p>
        </div>

        {success !== null ? (
          <div className="bg-green-50 dark:bg-green-900/20 border border-green-100 dark:border-green-800 p-8 rounded-[2rem] text-center">
            <CheckCircleIcon className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-2xl font-black text-green-900 dark:text-green-100 mb-2">Import Successful!</h2>
            <p className="text-green-700 dark:text-green-300 mb-2">Generated {success} draft chapters.</p>
            {notice && <p className="text-sm text-green-700/80 dark:text-green-300/80 mb-6">{notice}</p>}
            <button
              onClick={() => router.push(`/creator/work/${id}/chapters`)}
              className="bg-green-600 text-white px-8 py-3 rounded-2xl font-black hover:bg-green-700 transition shadow-lg shadow-green-500/20"
            >
              Go to Chapters
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {error && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm font-semibold rounded-2xl px-5 py-3">
                {error}
              </div>
            )}
            {/* Import from link */}
            <div className="bg-white dark:bg-gray-800 rounded-[2rem] border border-gray-100 dark:border-gray-700 p-8 shadow-xl">
              <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-4 dark:text-gray-400">
                Import From a Link
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1 flex items-center gap-2 bg-gray-50 dark:bg-gray-900 rounded-2xl px-4 py-3">
                  <LinkIcon className="w-5 h-5 text-gray-400 shrink-0" />
                  <input
                    type="url"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="Google Docs link, Syosetu link (ncode.syosetu.com/nXXXX/), or a public .txt / HTML page"
                    className="w-full bg-transparent border-none focus:outline-none text-gray-900 dark:text-white text-sm"
                  />
                </div>
                <button
                  onClick={handleUrlImport}
                  disabled={loading !== null || !url.trim()}
                  className="bg-blue-600 text-white px-6 py-3 rounded-2xl font-black hover:bg-blue-700 transition disabled:opacity-40 flex items-center justify-center gap-2"
                >
                  {loading === 'url' ? (
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-current"></div>
                  ) : (
                    <LinkIcon className="w-5 h-5" />
                  )}
                  Import Link
                </button>
              </div>
              <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                Google Docs: Share → General access → &ldquo;Anyone with the link&rdquo; (Viewer). Syosetu: paste the novel index URL (ncode.syosetu.com/nXXXX/) to import up to 60 chapters. RoyalRoad/Wattpad block automated downloads — paste or upload their text instead.
              </p>
            </div>

            {/* Upload file */}
            <div className="bg-white dark:bg-gray-800 rounded-[2rem] border border-gray-100 dark:border-gray-700 p-8 shadow-xl">
              <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-4 dark:text-gray-400">
                Upload a File
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".docx,.pdf,.txt,.md,.html,.htm"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) handleFile(f)
                  }}
                  className="block w-full text-sm text-gray-600 dark:text-gray-300 file:mr-4 file:py-2.5 file:px-5 file:rounded-xl file:border-0 file:bg-gray-900 dark:file:bg-white file:text-white dark:file:text-gray-900 file:font-bold hover:file:opacity-90"
                />
                {loading === 'file' && (
                  <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current"></div>
                    Reading file…
                  </div>
                )}
              </div>
              <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                .docx, .pdf (text-based), .txt, .md, .html — up to 20 MB. Chapters split automatically on &ldquo;Chapter N&rdquo; / &ldquo;Part N&rdquo; headings.
              </p>
            </div>

            {/* Paste manuscript */}
            <div className="bg-white dark:bg-gray-800 rounded-[2rem] border border-gray-100 dark:border-gray-700 p-8 shadow-xl">
              <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-4 dark:text-gray-400">
                Paste Manuscript Below
              </label>
              <textarea
                className="w-full h-72 p-6 bg-gray-50 dark:bg-gray-900 rounded-2xl border-none focus:ring-2 focus:ring-blue-600 transition-all text-gray-900 dark:text-white font-serif text-lg leading-relaxed shadow-inner"
                placeholder="Chapter 1: The Beginning... [rest of text] ... Chapter 2: The Journey..."
                value={text}
                onChange={e => setText(e.target.value)}
              />
              <div className="mt-4">
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2 dark:text-gray-400">
                  Custom chapter split pattern (optional regex)
                </label>
                <input
                  type="text"
                  value={splitPattern}
                  onChange={(e) => setSplitPattern(e.target.value)}
                  placeholder="e.g.  ^(Chapter \d+.*)$   or   ^# (.+)$"
                  className="w-full bg-gray-50 dark:bg-gray-900 rounded-xl px-4 py-2.5 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
              <div className="mt-6 flex items-center justify-between">
                <div className="text-xs text-gray-500 font-bold dark:text-gray-400">
                  Pro-tip: Start each chapter with &quot;Chapter [Number]&quot; or &quot;Section [Number]&quot; for best results.
                </div>
                <button
                  onClick={handleImport}
                  disabled={loading !== null || !text.trim()}
                  className="bg-gray-900 dark:bg-white text-white dark:text-gray-900 px-10 py-4 rounded-2xl font-black text-lg hover:scale-105 transition active:scale-95 disabled:opacity-20 flex items-center gap-3 shadow-2xl"
                >
                  {loading === 'paste' ? (
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-current"></div>
                  ) : (
                    <CloudArrowUpIcon className="w-6 h-6" />
                  )}
                  Process Text
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
