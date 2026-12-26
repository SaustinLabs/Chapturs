export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'

/**
 * PATCH /api/profile-questions/[id]
 * Owner actions on a reader question:
 *   { action: 'answer', answer: string }  → publish the answer (status 'answered')
 *   { action: 'unpublish' }               → back to pending (keeps draft answer)
 *   { action: 'dismiss' }                 → status 'dismissed' (hidden from both)
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const action = body?.action

  const author = await prisma.author.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  })
  if (!author) return NextResponse.json({ error: 'Author profile not found' }, { status: 404 })

  const question = await prisma.profileQuestion.findUnique({ where: { id }, select: { id: true, authorId: true } })
  if (!question || question.authorId !== author.id) {
    return NextResponse.json({ error: 'Question not found' }, { status: 404 })
  }

  try {
    if (action === 'answer') {
      const answer = typeof body?.answer === 'string' ? body.answer.trim().slice(0, 2000) : ''
      if (!answer) return NextResponse.json({ error: 'Write an answer first' }, { status: 400 })
      const updated = await prisma.profileQuestion.update({
        where: { id },
        data: { answer, status: 'answered', answeredAt: new Date() },
        select: { id: true, status: true, answer: true, answeredAt: true },
      })
      return NextResponse.json({ question: updated })
    }

    if (action === 'unpublish') {
      const updated = await prisma.profileQuestion.update({
        where: { id },
        data: { status: 'pending', answeredAt: null },
        select: { id: true, status: true, answer: true },
      })
      return NextResponse.json({ question: updated })
    }

    if (action === 'dismiss') {
      const updated = await prisma.profileQuestion.update({
        where: { id },
        data: { status: 'dismissed' },
        select: { id: true, status: true },
      })
      return NextResponse.json({ question: updated })
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  } catch (error) {
    console.error('[profile-questions/[id]] PATCH failed:', error)
    return NextResponse.json({ error: 'Could not update question' }, { status: 500 })
  }
}
