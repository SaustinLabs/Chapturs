export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'
import { createErrorResponse, createSuccessResponse } from '@/lib/api/errorHandling'
import { resolveDbUserId } from '@/lib/resolveDbUserId'
import { validatePatchCollaborator } from '@/lib/collaborationPatchValidation'

const ALLOWED_ROLES = ['editor', 'contributor'] as const

function getDefaultPermissions(role: (typeof ALLOWED_ROLES)[number]) {
  if (role === 'editor') {
    return {
      canEdit: true,
      canPublish: false,
      canInvite: false,
      canDelete: false,
    }
  }

  return {
    canEdit: true,
    canPublish: false,
    canInvite: false,
    canDelete: false,
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const dbUserId = await resolveDbUserId(session)
    const { id: workId } = await params

    const work = await prisma.work.findUnique({ where: { id: workId } })

    if (!work) {
      return NextResponse.json({ error: 'Work not found' }, { status: 404 })
    }

    // Work.authorId references Author.id, not the User id from the session.
    const authorRow = await prisma.author.findUnique({ where: { userId: dbUserId }, select: { id: true } })
    const isAuthor = !!authorRow && work.authorId === authorRow.id

    if (!isAuthor) {
      const isCollaborator = await prisma.workCollaborator.findUnique({
        where: { workId_userId: { workId, userId: dbUserId } },
      })
      if (!isCollaborator || isCollaborator.status === 'removed') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
    }

    const collaborators = await prisma.workCollaborator.findMany({
      where: {
        workId,
        status: { in: ['active', 'pending'] },
      },
      include: {
        user: { select: { id: true, username: true, displayName: true, avatar: true } },
      },
      orderBy: { invitedAt: 'desc' },
    })

    return createSuccessResponse({ collaborators, isAuthor })
  } catch (error) {
    console.error('[Get Collaborators Error]:', error)
    return createErrorResponse(error, 'get-collaborators')
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const dbUserId = await resolveDbUserId(session)
    const { id: workId } = await params
    const { identity, role, revenueShare } = await req.json()

    if (!identity || !role) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    if (!ALLOWED_ROLES.includes(role)) {
      return NextResponse.json({ error: 'Invalid role. Allowed roles: editor, contributor' }, { status: 400 })
    }

    const work = await prisma.work.findUnique({ where: { id: workId } })
    const authorRow = await prisma.author.findUnique({ where: { userId: dbUserId }, select: { id: true } })
    if (!work || !authorRow || work.authorId !== authorRow.id) {
      return NextResponse.json({ error: 'Only the author can invite collaborators' }, { status: 403 })
    }

    const normalizedIdentity = String(identity).trim()

    const targetUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email: normalizedIdentity },
          { username: { equals: normalizedIdentity, mode: 'insensitive' } },
        ],
      },
    })

    if (!targetUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    if (targetUser.id === dbUserId) {
      return NextResponse.json({ error: 'You cannot invite yourself' }, { status: 400 })
    }

    const existing = await prisma.workCollaborator.findUnique({
      where: {
        workId_userId: { workId, userId: targetUser.id },
      },
    })

    const defaultPermissions = JSON.stringify(getDefaultPermissions(role))

    // A previously removed collaborator can be re-invited (reset the row).
    if (existing && existing.status === 'removed') {
      const restored = await prisma.workCollaborator.update({
        where: { workId_userId: { workId, userId: targetUser.id } },
        data: {
          role,
          permissions: defaultPermissions,
          revenueShare: Number.isFinite(Number(revenueShare)) ? Math.max(0, Math.min(100, Number(revenueShare))) : 0,
          invitedBy: dbUserId,
          status: 'active',
          acceptedAt: new Date(),
        },
        include: { user: { select: { id: true, username: true, displayName: true } } },
      })
      await prisma.collaborationActivity.create({
        data: {
          workId,
          userId: dbUserId,
          action: 'invited_collaborator',
          details: JSON.stringify({ invitedUserId: targetUser.id, role, reinvited: true }),
        },
      })
      return createSuccessResponse({ collaborator: restored }, 'Collaborator added successfully')
    }

    if (existing) {
      return NextResponse.json({ error: 'User is already a collaborator or invited' }, { status: 400 })
    }

    const collaborator = await prisma.workCollaborator.create({
      data: {
        workId,
        userId: targetUser.id,
        role,
        permissions: defaultPermissions,
        revenueShare: revenueShare || 0,
        invitedBy: dbUserId,
        status: 'active',
        acceptedAt: new Date(),
      },
      include: {
        user: { select: { id: true, username: true, displayName: true } },
      },
    })

    await prisma.collaborationActivity.create({
      data: {
        workId,
        userId: dbUserId,
        action: 'invited_collaborator',
        details: JSON.stringify({ invitedUserId: targetUser.id, role }),
      },
    })

    return createSuccessResponse({ collaborator }, 'Collaborator added successfully')
  } catch (error) {
    console.error('[Invite Collaborator Error]:', error)
    return createErrorResponse(error, 'invite-collaborator')
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const dbUserId = await resolveDbUserId(session)
    const { id: workId } = await params
    const body = await req.json()
    const { userId, role, revenueShare } = body

    const work = await prisma.work.findUnique({ where: { id: workId } })
    // Work.authorId is an Author.id — resolve it before the ownership comparison.
    const authorRow = await prisma.author.findUnique({ where: { userId: dbUserId }, select: { id: true } })
    const validation = validatePatchCollaborator({ dbUserId: authorRow?.id ?? '', work, body })
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: validation.status })
    }

    const existing = await prisma.workCollaborator.findUnique({
      where: { workId_userId: { workId, userId } },
    })
    if (!existing || existing.status === 'removed') {
      return NextResponse.json({ error: 'Collaborator not found' }, { status: 404 })
    }

    const updateData: Record<string, unknown> = {}
    if (role !== undefined) updateData.role = role
    if (revenueShare !== undefined) updateData.revenueShare = revenueShare

    const updated = await prisma.workCollaborator.update({
      where: { workId_userId: { workId, userId } },
      data: updateData,
      include: {
        user: { select: { id: true, username: true, displayName: true, avatar: true } },
      },
    })

    await prisma.collaborationActivity.create({
      data: {
        workId,
        userId: dbUserId,
        action: 'updated_collaborator',
        details: JSON.stringify({ updatedUserId: userId, ...updateData }),
      },
    })

    return createSuccessResponse({ collaborator: updated }, 'Collaborator updated successfully')
  } catch (error) {
    console.error('[Update Collaborator Error]:', error)
    return createErrorResponse(error, 'update-collaborator')
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const dbUserId = await resolveDbUserId(session)
    const { id: workId } = await params
    const { userId } = await req.json()

    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 })
    }

    const work = await prisma.work.findUnique({ where: { id: workId } })
    const authorRow = await prisma.author.findUnique({ where: { userId: dbUserId }, select: { id: true } })
    if (!work || !authorRow || work.authorId !== authorRow.id) {
      return NextResponse.json({ error: 'Only the author can remove collaborators' }, { status: 403 })
    }

    const existing = await prisma.workCollaborator.findUnique({
      where: { workId_userId: { workId, userId } },
    })

    if (!existing || existing.status === 'removed') {
      return NextResponse.json({ error: 'Collaborator not found' }, { status: 404 })
    }

    await prisma.workCollaborator.update({
      where: { workId_userId: { workId, userId } },
      data: {
        status: 'removed',
      },
    })

    await prisma.collaborationActivity.create({
      data: {
        workId,
        userId: dbUserId,
        action: 'removed_collaborator',
        details: JSON.stringify({ removedUserId: userId }),
      },
    })

    return createSuccessResponse({ removed: true }, 'Collaborator removed')
  } catch (error) {
    console.error('[Remove Collaborator Error]:', error)
    return createErrorResponse(error, 'remove-collaborator')
  }
}
