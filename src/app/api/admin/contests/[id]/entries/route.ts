export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/database/PrismaService'
import { auth } from '@/auth'
import { denyUnlessVerifiedAdmin } from '@/lib/admin/guard'

/**
 * GET /api/admin/contests/[id]/entries
 * Contest + all entries (with work + submitter) for judging/awarding (Admin only).
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    const __adminDenied = await denyUnlessVerifiedAdmin()
    if (__adminDenied) return __adminDenied
    if (!session?.user || (session.user as any).role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const contest = await prisma.contest.findUnique({
      where: { id },
      include: {
        entries: {
          orderBy: [{ placement: 'asc' }, { submittedAt: 'asc' }],
          select: {
            id: true,
            workId: true,
            userId: true,
            submittedAt: true,
            score: true,
            placement: true,
            prizeAmount: true,
            paidOut: true,
            work: { select: { id: true, title: true, status: true, coverImage: true } },
            user: { select: { id: true, username: true, displayName: true, email: true } },
          },
        },
      },
    })

    if (!contest) {
      return NextResponse.json({ error: 'Contest not found' }, { status: 404 })
    }

    return NextResponse.json({ success: true, contest })
  } catch (error: any) {
    console.error('[GET /api/admin/contests/[id]/entries] Error:', error?.message || error)
    return NextResponse.json({ error: 'Failed to fetch contest entries' }, { status: 500 })
  }
}
