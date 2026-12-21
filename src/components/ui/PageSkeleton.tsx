import { Skeleton } from './Skeleton'

type Variant = 'cards' | 'detail' | 'list'

/**
 * Generic route-level loading skeleton used by segment loading.tsx files.
 * Variants:
 *  - cards:  header + responsive grid of story cards (browse/search/trending/library)
 *  - detail: story header (cover + title) + chapter list (story/[id])
 *  - list:   header + rows (notifications, dashboards, works table)
 */
export default function PageSkeleton({ variant = 'cards' }: { variant?: Variant }) {
  return (
    <div className="max-w-7xl mx-auto px-4 py-8 animate-pulse" aria-busy="true" aria-label="Loading">
      {/* Header */}
      <div className="mb-8 space-y-3">
        <Skeleton variant="rectangular" width={220} height={32} />
        <Skeleton variant="text" width={420} />
      </div>

      {variant === 'cards' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton variant="rectangular" height={260} />
              <Skeleton variant="text" width="85%" />
              <Skeleton variant="text" width="55%" />
            </div>
          ))}
        </div>
      )}

      {variant === 'detail' && (
        <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-8">
          <Skeleton variant="rectangular" height={400} />
          <div className="space-y-4">
            <Skeleton variant="rectangular" width="70%" height={40} />
            <Skeleton variant="text" width="40%" />
            <div className="space-y-2 pt-4">
              <Skeleton variant="text" />
              <Skeleton variant="text" />
              <Skeleton variant="text" width="80%" />
            </div>
            <div className="space-y-3 pt-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} variant="rectangular" height={48} />
              ))}
            </div>
          </div>
        </div>
      )}

      {variant === 'list' && (
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <Skeleton variant="circular" width={44} height={44} />
              <div className="flex-1 space-y-2">
                <Skeleton variant="text" width="45%" />
                <Skeleton variant="text" width="70%" height={12} />
              </div>
              <Skeleton variant="rectangular" width={80} height={32} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
