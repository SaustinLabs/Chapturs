import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'
import AdminLivingWorldClient from './AdminLivingWorldClient'

export const runtime = 'nodejs'

export default async function AdminLivingWorldPage() {
  const session = await auth()
  if (!session || (session.user as { role?: string }).role !== 'admin') {
    redirect('/auth/signin')
  }

  const worlds = await prisma.livingWorld.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      slug: true,
      title: true,
      status: true,
      createdAt: true,
      founder: { select: { username: true, displayName: true } },
      _count: {
        select: {
          works: true,
          canonEntries: true,
          contradictions: true,
          councilMembers: true,
        },
      },
    },
  })

  const openContradictions = await prisma.loreContradictionFlag.findMany({
    where: { status: 'open' },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: {
      id: true,
      description: true,
      status: true,
      createdAt: true,
      world: { select: { id: true, title: true, slug: true } },
      sourceWork: { select: { id: true, title: true } },
      sourceSection: { select: { id: true, title: true } },
    },
  })

  const joinRequests = await prisma.worldJoinRequest.findMany({
    where: { status: 'pending' },
    orderBy: { createdAt: 'asc' },
    take: 100,
    select: {
      id: true,
      message: true,
      createdAt: true,
      world: { select: { id: true, slug: true, title: true } },
      user: { select: { username: true, displayName: true, avatar: true } },
      work: { select: { id: true, title: true, status: true } },
    },
  })

  return (
    <AdminLivingWorldClient
      worlds={worlds.map((w: typeof worlds[number]) => ({
        ...w,
        createdAt: w.createdAt.toISOString(),
      }))}
      openContradictions={openContradictions.map((c: any) => {
        const sev = /^\[(\w+)\]/.exec(c.description ?? '')?.[1]?.toLowerCase() ?? 'medium'
        return {
          ...c,
          severity: sev,
          flaggedWork: c.sourceWork ?? null,
          flaggedSection: c.sourceSection ?? null,
          createdAt: c.createdAt.toISOString(),
        }
      })}
      joinRequests={joinRequests.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))}
    />
  )
}
