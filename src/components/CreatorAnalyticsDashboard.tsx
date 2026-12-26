'use client'

import React, { useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import DataService from '@/lib/api/DataService';
import { useT } from '@/components/I18nProvider';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend
);

interface AnalyticsResponse {
  overview: {
    totalWorks: number;
    totalChapters: number;
    totalLikes: number;
    totalBookmarks: number;
    totalSubscriptions: number;
  };
  chapterDropoff: Array<{ chapter: string; dropoff: number[] }>;
  engagementHotspots: Array<{ chapter: string; likes: number[]; bookmarks: number[]; subscriptions: number[] }>;
  adRevenue: Array<{ chapter: string; revenue: number[] }>;
  consumptionStats: {
    totalReads: number;
    avgReadTime: number;
    completionRate: number;
  };
  chapterCompletions?: Array<{
    workId: string;
    work: string;
    chapters: Array<{
      chapterNumber: number;
      chapterId: string;
      title: string;
      views: number;
      sessions: number;
      avgScrollDepth: number;
      avgDurationSeconds: number;
      completionRate: number;
    }>;
  }>;
}

const CreatorAnalyticsDashboard: React.FC = () => {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const { t } = useT();

  useEffect(() => {
    DataService.getCreatorAnalytics().then((res: AnalyticsResponse) => {
      setData(res);
      setLoading(false);
    }).catch((error: any) => {
      console.error('Failed to load analytics:', error);
      setLoading(false);
    });
  }, []);

  if (loading) return <div>{t('dash.analytics.loading')}</div>;
  if (!data) return <div>{t('dash.analytics.none')}</div>;

  // Example: Drop-off chart for first chapter
  const dropoffChart = {
    labels: data.chapterDropoff[0]?.dropoff.map((_: number, i: number) => t('dash.analytics.section', { n: i + 1 })),
    datasets: [
      {
        label: t('dash.analytics.readerRetention'),
        data: data.chapterDropoff[0]?.dropoff,
        fill: false,
        borderColor: 'rgb(75, 192, 192)',
        tension: 0.1,
      },
    ],
  };

  // Example: Engagement hotspots for first chapter
  const engagementChart = {
    labels: data.engagementHotspots[0]?.likes.map((_: number, i: number) => t('dash.analytics.section', { n: i + 1 })),
    datasets: [
      {
        label: t('dash.analytics.likes'),
        data: data.engagementHotspots[0]?.likes,
        backgroundColor: 'rgba(255, 99, 132, 0.5)',
      },
      {
        label: t('story.bookmarks'),
        data: data.engagementHotspots[0]?.bookmarks,
        backgroundColor: 'rgba(54, 162, 235, 0.5)',
      },
      {
        label: t('subs.title'),
        data: data.engagementHotspots[0]?.subscriptions,
        backgroundColor: 'rgba(255, 206, 86, 0.5)',
      },
    ],
  };

  // Example: Ad revenue chart for first chapter
  const adRevenueChart = {
    labels: data.adRevenue[0]?.revenue.map((_: number, i: number) => t('dash.analytics.section', { n: i + 1 })),
    datasets: [
      {
        label: t('dash.analytics.adRevenueAxis'),
        data: data.adRevenue[0]?.revenue,
        backgroundColor: 'rgba(75, 192, 192, 0.5)',
      },
    ],
  };

  return (
    <div className="space-y-8">
      <h2 className="text-2xl font-bold">{t('dash.analytics.title')}</h2>

      {/* Overview Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
          <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('dash.totalWorks')}</h3>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{data.overview.totalWorks}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
          <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('dash.totalChapters')}</h3>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{data.overview.totalChapters}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
          <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('dash.totalLikes')}</h3>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{data.overview.totalLikes}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
          <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('dash.totalBookmarks')}</h3>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{data.overview.totalBookmarks}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
          <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('subs.title')}</h3>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{data.overview.totalSubscriptions}</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg border border-gray-200 dark:border-gray-700">
          <h3 className="font-semibold mb-4 text-gray-900 dark:text-white">{t('dash.analytics.dropoff')}</h3>
          <Line data={dropoffChart} />
        </div>
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg border border-gray-200 dark:border-gray-700">
          <h3 className="font-semibold mb-4 text-gray-900 dark:text-white">{t('dash.analytics.hotspots')}</h3>
          <Bar data={engagementChart} />
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 p-6 rounded-lg border border-gray-200 dark:border-gray-700">
        <h3 className="font-semibold mb-4 text-gray-900 dark:text-white">{t('dash.analytics.adRevenueBySection')}</h3>
        <Bar data={adRevenueChart} />
      </div>

      {/* Consumption Stats */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-lg border border-gray-200 dark:border-gray-700">
        <h3 className="font-semibold mb-4 text-gray-900 dark:text-white">{t('dash.analytics.consumption')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <p className="text-sm text-gray-500 dark:text-gray-400">{t('dash.totalReads')}</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white">{data.consumptionStats.totalReads}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500 dark:text-gray-400">{t('dash.analytics.avgReadTime')}</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white">{t('dash.analytics.minutes', { n: data.consumptionStats.avgReadTime })}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500 dark:text-gray-400">{t('dash.analytics.completionRate')}</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white">{Math.round(data.consumptionStats.completionRate * 100)}%</p>
          </div>
        </div>
      </div>

      {/* Chapter completion funnel */}
      {data.chapterCompletions && data.chapterCompletions.some((w) => w.chapters.length > 0) && (
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg border border-gray-200 dark:border-gray-700 space-y-6">
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-white">{t('dash.analytics.chapterCompletion')}</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {t('dash.analytics.chapterCompletionDesc')}
            </p>
          </div>
          {data.chapterCompletions.map((work) => (
            <div key={work.workId}>
              <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">{work.work}</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="py-2 pr-3">{t('dash.analytics.colChapter')}</th>
                      <th className="py-2 pr-3">{t('dash.analytics.colTitle')}</th>
                      <th className="py-2 pr-3 text-right">{t('story.views')}</th>
                      <th className="py-2 pr-3 text-right">{t('dash.analytics.colSessions')}</th>
                      <th className="py-2 pr-3 text-right">{t('dash.analytics.colAvgDepth')}</th>
                      <th className="py-2 pr-3 text-right">{t('dash.analytics.colAvgTime')}</th>
                      <th className="py-2 text-right">{t('dash.analytics.colFinished')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {work.chapters.map((ch) => (
                      <tr key={ch.chapterId} className="border-b border-gray-100 dark:border-gray-800 last:border-0">
                        <td className="py-2 pr-3 text-gray-500 dark:text-gray-400">{ch.chapterNumber}</td>
                        <td className="py-2 pr-3 text-gray-900 dark:text-white truncate max-w-[16rem]">{ch.title}</td>
                        <td className="py-2 pr-3 text-right">{ch.views.toLocaleString()}</td>
                        <td className="py-2 pr-3 text-right">{ch.sessions.toLocaleString()}</td>
                        <td className="py-2 pr-3 text-right">{ch.sessions > 0 ? `${Math.round(ch.avgScrollDepth * 100)}%` : '—'}</td>
                        <td className="py-2 pr-3 text-right">
                          {ch.sessions > 0 ? t('dash.analytics.duration', { m: Math.floor(ch.avgDurationSeconds / 60), s: ch.avgDurationSeconds % 60 }) : '—'}
                        </td>
                        <td className="py-2 text-right">{ch.sessions > 0 ? `${Math.round(ch.completionRate * 100)}%` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CreatorAnalyticsDashboard;