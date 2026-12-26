export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { resolveDbUserId } from '@/lib/resolveDbUserId'
import { prisma } from '@/lib/database/PrismaService'
import { canGovernWorld, isWorldMember, limitsFromWorld } from '@/lib/living-world/limits'

interface RouteParams {
  params: Promise<{ worldId: string }>
}

// GET /api/living-world/[worldId]/join-requests — pending/all requests (founder or council)
export async function GET(req: NextRequest, props: RouteParams) {
  const { worldId } = await props.params
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const dbUserId = await resolveDbUserId(session)
  const isAdmin = (session.user as { role?: string }).role === 'admin'
  if (!isAdmin && !(await canGovernWorld(worldId, dbUserId))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const status = req.nextUrl.searchParams.get('status') ?? undefined
  const requests = await prisma.worldJoinRequest.findMany({
    where: { worldId, ...(status ? { status } : {}) },
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: {
      id: true,
      message: true,
      status: true,
      reviewNote: true,
      createdAt: true,
      reviewedAt: true,
      user: { select: { id: true, username: true, displayName: true, avatar: true } },
      work: { select: { id: true, title: true, status: true, coverImage: true } },
      reviewedBy: { select: { username: true, displayName: true } },
    },
  })
  return NextResponse.json({ requests })
}

// POST /api/living-world/[worldId]/join-requests — a writer applies to join with a work
export async function POST(req: NextRequest, props: RouteParams) {
  const { worldId } = await props.params
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let body: { workId?: string; message?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const world = await prisma.livingWorld.findUnique({
    where: { id: worldId },
    select: { id: true, status: true, openForRequests: true },
  })
  if (!world || world.status !== 'active') {
    return NextResponse.json({ error: 'World not found' }, { status: 404 })
  }
  if (!limitsFromWorld(world).openForRequests) {
    return NextResponse.json({ error: 'This world is not accepting new writers right now.' }, { status: 403 })
  }
  const dbUserId = await resolveDbUserId(session)
  if (await isWorldMember(worldId, dbUserId)) {
    return NextResponse.json({ error: 'You are already a member of this world.' }, { status: 409 })
  }

  const existing = await prisma.worldJoinRequest.findFirst({
    where: { worldId, userId: dbUserId, status: 'pending' },
    select: { id: true },
  })
  if (existing) {
    return NextResponse.json({ error: 'You already have a pending request for this world.', requestId: existing.id }, { status: 409 })
  }

  let workId: string | null = null
  if (body.workId) {
    const work = await prisma.work.findUnique({
      where: { id: body.workId },
      select: { id: true, author: { select: { userId: true } }, livingWorldId: true, status: true },
    })
    if (!work || work.author.userId !== dbUserId) {
      return NextResponse.json({ error: 'You can only apply with your own work' }, { status: 403 })
    }
    if (work.livingWorldId && work.livingWorldId !== worldId) {
      return NextResponse.json({ error: 'This work already belongs to another Living World' }, { status: 400 })
    }
    workId = work.id
  }

  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1500) : null

  const request = await prisma.worldJoinRequest.create({
    data: { worldId, userId: dbUserId, workId, message: message || null },
    select: { id: true, status: true, createdAt: true },
  })
  return NextResponse.json({ request }, { status: 201 })
}
