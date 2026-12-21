export const runtime = 'nodejs'

// ============================================================================
// DOCUMENT PARSING ENDPOINT
// Accepts .docx and .pdf uploads, extracts raw text, returns it to the client
// so the existing chapter-splitting logic can process it normally.
// ============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'

const MAX_BYTES = 20 * 1024 * 1024 // 20 MB hard cap

export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'File exceeds 20 MB limit' }, { status: 413 })
    }

    const name = file.name.toLowerCase()
    const buffer = Buffer.from(await file.arrayBuffer())

    if (name.endsWith('.docx')) {
      // mammoth extracts text from .docx (Word 2007+)
      const mammoth = (await import('mammoth')).default
      try {
        const result = await mammoth.extractRawText({ buffer })
        return NextResponse.json({ text: result.value, warnings: result.messages.map(m => m.message) })
      } catch (err) {
        console.error('[parse-document] docx parse failed:', err)
        return NextResponse.json(
          { error: 'Could not read this .docx file. It may be corrupted or not a real Word document.' },
          { status: 400 }
        )
      }
    }

    if (name.endsWith('.pdf')) {
      // pdf-parse v2: class API (the old `pdfParse(buffer)` call style silently
      // fails against v2 and pdfjs needs a browser-ish global in Node).
      const { PDFParse } = await import('pdf-parse')
      let parser: InstanceType<typeof PDFParse> | null = null
      try {
        parser = new PDFParse({ data: buffer })
        const result = await parser.getText()
        // Strip pdf-parse's per-page footer ("-- 1 of 3 --")
        const text = (result?.text || '').replace(/\n+-- \d+ of \d+ --\n*/g, '\n').trimEnd()
        if (!text.trim()) {
          return NextResponse.json(
            { error: 'No readable text found in this PDF. It may be a scanned image PDF.' },
            { status: 422 }
          )
        }
        const pageCount = Array.isArray((result as any)?.pages) ? (result as any).pages.length : (result as any)?.total ?? null
        return NextResponse.json({ text, pageCount })
      } catch (err) {
        console.error('[parse-document] pdf parse failed:', err)
        return NextResponse.json(
          { error: 'Could not read this PDF. It may be corrupted or password-protected.' },
          { status: 400 }
        )
      } finally {
        try { await (parser as any)?.destroy?.() } catch { /* ignore */ }
      }
    }

    return NextResponse.json(
      { error: 'Unsupported file type. Only .docx and .pdf are accepted.' },
      { status: 415 }
    )
  } catch (error) {
    console.error('[parse-document] Error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to parse document' },
      { status: 500 }
    )
  }
}
