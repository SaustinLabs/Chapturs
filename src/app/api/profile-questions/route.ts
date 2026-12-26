export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'
import { penNameOf } from '@/lib/penName'
import { getClientIp, hashIp, bumpWindow } from '@/lib/analytics/viewGuard'

/**
 * Profile FAQ — reader questions.
 *
 * GET  /api/profile-questions?authorId=<authors.id>
 *      Public: answered questions only (newest first), for the Author FAQ block.
 *
 * POST /api/profile-questions  { authorId, question }
 *      Signed-in readers submit a question to an author. Lands as 'pending';
 *      the author answers or dismisses it from the FAQ block configuration.
 */
export async function GET(request: NextRequest) {
  try {
    const authorId = request.nextUrl.searchParams.get('authorId') || ''
    if (!authorId) return NextResponse.json({ questions: [] })

    const questions = await prisma.profileQuestion.findMany({
      where: { authorId, status: 'answered' },
      orderBy: { answeredAt: 'desc' },
      take: 20,
      select: { id: true, question: true, answer: true, askerName: true, answeredAt: true },
    })

    return NextResponse.json({ questions })
  } catch (error) {
    console.error('[profile-questions] GET failed:', error)
    return NextResponse.json({ questions: [] }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Sign in to ask a question' }, { status: 401 })
    }

    const body = await request.json().catch(() => ({}))
    const authorId = typeof body?.authorId === 'string' ? body.authorId : ''
    const question = typeof body?.question === 'string' ? body.question.trim().slice(0, 600) : ''

    if (!authorId) return NextResponse.json({ error: 'Missing author' }, { status: 400 })
    if (question.length < 5) {
      return NextResponse.json({ error: 'Question is too short' }, { status: 400 })
    }

    // Coarse anti-spam: IP burst + one open question per reader per author
    const ipHash = hashIp(getClientIp(request))
    const burst = await bumpWindow(`pq:burst:${ipHash}`, 3600)
    if (burst > 20) {
      return NextResponse.json({ error: 'Too many questions, try again later' }, { status: 429 })
    }

    const author = await prisma.author.findUnique({
      where: { id: authorId },
      select: { id: true, userId: true, displayName: true, user: { select: { displayName: true, username: true } } },
    })
    if (!author) return NextResponse.json({ error: 'Author not found' }, { status: 404 })

    const existing = await prisma.profileQuestion.findFirst({
      where: { authorId, userId: session.user.id, status: 'pending' },
      select: { id: true },
    })
    if (existing) {
      return NextResponse.json({ error: 'You already have a question waiting for an answer' }, { status: 409 })
    }

    const asker = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { username: true, displayName: true, authorProfile: { select: { displayName: true } } },
    })
    const askerName = asker
      ? penNameOf(asker.authorProfile ? { displayName: asker.authorProfile.displayName, user: asker } : null, asker.displayName || asker.username)
      : null

    const created = await prisma.profileQuestion.create({
      data: { authorId, userId: session.user.id, askerName, question },
      select: { id: true, createdAt: true },
    })

    // Notify the author (non-blocking on failure)
    try {
      await prisma.notification.create({
        data: {
          userId: author.userId,
          type: 'new_question',
          title: 'New reader question',
          message: `${askerName || 'A reader'} asked you: ${question.slice(0, 120)}${question.length > 120 ? '…' : ''}`,
          url: '/creator/profile/edit',
        },
      })
    } catch { /* notification is non-critical */ }

    return NextResponse.json({ ok: true, id: created.id, createdAt: created.createdAt }, { status: 201 })
  } catch (error) {
    console.error('[profile-questions] POST failed:', error)
    return NextResponse.json({ error: 'Could not submit question' }, { status: 500 })
  }
}
