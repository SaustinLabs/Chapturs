export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { getTranslatorLeaderboard } from '@/lib/translators'

export async function GET(request: NextRequest) {
  try {
    const limit = Math.min(parseInt(new URL(request.url).searchParams.get('limit') || '50', 10) || 50, 100)
    const translators = await getTranslatorLeaderboard(limit)
    return NextResponse.json({ success: true, translators })
  } catch (error) {
    console.error('Translator leaderboard error:', error)
    return NextResponse.json({ error: 'Failed to load translators' }, { status: 500 })
  }
}
