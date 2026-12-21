export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'
import { resolveDbUserId } from '@/lib/resolveDbUserId'

function parsePermissions(raw: string | null | undefined) {
  if (!raw) return { canEdit: false, canPublish: false }
  try {
    return JSON.parse(raw)
  } catch {
    return { canEdit: false, canPublish: false }
  }
}

async function canEditSection(workId: string, dbUserId: string) {
  const work = await prisma.work.findUnique({
    where: { id: workId },
    include: {
      author: true,
      collaborators: {
        where: { userId: dbUserId, status: 'active' },
        select: { permissions: true },
        take: 1,
      },
    },
  })

  if (!work) return { allowed: false, isAuthor: false, canPublish: false }

  const isAuthor = work.author.userId === dbUserId
  if (isAuthor) return { allowed: true, isAuthor: true, canPublish: true }

  const collaborator = work.collaborators[0]
  const perms = parsePermissions(collaborator?.permissions)

  return { allowed: perms.canEdit, isAuthor: false, canPublish: perms.canPublish }
}

async function logActivity(
  workId: string,
  userId: string,
  action: string,
  details: Record<string, unknown>
) {
  prisma.collaborationActivity
    .create({
      data: {
        workId,
        userId,
        action,
        details: JSON.stringify(details),
      },
    })
    .catch(() => {})
}

// Section suggestions are rows in edit_suggestions with type = 'section'
// (merged from the old SectionEditSuggestion table, 2026-12). API vocabulary is kept:
//   api 'accepted' <-> stored 'approved'   (edit_suggestions' block-suggestion vocabulary)
const toApiStatus = (s: string) => (s === 'approved' ? 'accepted' : s)
const toDbStatus = (s: string) => (s === 'accepted' ? 'approved' : s)

/**
 * POST - Propose a new edit suggestion for a section
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sectionId: string }> }
) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const dbUserId = await resolveDbUserId(session)
  const { id: workId, sectionId } = await params

  const access = await canEditSection(workId, dbUserId)
  if (!access.allowed || access.canPublish) {
    // Only editors without publish rights can propose (or owners/publishers can too, but proposal is for lower-perm)
    return NextResponse.json(
      { error: 'You do not have permission to propose suggestions' },
      { status: 403 }
    )
  }

  const body = await request.json().catch(() => ({}))
  const { proposedContent, proposerComment } = body

  if (!proposedContent || typeof proposedContent !== 'string') {
    return NextResponse.json({ error: 'proposedContent is required' }, { status: 400 })
  }

  try {
    const section = await prisma.section.findUnique({
      where: { id: sectionId },
      select: { workId: true, content: true },
    })
    if (!section || section.workId !== workId) {
      return NextResponse.json({ error: 'Section not found in this work' }, { status: 404 })
    }

    const suggestion = await prisma.editSuggestion.create({
      data: {
        workId,
        sectionId,
        blockId: null,
        type: 'section',
        originalText: section.content ?? '',
        suggestedText: proposedContent,
        userId: dbUserId,
        reason: proposerComment || null,
        status: 'pending',
      },
      include: {
        author: { select: { id: true, username: true, displayName: true } },
      },
    })

    // Log activity
    logActivity(workId, dbUserId, 'suggestion_proposed', {
      sectionId,
      suggestionId: suggestion.id,
    })

    return NextResponse.json(
      {
        id: suggestion.id,
        sectionId: suggestion.sectionId,
        proposedBy: suggestion.author,
        proposedContent: suggestion.suggestedText,
        proposerComment: suggestion.reason,
        status: toApiStatus(suggestion.status),
        createdAt: suggestion.createdAt,
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('Failed to create suggestion:', error)
    return NextResponse.json({ error: 'Failed to create suggestion' }, { status: 500 })
  }
}

/**
 * GET - List suggestions for a section
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sectionId: string }> }
) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const dbUserId = await resolveDbUserId(session)
  const { id: workId, sectionId } = await params

  const access = await canEditSection(workId, dbUserId)
  if (!access.allowed) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const url = new URL(request.url)
  const status = url.searchParams.get('status') || 'pending'
  const takeParam = url.searchParams.get('take')
  const skipParam = url.searchParams.get('skip')
  const pageParam = url.searchParams.get('page')
  const pageSizeParam = url.searchParams.get('pageSize')

  const pageSize = Math.min(Math.max(parseInt(pageSizeParam || takeParam || '50', 10) || 50, 1), 100)
  const page = Math.max(parseInt(pageParam || '1', 10) || 1, 1)
  const skip = skipParam ? Math.max(parseInt(skipParam, 10) || 0, 0) : (page - 1) * pageSize
  const take = pageSize

  try {
    const where = {
      workId,
      sectionId,
      type: 'section',
      status: status === 'all' ? undefined : toDbStatus(status),
    }

    const [total, suggestions] = await Promise.all([
      prisma.editSuggestion.count({ where }),
      prisma.editSuggestion.findMany({
        where,
        include: {
          author: { select: { id: true, username: true, displayName: true } },
          reviewer: { select: { id: true, username: true, displayName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take,
        skip,
      }),
    ])

    const mappedSuggestions = suggestions.map((suggestion) => ({
      id: suggestion.id,
      sectionId: suggestion.sectionId,
      proposedBy: suggestion.author,
      reviewedBy: suggestion.reviewer,
      proposedContent: suggestion.suggestedText,
      proposerComment: suggestion.reason,
      authorComment: suggestion.authorComment,
      status: toApiStatus(suggestion.status),
      createdAt: suggestion.createdAt,
      reviewedAt: suggestion.reviewedAt,
    }))

    return NextResponse.json({
      suggestions: mappedSuggestions,
      total,
      page,
      pageSize,
    })
  } catch (error) {
    console.error('Failed to fetch suggestions:', error)
    return NextResponse.json({ error: 'Failed to fetch suggestions' }, { status: 500 })
  }
}
