import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import AppLayout from '@/components/AppLayout'
import StoryPageClient from '@/components/story/StoryPageClient'
import MaturityGate from '@/components/MaturityGate'
import PrismaService from '@/lib/database/PrismaService'
import { prisma } from '@/lib/database/PrismaService'
import { resolveCoverSrc } from '@/lib/images'
import { getRelatedWorks } from '@/lib/recommendations/similarity'
import { alternateLanguages, translate } from '@/lib/i18n'
import { getServerLocale } from '@/lib/i18n-server'
import { OG_LOCALES } from '@/lib/metadata-i18n'

interface Props {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const locale = await getServerLocale()
  const work = await PrismaService.getWork(id)
  if (!work) return { title: translate(locale, 'meta.story.notFound') }

  const authorName = (work as any).author?.displayName || (work as any).author?.username || translate(locale, 'meta.story.authorUnknown')
  const title = translate(locale, 'meta.story.titleWithAuthor', { title: work.title, author: authorName })
  const description = ((work as any).description ?? '').slice(0, 160) ||
    translate(locale, 'meta.story.fallbackDescription', { title: work.title })
  const coverUrl = (work as any).coverImage
    ? resolveCoverSrc(id, (work as any).coverImage)
    : undefined
  const genres: string[] = (work as any).genres ?? []

  return {
    title,
    description,
    keywords: [...genres, work.title, authorName, 'webnovel', 'read online'],
    openGraph: {
      title,
      description,
      type: 'book',
      url: `https://chapturs.com/story/${id}`,
      siteName: 'Chapturs',
      locale: OG_LOCALES[locale],
      ...(coverUrl && { images: [{ url: coverUrl, alt: translate(locale, 'meta.story.coverAlt', { title: work.title }) }] }),
    },
    twitter: {
      card: coverUrl ? 'summary_large_image' : 'summary',
      title,
      description,
      ...(coverUrl && { images: [coverUrl] }),
    },
    alternates: {
      canonical: `https://chapturs.com/story/${id}`,
      languages: alternateLanguages(`/story/${id}`),
    },
  }
}

export default async function StoryPage({ params }: Props) {
  const { id } = await params
  const work = await PrismaService.getWork(id)
  if (!work) notFound()

  const authorName = (work as any).author?.displayName || (work as any).author?.username || 'Unknown'
  const coverUrl = (work as any).coverImage
    ? resolveCoverSrc(id, (work as any).coverImage)
    : undefined
  const sections: any[] = (work as any).sections ?? []
  const genres: string[] = (work as any).genres ?? []

  // Fetch AI review text (cumulativeReview takes priority; fall back to earlyReview for new stories)
  const qa = await prisma.qualityAssessment.findFirst({
    where: { workId: id },
    orderBy: { createdAt: 'asc' },
    select: { earlyReview: true, cumulativeReview: true },
  })
  const aiReview =
    qa?.cumulativeReview ||
    (sections.length < 5 ? qa?.earlyReview : null) ||
    null

  // Fetch featured comments for the story page carousel
  const featuredComments = await prisma.comment.findMany({
    where: { workId: id, isFeatured: true, isHidden: false, parentId: null },
    orderBy: { featuredAt: 'desc' },
    take: 10,
    select: {
      id: true,
      content: true,
      featuredAt: true,
      user: { select: { id: true, username: true, displayName: true, avatar: true } },
      section: { select: { id: true, title: true, chapterNumber: true } },
    },
  })

  // Fetch "Readers Also Enjoyed" — uses cascade: author picks → collaborative → semantic → trending → popular
  const relatedWorks = await getRelatedWorks(id, genres, 4).catch(() => [])

  // Fetch series memberships for badge display
  const seriesMembershipsRaw = await prisma.seriesWork.findMany({
    where: { workId: id },
    include: { series: { select: { id: true, title: true } } },
    orderBy: { orderIndex: 'asc' },
  })
  const seriesMemberships = seriesMembershipsRaw.map((sm) => ({
    seriesId: sm.series.id,
    seriesTitle: sm.series.title,
    orderIndex: sm.orderIndex,
  }))

  // Check if the work's author is a Founding Creator
  const authorUserId = (work as any).author?.userId
  let isFoundingCreator = false
  if (authorUserId) {
    const foundingAchievement = await prisma.userAchievement.findFirst({
      where: {
        userId: authorUserId,
        achievement: { key: 'founding_creator' },
      },
      select: { id: true },
    }).catch(() => null)
    isFoundingCreator = !!foundingAchievement
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: work.title,
    description: (work as any).description ?? '',
    author: {
      '@type': 'Person',
      name: authorName,
    },
    genre: genres.join(', '),
    numberOfPages: sections.length,
    url: `https://chapturs.com/story/${id}`,
    ...(coverUrl && { image: coverUrl }),
    ...(sections.length > 0 && {
      hasPart: sections.map((s: any, i: number) => ({
        '@type': 'Chapter',
        position: i + 1,
        name: s.title,
        url: `https://chapturs.com/story/${id}/chapter/${s.id}`,
      })),
    }),
  }

  const maturityRating: string = (work as any).maturityRating ?? 'PG'

  return (
    <AppLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <MaturityGate maturityRating={maturityRating}>
        <StoryPageClient initialWork={work as any} aiReview={aiReview} featuredComments={featuredComments as any} relatedWorks={relatedWorks} seriesMemberships={seriesMemberships} isFoundingCreator={isFoundingCreator} />
      </MaturityGate>
    </AppLayout>
  )
}
