import Link from 'next/link'
import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'
import { resolveDbUserId } from '@/lib/resolveDbUserId'
import { getServerT } from '@/lib/i18n-server'

const WORLD_CARD_SELECT = {
  id: true,
  slug: true,
  title: true,
  description: true,
  status: true,
  _count: { select: { works: true, canonEntries: true, characters: true, councilMembers: true } },
} as const

const STATUS_STYLES: Record<string, string> = {
  pending: 'border-amber-700 bg-amber-950/50 text-amber-200',
  approved: 'border-green-700 bg-green-950/50 text-green-200',
  rejected: 'border-red-800 bg-red-950/40 text-red-200',
}

export default async function MyLivingWorldsPage() {
  const t = await getServerT()
  const session = await auth()
  if (!session?.user?.id) redirect('/auth/signin?callbackUrl=/creator/living-world')
  const userId = await resolveDbUserId(session)

  const [founded, memberships, requests] = await Promise.all([
    prisma.livingWorld.findMany({ where: { founderId: userId }, orderBy: { createdAt: 'desc' }, select: WORLD_CARD_SELECT }),
    prisma.worldCouncilMember.findMany({
      where: { userId },
      orderBy: { joinedAt: 'desc' },
      select: { role: true, world: { select: WORLD_CARD_SELECT } },
    }),
    prisma.worldJoinRequest.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        status: true,
        createdAt: true,
        reviewNote: true,
        world: { select: { id: true, slug: true, title: true } },
        work: { select: { id: true, title: true } },
      },
    }),
  ])

  const seen = new Set<string>()
  const worlds: Array<{ world: (typeof founded)[number]; role: string }> = []
  for (const w of founded) {
    seen.add(w.id)
    worlds.push({ world: w, role: 'founder' })
  }
  for (const m of memberships) {
    if (seen.has(m.world.id)) continue
    seen.add(m.world.id)
    worlds.push({ world: m.world, role: m.role })
  }

  const statusLabel: Record<string, string> = {
    pending: t('wv.statusPending'),
    approved: t('wv.statusApproved'),
    rejected: t('wv.statusRejected'),
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="mx-auto max-w-4xl px-6 pt-14 pb-20">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400 mb-2">{t('wv.badge')}</p>
        <h1 className="text-3xl font-bold text-white mb-2">{t('wv.myWorldsTitle')}</h1>
        <p className="text-gray-400 mb-8">{t('wv.myWorldsIntro')}</p>

        {worlds.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-800 bg-gray-900/50 p-8 mb-10">
            <p className="text-gray-300 font-medium mb-1">{t('wv.myWorldsNone')}</p>
            <p className="text-sm text-gray-400 mb-4">{t('wv.applyGuidance')}</p>
            <Link
              href="/worlds"
              className="inline-block px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm transition-colors"
            >
              {t('wv.browseWorlds')}
            </Link>
          </div>
        ) : (
          <div className="space-y-4 mb-12">
            {worlds.map(({ world, role }) => (
              <div key={world.id} className="rounded-xl border border-gray-800 bg-gray-900 p-5 flex flex-wrap items-center gap-4 justify-between">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-white">{world.title}</h2>
                  <div className="mt-1 flex flex-wrap gap-3 text-xs text-gray-500">
                    <span className="uppercase tracking-wider text-indigo-400">{role}</span>
                    <span>{t('wv.stories', { n: world._count.works })}</span>
                    <span>·</span>
                    <span>{t('world.canonEntriesCount', { n: world._count.canonEntries })}</span>
                    <span>·</span>
                    <span>{t('world.characterCount', { n: world._count.characters })}</span>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Link
                    href={`/worlds/${world.slug}`}
                    className="px-4 py-2 rounded-lg border border-gray-700 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm transition-colors"
                  >
                    {t('wv.readWorld')}
                  </Link>
                  <Link
                    href={`/creator/living-world/${world.id}`}
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors"
                  >
                    {t('wv.openConsole')}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {requests.length > 0 && (
          <section>
            <h2 className="text-lg font-bold text-white mb-4">{t('wv.myApplications')}</h2>
            <div className="space-y-3">
              {requests.map((r) => (
                <div key={r.id} className="rounded-xl border border-gray-800 bg-gray-900 p-4">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <Link href={`/worlds/${r.world.slug}`} className="font-medium text-gray-100 hover:text-indigo-300">
                      {r.world.title}
                    </Link>
                    <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[r.status] ?? 'border-gray-700 bg-gray-800 text-gray-300'}`}>
                      {statusLabel[r.status] ?? r.status}
                    </span>
                    {r.work && <span className="text-xs text-gray-500">{r.work.title}</span>}
                  </div>
                  {r.reviewNote && <p className="text-xs text-gray-400 mt-1">{r.reviewNote}</p>}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
