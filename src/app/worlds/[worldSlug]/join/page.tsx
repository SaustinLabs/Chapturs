import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'
import { resolveDbUserId } from '@/lib/resolveDbUserId'
import { getServerT } from '@/lib/i18n-server'
import { getWorldRole, limitsFromWorld } from '@/lib/living-world/limits'
import JoinWorldForm from '@/components/living-world/JoinWorldForm'

interface Props {
  params: Promise<{ worldSlug: string }>
}

export default async function JoinWorldPage({ params }: Props) {
  const t = await getServerT()
  const { worldSlug } = await params
  const session = await auth()
  if (!session?.user?.id) {
    redirect(`/auth/signin?callbackUrl=${encodeURIComponent(`/worlds/${worldSlug}/join`)}`)
  }

  const world = await prisma.livingWorld.findUnique({
    where: { slug: worldSlug },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      status: true,
      openForRequests: true,
      maxChapterChars: true,
      minChapterChars: true,
      maxChaptersPerWeek: true,
      maxWorksPerWriter: true,
    },
  })
  if (!world || world.status !== 'active') notFound()

  const userId = await resolveDbUserId(session)
  if (await getWorldRole(world.id, userId)) {
    redirect(`/creator/living-world/${world.id}`)
  }

  const pending = await prisma.worldJoinRequest.findFirst({
    where: { worldId: world.id, userId, status: 'pending' },
    select: { id: true, createdAt: true },
  })

  const limits = limitsFromWorld(world)

  const author = await prisma.author.findUnique({ where: { userId }, select: { id: true } })
  const works = author
    ? await prisma.work.findMany({
        where: { authorId: author.id, status: { in: ['published', 'ongoing', 'completed', 'hiatus'] } },
        orderBy: { updatedAt: 'desc' },
        take: 50,
        select: { id: true, title: true, status: true },
      })
    : []

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="mx-auto max-w-2xl px-6 pt-14 pb-20">
        <Link href={`/worlds/${world.slug}`} className="text-sm text-indigo-400 hover:text-indigo-300">
          ← {world.title}
        </Link>
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400 mt-8 mb-2">{t('wv.badge')}</p>
        <h1 className="text-3xl font-bold text-white mb-3">{t('wv.joinTitle', { n: world.title })}</h1>
        <p className="text-gray-400 leading-relaxed mb-6">{t('wv.joinIntro')}</p>

        <div className="rounded-xl border border-gray-800 bg-gray-900 p-5 mb-8">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-3">{t('wv.worldRules')}</h2>
          <ul className="space-y-1.5 text-sm text-gray-300">
            <li>· {t('wv.ruleChapterLength', { min: limits.minChapterChars, max: limits.maxChapterChars })}</li>
            <li>· {t('wv.ruleChaptersPerWeek', { n: limits.maxChaptersPerWeek })}</li>
            <li>· {t('wv.ruleWorksPerWriter', { n: limits.maxWorksPerWriter })}</li>
          </ul>
        </div>

        {pending ? (
          <div className="rounded-xl border border-amber-800 bg-amber-950/40 p-6">
            <h2 className="text-lg font-semibold text-amber-200 mb-1">{t('wv.joinPending')}</h2>
            <p className="text-sm text-amber-100/70">{t('wv.requestPendingNote')}</p>
          </div>
        ) : !limits.openForRequests ? (
          <div className="rounded-xl border border-gray-800 bg-gray-900 p-6">
            <h2 className="text-lg font-semibold text-white mb-1">{t('wv.joinClosedTitle')}</h2>
            <p className="text-sm text-gray-400">{t('wv.joinClosedBody')}</p>
          </div>
        ) : (
          <JoinWorldForm worldId={world.id} works={works} />
        )}
      </div>
    </div>
  )
}
