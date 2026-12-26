import { MetadataRoute } from 'next'
import { prisma } from '@/lib/database/PrismaService'
import { alternateLanguages } from '@/lib/i18n'

const BASE_URL = process.env.NEXTAUTH_URL || 'https://chapturs.com'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: BASE_URL, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${BASE_URL}/browse`, lastModified: new Date(), changeFrequency: 'hourly', priority: 0.9 },
    { url: `${BASE_URL}/trending`, lastModified: new Date(), changeFrequency: 'hourly', priority: 0.9 },
    { url: `${BASE_URL}/search`, lastModified: new Date(), changeFrequency: 'hourly', priority: 0.8 },
    { url: `${BASE_URL}/about`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.5 },
    { url: `${BASE_URL}/about/roadmap`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.4 },
    { url: `${BASE_URL}/features`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.5 },
    { url: `${BASE_URL}/classics`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.6, alternates: { languages: alternateLanguages('/classics') } },
    { url: `${BASE_URL}/worlds`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8, alternates: { languages: alternateLanguages('/worlds') } },
    { url: `${BASE_URL}/contests`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.6 },
    { url: `${BASE_URL}/fan-content`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.5 },
    { url: `${BASE_URL}/contact`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.4 },
    { url: `${BASE_URL}/dmca`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.3 },
  ]

  try {
    const [works, users, sections] = await Promise.all([
      prisma.work.findMany({
        where: { status: { in: ['published', 'ongoing', 'completed', 'hiatus'] } },
        select: { id: true, updatedAt: true },
        orderBy: { updatedAt: 'desc' },
        take: 5000,
      }),
      prisma.user.findMany({
        select: { username: true, updatedAt: true },
        orderBy: { updatedAt: 'desc' },
        take: 5000,
      }),
      prisma.section.findMany({
        where: { status: 'published' },
        select: { id: true, workId: true, updatedAt: true },
        orderBy: { updatedAt: 'desc' },
        take: 25000,
      }),
    ])

    const worlds = await prisma.livingWorld.findMany({
      where: { status: 'active' },
      select: { slug: true, updatedAt: true },
    })
    const worldRoutes: MetadataRoute.Sitemap = worlds.map((w) => ({
      url: `${BASE_URL}/worlds/${w.slug}`,
      lastModified: w.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
      alternates: { languages: alternateLanguages(`/worlds/${w.slug}`) },
    }))

    const workRoutes: MetadataRoute.Sitemap = works.map((w) => ({
      url: `${BASE_URL}/story/${w.id}`,
      lastModified: w.updatedAt,
      changeFrequency: 'weekly',
      priority: 0.8,
      alternates: { languages: alternateLanguages(`/story/${w.id}`) },
    }))

    const profileRoutes: MetadataRoute.Sitemap = users
      .filter((u) => u.username)
      .map((u) => ({
        url: `${BASE_URL}/profile/${u.username}`,
        lastModified: u.updatedAt,
        changeFrequency: 'weekly',
        priority: 0.7,
      }))

    const chapterRoutes: MetadataRoute.Sitemap = sections.map((s) => ({
      url: `${BASE_URL}/story/${s.workId}/chapter/${s.id}`,
      lastModified: s.updatedAt,
      changeFrequency: 'weekly',
      priority: 0.7,
      alternates: { languages: alternateLanguages(`/story/${s.workId}/chapter/${s.id}`) },
    }))

    return [...staticRoutes, ...worldRoutes, ...workRoutes, ...profileRoutes, ...chapterRoutes]
  } catch {
    return staticRoutes
  }
}

