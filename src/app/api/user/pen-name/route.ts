import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'

export const runtime = 'nodejs'

/**
 * GET /api/user/pen-name — current pen name + account name
 * PATCH /api/user/pen-name — set the author pen name (authors.displayName)
 *
 * The pen name is the public author identity shown on stories, chapters, feeds
 * and the public profile. users.displayName (usually the Google sign-in name)
 * stays the account name and is not changed.
 */
export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [user, author] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.user.id }, select: { displayName: true, username: true } }),
    prisma.author.findUnique({ where: { userId: session.user.id }, select: { displayName: true } }),
  ])
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  return NextResponse.json({
    penName: author?.displayName ?? '',
    accountName: user.displayName ?? '',
    username: user.username,
    hasAuthorProfile: !!author,
  })
}

export async function PATCH(request: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let body: { penName?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const penName = typeof body.penName === 'string' ? body.penName.trim().replace(/\s+/g, ' ') : ''
  if (!penName) return NextResponse.json({ error: 'Pen name cannot be empty' }, { status: 400 })
  if (penName.length > 60) return NextResponse.json({ error: 'Pen name must be 60 characters or fewer' }, { status: 400 })

  const author = await prisma.author.findUnique({ where: { userId: session.user.id }, select: { id: true } })
  if (!author) {
    return NextResponse.json(
      { error: 'No author profile yet — start publishing a story to claim a pen name.' },
      { status: 404 },
    )
  }

  await prisma.author.update({ where: { id: author.id }, data: { displayName: penName } })

  return NextResponse.json({ penName })
}
