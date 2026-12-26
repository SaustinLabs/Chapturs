export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'

/**
 * GET /api/profile-questions/manage
 * Author inbox for the FAQ block: own pending + answered reader questions.
 */
export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const author = await prisma.author.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  })
  if (!author) return NextResponse.json({ pending: [], answered: [] })

  const questions = await prisma.profileQuestion.findMany({
    where: { authorId: author.id, status: { in: ['pending', 'answered'] } },
    orderBy: { createdAt: 'desc' },
    take: 200,
    select: {
      id: true,
      question: true,
      answer: true,
      askerName: true,
      status: true,
      answeredAt: true,
      createdAt: true,
    },
  })

  return NextResponse.json({
    pending: questions.filter((q) => q.status === 'pending'),
    answered: questions.filter((q) => q.status === 'answered'),
  })
}
