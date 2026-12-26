import Link from 'next/link'
import { CheckCircle2, Circle, Clock, Rocket, DollarSign, Trophy, Sparkles } from 'lucide-react'
import BuildingInPublicStats from '@/components/BuildingInPublicStats'
import { getServerT } from '@/lib/i18n-server'

export default async function RoadmapPage() {
  const t = await getServerT()
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4 dark:text-gray-100">{t('pages.roadmap.title')}</h1>
          <p className="text-xl text-gray-600 dark:text-gray-400">
            {t('pages.roadmap.sub')}
          </p>
          <div className="mt-4 inline-block px-4 py-2 bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200 rounded-full font-semibold">
            {t('pages.roadmap.beta')}
          </div>
          <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
            {t('pages.roadmap.syncNote')}
          </p>
        </div>

        <BuildingInPublicStats />

        {/* {t('pages.roadmap.p1')} */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 mb-8">
          <div className="flex items-center gap-3 mb-6">
            <CheckCircle2 className="w-8 h-8 text-green-600 dark:text-green-400" />
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p1')}</h2>
              <p className="text-sm text-green-600 font-semibold dark:text-green-400">{t('pages.roadmap.completed')}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p1aTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p1aDesc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p1bTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p1bDesc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p1cTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p1cDesc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p1dTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p1dDesc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p1eTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p1eDesc')}</p>
              </div>
            </div>
          </div>
        </div>

        {/* {t('pages.roadmap.p2')} */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 mb-8 border-2 border-blue-400 dark:border-blue-500">
          <div className="flex items-center gap-3 mb-6">
            <Clock className="w-8 h-8 text-blue-600 dark:text-blue-400" />
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p2')}</h2>
              <p className="text-sm text-blue-600 font-semibold dark:text-blue-400">{t('pages.roadmap.inProgress')}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p2aTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p2aDesc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0 dark:text-blue-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p2bTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p2bDesc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p2cTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p2cDesc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p2dTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p2dDesc')}</p>
              </div>
            </div>
          </div>
        </div>

        {/* {t('pages.roadmap.p3')} */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 mb-8">
          <div className="flex items-center gap-3 mb-6">
            <Clock className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p3')}</h2>
              <p className="text-sm text-gray-500 font-semibold dark:text-gray-400">{t('pages.roadmap.inProgress')}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p3aTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p3aDesc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p3bTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p3bDesc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p3cTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p3cDesc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p3dTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p3dDesc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p3eTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p3eDesc')}</p>
              </div>
            </div>
          </div>
        </div>

        {/* {t('pages.roadmap.p4')} */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 mb-8">
          <div className="flex items-center gap-3 mb-6">
            <Trophy className="w-8 h-8 text-yellow-600 dark:text-yellow-400" />
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p4')}</h2>
              <p className="text-sm text-blue-600 font-semibold dark:text-blue-400">{t('pages.roadmap.inProgress')}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0 dark:text-blue-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p4aTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p4aDesc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p4bTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p4bDesc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p4cTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p4cDesc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p4dTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p4dDesc')}</p>
              </div>
            </div>
          </div>
        </div>

        {/* {t('pages.roadmap.p5')} */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 mb-8">
          <div className="flex items-center gap-3 mb-6">
            <Rocket className="w-8 h-8 text-purple-600 dark:text-purple-400" />
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p5')}</h2>
              <p className="text-sm text-gray-500 font-semibold dark:text-gray-400">{t('pages.roadmap.planned')}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <Circle className="w-5 h-5 text-gray-500 mt-0.5 flex-shrink-0 dark:text-gray-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p5aTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p5aDesc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Circle className="w-5 h-5 text-gray-500 mt-0.5 flex-shrink-0 dark:text-gray-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p5bTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p5bDesc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0 dark:text-blue-400" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.p5cTitle')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t('pages.roadmap.p5cDesc')}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Our Principles */}
        <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg shadow-lg p-8 mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2 dark:text-gray-100">
            <Sparkles className="text-purple-600 dark:text-purple-400" />
            {t('pages.roadmap.principles')}
          </h2>
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="text-2xl">💎</span>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.pr1Title')}</h3>
                <p className="text-sm text-gray-700 dark:text-gray-300">{t('pages.roadmap.pr1Desc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-2xl">🚫</span>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.pr2Title')}</h3>
                <p className="text-sm text-gray-700 dark:text-gray-300">{t('pages.roadmap.pr2Desc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-2xl">🤝</span>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.pr3Title')}</h3>
                <p className="text-sm text-gray-700 dark:text-gray-300">{t('pages.roadmap.pr3Desc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-2xl">🔒</span>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.pr4Title')}</h3>
                <p className="text-sm text-gray-700 dark:text-gray-300">{t('pages.roadmap.pr4Desc')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-2xl">🌱</span>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('pages.roadmap.pr5Title')}</h3>
                <p className="text-sm text-gray-700 dark:text-gray-300">{t('pages.roadmap.pr5Desc')}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Feedback CTA */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4 dark:text-gray-100">{t('pages.roadmap.helpShape')}</h2>
          <p className="text-gray-700 mb-6 dark:text-gray-300">
            {t('pages.roadmap.helpShapePre')}<em>{t('pages.roadmap.helpShapeEm1')}</em>{t('pages.roadmap.helpShapeMid')}<em>{t('pages.roadmap.helpShapeEm2')}</em>{t('pages.roadmap.helpShapePost')}
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <a 
              href="mailto:feedback@chapturs.com"
              className="px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
            >
              {t('pages.roadmap.sendFeedback')}
            </a>
            <Link 
              href="/legal/creator-agreement"
              className="px-6 py-3 bg-gray-200 text-gray-800 rounded-lg font-semibold hover:bg-gray-300 transition-colors dark:text-gray-200"
            >
              {t('footer.creatorAgreement')}
            </Link>
          </div>
        </div>

        {/* Back Link */}
        <div className="mt-8 text-center">
          <Link href="/" className="text-blue-600 hover:text-blue-700 font-medium dark:text-blue-300">
            {t('pages.roadmap.backHome')}
          </Link>
        </div>
      </div>
    </div>
  )
}
