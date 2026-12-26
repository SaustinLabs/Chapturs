import { redirect } from 'next/navigation'
import { penNameOf } from '@/lib/penName'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'
import { getServerT } from '@/lib/i18n-server'
import WritersRoomConsole from '@/components/living-world/WritersRoomConsole'
import AttachedWorksPanel from '@/components/living-world/AttachedWorksPanel'
import { resolveDbUserId } from '@/lib/resolveDbUserId'

interface Props {
  params: Promise<{ worldId: string }>
}

export default async function WritersRoomPage({ params }: Props) {
  const { worldId } = await params
  const session = await auth()

  if (!session?.user?.id) {
    redirect('/auth/signin?callbackUrl=/creator/living-world/' + worldId)
  }

  const world = await prisma.livingWorld.findUnique({
    where: { id: worldId },
    include: {
      _count: { select: { works: true, canonEntries: true, characters: true, councilMembers: true } },
    },
  })

  if (!world) {
    redirect('/creator')
  }

  // Check council membership (founder counts as a member; resolve the canonical DB id)
  const dbUserId = await resolveDbUserId(session)
  const membership = await prisma.worldCouncilMember.findUnique({
    where: { worldId_userId: { worldId, userId: dbUserId } },
    select: { role: true },
  })
  const isFounder = world.founderId === dbUserId

  const isAdmin = (session.user as { role?: string }).role === 'admin'
  if (!membership && !isFounder && !isAdmin) {
    redirect(`/worlds/${world.slug}`)
  }

  // Works attached to the world + the viewer's own works that could be attached
  const [attachedWorks, myAuthor] = await Promise.all([
    prisma.work.findMany({
      where: { livingWorldId: worldId, status: { not: 'draft' } },
      orderBy: { createdAt: 'asc' },
      take: 100,
      select: {
        id: true,
        title: true,
        author: { select: { user: { select: { username: true, displayName: true } } } },
      },
    }),
    prisma.author.findUnique({ where: { userId: dbUserId }, select: { id: true } }),
  ])
  const myWorks = myAuthor
    ? await prisma.work.findMany({
        where: { authorId: myAuthor.id, livingWorldId: null, status: { not: 'draft' } },
        orderBy: { updatedAt: 'desc' },
        take: 50,
        select: { id: true, title: true },
      })
    : []

  // Load initial canon entries
  const canonEntries = await prisma.canonEntry.findMany({
    where: { worldId, status: { in: ['canon', 'proposed'] } },
    select: { id: true, entryType: true, title: true, content: true, status: true, sourceWorkId: true },
    orderBy: { createdAt: 'asc' },
    take: 200,
  })

  return (
    <>
      <WritersRoomConsole
        world={{
          id: world.id,
          slug: world.slug,
          title: world.title,
          description: world.description,
          theBeginning: world.theBeginning,
          theEnd: world.theEnd,
          coverImage: world.coverImage,
          status: world.status,
          founderId: world.founderId,
        }}
        canonEntries={canonEntries}
        councilRole={membership?.role ?? (isFounder ? 'founder' : isAdmin ? 'council' : null)}
      />
      <AttachedWorksPanel
        worldId={world.id}
        works={attachedWorks.map((w) => ({
          id: w.id,
          title: w.title,
          authorName: penNameOf(w.author, w.author.user.username),
        }))}
        myWorks={myWorks}
        maxWorksPerWriter={world.maxWorksPerWriter}
        canAttach={true}
      />
    </>
  )
}

export async function generateMetadata({ params }: Props) {
  const t = await getServerT()
  const { worldId } = await params
  const world = await prisma.livingWorld.findUnique({
    where: { id: worldId },
    select: { title: true },
  })
  return {
    title: world ? t('world.writersRoomTitle', { n: world.title }) : t('world.writersRoom'),
  }
}
