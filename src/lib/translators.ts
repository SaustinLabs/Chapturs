import { prisma } from '@/lib/database/PrismaService'

export interface TranslatorSummary {
  userId: string
  username: string
  displayName: string | null
  avatar: string | null
  languages: string[]
  translationCount: number
  averageQuality: number
  ratingCount: number
  trustLevel: 'community' | 'trusted' | 'expert' | 'official'
  badges: string[]
}

function deriveTrust(translationCount: number, averageQuality: number): TranslatorSummary['trustLevel'] {
  if (translationCount >= 50 && averageQuality >= 4.5) return 'official'
  if (translationCount >= 20 && averageQuality >= 4.0) return 'expert'
  if (translationCount >= 5 && averageQuality >= 4.0) return 'trusted'
  return 'community'
}

function deriveBadges(translationCount: number, averageQuality: number, ratingCount: number, languages: string[]): string[] {
  const badges: string[] = []
  if (translationCount >= 1) badges.push('first-translation')
  if (translationCount >= 10) badges.push('prolific')
  if (languages.length >= 3) badges.push('polyglot')
  if (ratingCount >= 3 && averageQuality >= 4.5) badges.push('top-rated')
  return badges
}

/**
 * Translator leaderboard — aggregated live from FanTranslation rows so stats
 * never drift from reality (TranslatorProfile mirrors this on submit).
 */
export async function getTranslatorLeaderboard(limit = 50): Promise<TranslatorSummary[]> {
  const grouped = await prisma.fanTranslation.groupBy({
    by: ['translatorId'],
    where: { translatorId: { not: null }, status: 'active' },
    _count: { _all: true },
    _avg: { qualityOverall: true, ratingCount: true },
  })

  const ids = grouped.map(g => g.translatorId).filter((x): x is string => !!x)
  if (ids.length === 0) return []

  const [users, profiles, langs] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, username: true, displayName: true, avatar: true },
    }),
    prisma.translatorProfile.findMany({ where: { userId: { in: ids } } }),
    prisma.fanTranslation.findMany({
      where: { translatorId: { in: ids }, status: 'active' },
      select: { translatorId: true, languageCode: true },
      distinct: ['translatorId', 'languageCode'],
    }),
  ])

  const userMap = new Map(users.map(u => [u.id, u]))
  const profileMap = new Map(profiles.map(p => [p.userId, p]))
  const langMap = new Map<string, Set<string>>()
  for (const row of langs) {
    if (!row.translatorId) continue
    if (!langMap.has(row.translatorId)) langMap.set(row.translatorId, new Set())
    langMap.get(row.translatorId)!.add(row.languageCode)
  }

  const summaries: TranslatorSummary[] = []
  for (const g of grouped) {
    const user = g.translatorId ? userMap.get(g.translatorId) : null
    if (!user) continue
    const profile = profileMap.get(user.id)
    const languageSet = new Set<string>(langMap.get(user.id) || [])
    if (profile?.languages) {
      try {
        for (const code of JSON.parse(profile.languages)) languageSet.add(String(code))
      } catch {}
    }
    const translationCount = g._count._all
    const averageQuality = Math.round((g._avg.qualityOverall || 0) * 10) / 10
    const ratingCount = Math.round(g._avg.ratingCount || 0)
    const languages = [...languageSet].sort()
    summaries.push({
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      avatar: user.avatar,
      languages,
      translationCount,
      averageQuality,
      ratingCount,
      trustLevel: deriveTrust(translationCount, averageQuality),
      badges: deriveBadges(translationCount, averageQuality, ratingCount, languages),
    })
  }

  summaries.sort((a, b) => b.translationCount - a.translationCount || b.averageQuality - a.averageQuality)
  return summaries.slice(0, limit)
}

export async function getTranslatorDetail(username: string) {
  const user = await prisma.user.findUnique({
    where: { username },
    select: { id: true, username: true, displayName: true, avatar: true, bio: true },
  })
  if (!user) return null

  const translations = await prisma.fanTranslation.findMany({
    where: { translatorId: user.id, status: 'active' },
    select: {
      id: true,
      languageCode: true,
      tier: true,
      translatedTitle: true,
      qualityOverall: true,
      ratingCount: true,
      createdAt: true,
      section: {
        select: {
          id: true,
          title: true,
          chapterNumber: true,
          work: { select: { id: true, title: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })

  if (translations.length === 0) return null

  const languages = [...new Set(translations.map(t => t.languageCode))].sort()
  const qualityVals = translations.filter(t => t.ratingCount > 0).map(t => t.qualityOverall)
  const averageQuality = qualityVals.length
    ? Math.round((qualityVals.reduce((a, b) => a + b, 0) / qualityVals.length) * 10) / 10
    : 0
  const ratingCount = translations.reduce((a, b) => a + b.ratingCount, 0)
  const translationCount = translations.length

  return {
    translator: {
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      avatar: user.avatar,
      bio: user.bio,
      languages,
      translationCount,
      averageQuality,
      ratingCount,
      trustLevel: deriveTrust(translationCount, averageQuality),
      badges: deriveBadges(translationCount, averageQuality, ratingCount, languages),
    } as TranslatorSummary & { bio?: string | null },
    translations: translations.map(t => ({
      id: t.id,
      languageCode: t.languageCode,
      tier: t.tier,
      translatedTitle: t.translatedTitle,
      qualityOverall: t.qualityOverall,
      ratingCount: t.ratingCount,
      createdAt: t.createdAt.toISOString(),
      workId: t.section.work.id,
      workTitle: t.section.work.title,
      chapterId: t.section.id,
      chapterTitle: t.section.title,
      chapterNumber: t.section.chapterNumber,
    })),
  }
}
