import type { Metadata } from 'next'
import { prisma } from '@/lib/database/PrismaService'
import { resolveCoverSrc } from '@/lib/images'
import { alternateLanguages, translate } from '@/lib/i18n'
import { getServerLocale } from '@/lib/i18n-server'
import { OG_LOCALES } from '@/lib/metadata-i18n'

const BASE_URL = process.env.NEXTAUTH_URL || 'https://chapturs.com'

interface ChapterLayoutProps {
  children: React.ReactNode
  params: Promise<{ id: string; chapterId: string }>
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ id: string; chapterId: string }>
}): Promise<Metadata> {
  const { id, chapterId } = await params
  const locale = await getServerLocale()

  try {
    const [section, work] = await Promise.all([
      prisma.section.findUnique({
        where: { id: chapterId },
        select: { title: true, chapterNumber: true, workId: true }
      }),
      prisma.work.findUnique({
        where: { id },
        include: { author: { include: { user: true } } }
      })
    ])

    if (!section || !work) {
      return { title: translate(locale, 'meta.chapter.notFound') }
    }

    const authorUser = (work as any).author?.user
    const authorName = authorUser?.displayName || authorUser?.username || translate(locale, 'meta.chapter.authorUnknown')
    const chapterLabel = section.chapterNumber
      ? translate(locale, 'meta.chapter.label', { n: section.chapterNumber })
      : section.title
    const title = translate(locale, 'meta.chapter.title', { chapter: chapterLabel, title: work.title, author: authorName })
    const description = translate(locale, 'meta.chapter.description', { chapter: chapterLabel, title: work.title, author: authorName })

    const coverImage = work.coverImage ? resolveCoverSrc(id, work.coverImage) : null
    const imageUrl = coverImage?.startsWith('http') ? coverImage : coverImage ? `${BASE_URL}${coverImage}` : null

    return {
      title,
      description,
      alternates: {
        canonical: `${BASE_URL}/story/${id}/chapter/${chapterId}`,
        languages: alternateLanguages(`/story/${id}/chapter/${chapterId}`),
      },
      openGraph: {
        type: 'article',
        title: translate(locale, 'meta.chapter.ogTitle', { chapter: chapterLabel, title: work.title }),
        description,
        url: `${BASE_URL}/story/${id}/chapter/${chapterId}`,
        siteName: 'Chapturs',
        locale: OG_LOCALES[locale],
        ...(imageUrl && {
          images: [{ url: imageUrl, width: 800, height: 1200, alt: work.title }]
        })
      },
      twitter: {
        card: imageUrl ? 'summary_large_image' : 'summary',
        title: translate(locale, 'meta.chapter.ogTitle', { chapter: chapterLabel, title: work.title }),
        description,
        ...(imageUrl && { images: [imageUrl] })
      }
    }
  } catch {
    return { title: 'Chapturs' }
  }
}

export default function ChapterLayout({ children }: ChapterLayoutProps) {
  return <>{children}</>
}
