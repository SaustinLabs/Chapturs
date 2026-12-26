export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { resolveDbUserId } from '@/lib/resolveDbUserId'
import { prisma } from '@/lib/database/PrismaService'
import {
  canGovernWorld,
  isWorldMember,
  limitsFromWorld,
  validateWorldWorkAttachment,
} from '@/lib/living-world/limits'

interface RouteParams {
  params: Promise<{ worldId: string }>
}

// GET /api/living-world/[worldId]/works — works attached to the world (public)
export async function GET(_req: NextRequest, props: RouteParams) {
  const { worldId } = await props.params
  const works = await prisma.work.findMany({
    where: { livingWorldId: worldId, status: { not: 'draft' } },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      title: true,
      description: true,
      coverImage: true,
      status: true,
      author: { select: { userId: true, user: { select: { username: true, displayName: true } } } },
    },
  })
  return NextResponse.json({ works })
}

// POST /api/living-world/[worldId]/works — attach one of your works (members only)
// Body: { workId: string }
export async function POST(req: NextRequest, props: RouteParams) {
  const { worldId } = await props.params
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let body: { workId?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }
  if (!body.workId) return NextResponse.json({ error: 'workId is required' }, { status: 400 })

  const dbUserId = await resolveDbUserId(session)
  const isAdmin = (session.user as { role?: string }).role === 'admin'
  if (!isAdmin && !(await isWorldMember(worldId, dbUserId))) {
    return NextResponse.json({ error: 'Only members of this Living World can attach works. Request to join first.' }, { status: 403 })
  }

  const world = await prisma.livingWorld.findUnique({
    where: { id: worldId },
    select: { openForRequests: true, maxChapterChars: true, minChapterChars: true, maxChaptersPerWeek: true, maxWorksPerWriter: true },
  })
  if (!world) return NextResponse.json({ error: 'World not found' }, { status: 404 })

  const check = await validateWorldWorkAttachment(worldId, limitsFromWorld(world), dbUserId, body.workId)
  if (!check.ok) {
    return NextResponse.json({ error: check.error, code: check.code }, { status: 400 })
  }

  await prisma.work.update({ where: { id: body.workId }, data: { livingWorldId: worldId } })
  return NextResponse.json({ ok: true, workId: body.workId })
}

// DELETE /api/living-world/[worldId]/works?workId=... — detach your work (or council)
export async function DELETE(req: NextRequest, props: RouteParams) {
  const { worldId } = await props.params
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const workId = req.nextUrl.searchParams.get('workId')
  if (!workId) return NextResponse.json({ error: 'workId is required' }, { status: 400 })

  const work = await prisma.work.findUnique({
    where: { id: workId },
    select: { id: true, livingWorldId: true, author: { select: { userId: true } } },
  })
  if (!work || work.livingWorldId !== worldId) {
    return NextResponse.json({ error: 'Work is not attached to this world' }, { status: 404 })
  }

  const dbUserId = await resolveDbUserId(session)
  const isAdmin = (session.user as { role?: string }).role === 'admin'
  if (!isAdmin && work.author.userId !== dbUserId && !(await canGovernWorld(worldId, dbUserId))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  await prisma.work.update({ where: { id: workId }, data: { livingWorldId: null } })
  return NextResponse.json({ ok: true })
}
