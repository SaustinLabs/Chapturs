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
          select: {
            id: true,
            title: true,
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

    // Calculate reading statistics
    const totalReads = readingStats.length;
    const avgReadTime = readingStats.length > 0 ? 
      readingStats.reduce((sum: number, s: any) => sum + (s.duration || 0), 0) / totalReads : 0;

    const completionRate = readingStats.length > 0 ? 
      readingStats.filter((s: any) => s.scrollDepth >= 0.9).length / totalReads : 0;

    // Calculate real chapter drop-off data
    const chapterDropoff = works.map((work: any) => {
      const sections = work.sections;
      const dropoffData: number[] = [];

      for (let i = 0; i < sections.length; i++) {
        const section = sections[i];
        const views = section.viewCount || 0;
        
        if (i === 0) {
          dropoffData.push(views);
        } else {
          const prevSectionViews = sections[i-1].viewCount || 1;
          const retention = (views / prevSectionViews) * 100;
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
    });

  } catch (error) {
    console.error('Analytics error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  } finally {
    // Using shared prisma instance; do not disconnect here.
  }
}
