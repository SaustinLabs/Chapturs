export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { getTranslatorDetail } from '@/lib/translators'

export async function GET(request: NextRequest, props: { params: Promise<{ username: string }> }) {
  try {
    const { username } = await props.params
    const detail = await getTranslatorDetail(username)
    if (!detail) {
      return NextResponse.json({ error: 'Translator not found' }, { status: 404 })
    }
    return NextResponse.json({ success: true, ...detail })
  } catch (error) {
    console.error('Translator detail error:', error)
    return NextResponse.json({ error: 'Failed to load translator' }, { status: 500 })
  }
}
