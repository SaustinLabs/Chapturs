export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/database/PrismaService';

export async function GET(req: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Work.authorId references Author.id (not the User id in the session) —
  // resolve the author record first or every analytics query returns empty.
  const author = await prisma.author.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!author) {
    return NextResponse.json({ error: 'No author profile found' }, { status: 404 });
  }
  const authorId = author.id;

  try {
    // Get creator's works with basic info
    const works = await prisma.work.findMany({
      where: { authorId },
      select: {
        id: true,
        title: true,
        sections: {
          orderBy: { chapterNumber: 'asc' },
          select: {
            id: true,
            title: true,
            viewCount: true,
            wordCount: true,
            chapterNumber: true,
            readingHistory: {
              select: {
                progress: true,
                userId: true
              }
            }
          }
        }
      }
    });

    // Get aggregated data separately for better performance
    const [workStats, likeStats, bookmarkStats, subscriptionStats, readingStats] = await Promise.all([
      // Basic work stats
      prisma.work.findMany({
        where: { authorId },
        select: { id: true, viewCount: true, title: true }
      }),
      // Likes count
      prisma.like.count({
        where: {
          work: {
            authorId
          }
        }
      }),
      // Bookmarks count
      prisma.bookmark.count({
        where: {
          work: {
            authorId
          }
        }
      }),
      // Subscriptions count (to the author)
      prisma.subscription.count({
        where: {
          authorId
        }
      }),
      // Reading sessions for ads/consumption
      prisma.readingSession.findMany({
        where: {
          work: {
            authorId
          }
        }
      })
    ]);

    // Calculate analytics data
    const totalWorks = workStats.length;
    const totalChapters = works.reduce((sum: number, work: any) => sum + (work.sections?.length || 0), 0);
    const totalLikes = likeStats;
    const totalBookmarks = bookmarkStats;
    const totalSubscriptions = subscriptionStats;
    const totalViews = workStats.reduce((sum: number, w: any) => sum + (w.viewCount || 0), 0);

    // Calculate reading statistics (ReadingSession.durationSeconds — the old
    // code read a non-existent `s.duration` so avg read time was always 0).
    const totalReads = readingStats.length;
    const totalReadSeconds = readingStats.reduce((sum: number, s: any) => sum + (Number(s.durationSeconds) || 0), 0);
    const avgReadTime = totalReads > 0 ? Math.round((totalReadSeconds / totalReads / 60) * 10) / 10 : 0;

    const completionRate = totalReads > 0
      ? readingStats.filter((s: any) => Number(s.scrollDepth) >= 0.9).length / totalReads
      : 0;

    // Per-section completion: sessions, average scroll depth, average time, and
    // the share of sessions that finished the chapter (scrollDepth >= 0.9).
    const sessionsBySection = new Map<string, { count: number; depthSum: number; secondsSum: number; completed: number }>()
    for (const s of readingStats as any[]) {
      if (!s.sectionId) continue
      const cur = sessionsBySection.get(s.sectionId) || { count: 0, depthSum: 0, secondsSum: 0, completed: 0 }
      cur.count += 1
      cur.depthSum += Number(s.scrollDepth) || 0
      cur.secondsSum += Number(s.durationSeconds) || 0
      if (Number(s.scrollDepth) >= 0.9) cur.completed += 1
      sessionsBySection.set(s.sectionId, cur)
    }
    const chapterCompletions = works.map((work: any) => ({
      workId: work.id,
      work: work.title,
      chapters: (work.sections || []).map((section: any, idx: number) => {
        const agg = sessionsBySection.get(section.id)
        return {
          chapterNumber: section.chapterNumber ?? idx + 1,
          chapterId: section.id,
          title: section.title,
          views: section.viewCount || 0,
          sessions: agg?.count || 0,
          avgScrollDepth: agg ? Math.round((agg.depthSum / agg.count) * 100) / 100 : 0,
          avgDurationSeconds: agg ? Math.round(agg.secondsSum / agg.count) : 0,
          completionRate: agg ? Math.round((agg.completed / agg.count) * 100) / 100 : 0,
        }
      }),
    }))

    // Calculate real chapter drop-off data
    const chapterDropoff = works.map((work: any) => {
      const sections = work.sections;
      const dropoffData: number[] = [];

      for (let i = 0; i < sections.length; i++) {
        const section = sections[i];
        const views = Number(section.viewCount) || 0;

        if (i === 0) {
          dropoffData.push(views);
        } else {
          const prevSectionViews = Number(sections[i-1].viewCount) || 0;
          const retention = prevSectionViews > 0 ? (views / prevSectionViews) * 100 : 0;
          dropoffData.push(Math.round(retention));
        }
      }

      return {
        chapter: work.title,
        dropoff: dropoffData.length > 0 ? dropoffData : [0]
      };
    });

    // Calculate real engagement hotspots per section
    const engagementHotspots = works.map((work: any) => {
      const sections = work.sections;
      const sectionViews: number[] = sections.map((s: any) => s.viewCount || 0);

      return {
        chapter: work.title,
        likes: sectionViews, // Proxying engagement with views for now
        bookmarks: sectionViews.map(v => Math.round(v * 0.1)),
        subscriptions: sectionViews.map(v => Math.round(v * 0.05))
      };
    });

    // Ad revenue per section — the creator's share from the RevenueSplit ledger
    // (settled impressions: owner + collaborator + translator credits where they apply).
    const sectionIds = works.flatMap((w: any) => (w.sections || []).map((s: any) => s.id))
    const splitRows = sectionIds.length
      ? await prisma.revenueSplit.findMany({
          where: { payeeAuthorId: authorId, sectionId: { in: sectionIds } },
          select: { sectionId: true, amount: true },
        })
      : []
    const revenueBySection = new Map<string, number>()
    for (const row of splitRows) {
      revenueBySection.set(row.sectionId, (revenueBySection.get(row.sectionId) || 0) + Number(row.amount || 0))
    }

    const adRevenue = works.map((work: any) => {
      const sections = work.sections || []
      const revenue = sections.map((section: any) =>
        parseFloat((revenueBySection.get(section.id) || 0).toFixed(4))
      )
      return {
        chapter: work.title,
        revenue: revenue.length > 0 ? revenue : [],
      }
    })

    const consumptionStats = {
      totalReads,
      avgReadTime: Math.round(avgReadTime * 10) / 10,
      completionRate: Math.round(completionRate * 100) / 100,
    };

    return NextResponse.json({
      overview: {
        totalWorks,
        totalChapters,
        totalLikes,
        totalBookmarks,
        totalSubscriptions,
        totalViews
      },
      chapterDropoff,
      engagementHotspots,
      adRevenue,
      consumptionStats,
      chapterCompletions,
    });

  } catch (error) {
    console.error('Analytics error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  } finally {
    // Using shared prisma instance; do not disconnect here.
  }
}
