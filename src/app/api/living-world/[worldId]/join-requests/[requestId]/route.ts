export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { resolveDbUserId } from '@/lib/resolveDbUserId'
import { prisma } from '@/lib/database/PrismaService'
import { addCouncilMember } from '@/lib/living-world/world-repository'
import {
  canGovernWorld,
  limitsFromWorld,
  validateWorldWorkAttachment,
} from '@/lib/living-world/limits'

interface RouteParams {
  params: Promise<{ worldId: string; requestId: string }>
}

// PATCH /api/living-world/[worldId]/join-requests/[requestId] — approve or reject
// Body: { action: 'approve' | 'reject', note?: string }
export async function PATCH(req: NextRequest, props: RouteParams) {
  const { worldId, requestId } = await props.params
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const dbUserId = await resolveDbUserId(session)
  const isAdmin = (session.user as { role?: string }).role === 'admin'
  if (!isAdmin && !(await canGovernWorld(worldId, dbUserId))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  let body: { action?: string; note?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }
  const action = body.action
  if (action !== 'approve' && action !== 'reject') {
    return NextResponse.json({ error: 'action must be approve or reject' }, { status: 400 })
  }

  const request = await prisma.worldJoinRequest.findFirst({
    where: { id: requestId, worldId },
    select: { id: true, userId: true, workId: true, status: true },
  })
  if (!request) return NextResponse.json({ error: 'Request not found' }, { status: 404 })
  if (request.status !== 'pending') {
    return NextResponse.json({ error: `Request already ${request.status}` }, { status: 409 })
  }

  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : null
  let attachWarning: string | null = null

  if (action === 'approve') {
    await addCouncilMember(worldId, request.userId, 'contributor')
    if (request.workId) {
      const world = await prisma.livingWorld.findUnique({
        where: { id: worldId },
        select: { openForRequests: true, maxChapterChars: true, minChapterChars: true, maxChaptersPerWeek: true, maxWorksPerWriter: true },
      })
      const limits = limitsFromWorld(world)
      const check = await validateWorldWorkAttachment(worldId, limits, request.userId, request.workId)
      if (check.ok) {
        await prisma.work.update({ where: { id: request.workId }, data: { livingWorldId: worldId } })
      } else {
        attachWarning = check.error
      }
    }
  }

  const updated = await prisma.worldJoinRequest.update({
    where: { id: requestId },
    data: {
      status: action === 'approve' ? 'approved' : 'rejected',
      reviewedById: session.user.id,
      reviewedAt: new Date(),
      reviewNote: note ?? attachWarning,
    },
    select: { id: true, status: true, reviewNote: true, reviewedAt: true },
  })

  return NextResponse.json({ request: updated, ...(attachWarning ? { warning: attachWarning } : {}) })
}
