'use client'

import { useState, useEffect } from 'react'
import { X, Rocket, DollarSign, Trophy, Sparkles, Users, TrendingUp } from 'lucide-react'
import Link from 'next/link'
import { useT } from '@/components/I18nProvider'

interface BetaWelcomeProps {
  isLoggedIn?: boolean
}

export default function BetaWelcome({ isLoggedIn = false }: BetaWelcomeProps) {
  const { t } = useT()
  const [isVisible, setIsVisible] = useState(true)
  const [isDismissed, setIsDismissed] = useState(false)

  useEffect(() => {
    // Check if user has dismissed the welcome message
    const dismissed = localStorage.getItem('betaWelcomeDismissed')
    if (dismissed) {
      setIsDismissed(true)
      setIsVisible(false)
    }
  }, [])

  const handleDismiss = () => {
    localStorage.setItem('betaWelcomeDismissed', 'true')
    setIsVisible(false)
    setTimeout(() => setIsDismissed(true), 300) // Allow fade animation
  }

  if (isDismissed) return null

  // Full-screen landing page for non-logged-in users
  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="text-center mb-12">
            <div className="flex justify-center items-center gap-2 mb-4">
              <h1 className="text-5xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                Chapturs
              </h1>
            </div>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto dark:text-gray-400">
              {t('extra.beta.tagline')}
            </p>
          </div>

          {/* Mission Statement */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2 dark:text-gray-100">
              <Sparkles className="text-purple-600 dark:text-purple-400" />
              {t('extra.beta.vision')}
            </h2>
            <p className="text-gray-700 mb-4 dark:text-gray-300">
              {t('extra.beta.visionBody')}
            </p>
            <p className="text-gray-700 font-semibold dark:text-gray-300">
              {t('extra.beta.visionPledge')}
            </p>
          </div>

          {/* Features Grid */}
          <div className="grid md:grid-cols-2 gap-6 mb-8">
            {/* For Readers */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2 dark:text-gray-100">
                <Users className="text-blue-600 dark:text-blue-400" />
                {t('extra.beta.forReaders')}
              </h3>
              <ul className="space-y-3 text-gray-700 dark:text-gray-300">
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-1 dark:text-green-400">✓</span>
                  <span><strong>{t('extra.beta.r1Title')}:</strong> {t('extra.beta.r1Desc')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-1 dark:text-green-400">✓</span>
                  <span><strong>{t('extra.beta.r2Title')}:</strong> {t('extra.beta.r2Desc')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-1 dark:text-green-400">✓</span>
                  <span><strong>{t('extra.beta.r3Title')}:</strong> {t('extra.beta.r3Desc')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-1 dark:text-green-400">✓</span>
                  <span><strong>{t('extra.beta.r4Title')}:</strong> {t('extra.beta.r4Desc')}</span>
                </li>
              </ul>
            </div>

            {/* For Creators */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2 dark:text-gray-100">
                <Rocket className="text-purple-600 dark:text-purple-400" />
                {t('extra.beta.forCreators')}
              </h3>
              <ul className="space-y-3 text-gray-700 dark:text-gray-300">
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-1 dark:text-green-400">✓</span>
                  <span><strong>{t('extra.beta.c1Title')}:</strong> {t('extra.beta.c1Desc')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-1 dark:text-green-400">✓</span>
                  <span><strong>{t('extra.beta.c2Title')}:</strong> {t('extra.beta.c2Desc')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-1 dark:text-green-400">✓</span>
                  <span><strong>{t('extra.beta.c3Title')}:</strong> {t('extra.beta.c3Desc')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-1 dark:text-green-400">✓</span>
                  <span><strong>{t('extra.beta.c4Title')}:</strong> {t('extra.beta.c4Desc')}</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Monetization Details */}
          <div className="bg-gradient-to-r from-green-50 to-blue-50 dark:from-green-950/40 dark:to-blue-950/40 rounded-lg shadow-lg p-8 mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2 dark:text-gray-100">
              <DollarSign className="text-green-600 dark:text-green-400" />
              {t('extra.beta.monetizationRoadmap')}
            </h2>
            
            <div className="grid md:grid-cols-3 gap-6 mb-6">
              <div>
                <h4 className="font-semibold text-gray-900 mb-2 dark:text-gray-100">{t('extra.beta.tipsTitle')}</h4>
                <p className="text-sm text-gray-700 dark:text-gray-300">{t('extra.beta.tipsDesc')}</p>
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 mb-2 dark:text-gray-100">{t('extra.beta.subsTitle')}</h4>
                <p className="text-sm text-gray-700 dark:text-gray-300">{t('extra.beta.subsDesc')}</p>
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 mb-2 dark:text-gray-100">{t('extra.beta.adsTitle')}</h4>
                <p className="text-sm text-gray-700 dark:text-gray-300">{t('extra.beta.adsDesc')}</p>
              </div>
            </div>

            <div className="bg-white/50 dark:bg-gray-900/50 rounded-lg p-4 mb-4">
              <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2 dark:text-gray-100">
                <TrendingUp className="text-blue-600 w-5 h-5 dark:text-blue-400" />
                {t('extra.beta.premiumTitle')}
              </h4>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                {t('extra.beta.premiumDesc')}
              </p>
            </div>

            <div className="bg-white/50 dark:bg-gray-900/50 rounded-lg p-4">
              <h4 className="font-semibold text-gray-900 mb-2 dark:text-gray-100">{t('extra.beta.adControlsTitle')}</h4>
              <p className="text-sm text-gray-700 mb-2 dark:text-gray-300">
                {t('extra.beta.adControlsDesc')}
              </p>
              <ul className="text-sm text-gray-700 space-y-1 ml-4 dark:text-gray-300">
                <li>{t('extra.beta.adControls1')}</li>
                <li>{t('extra.beta.adControls2')}</li>
                <li>{t('extra.beta.adControls3')}</li>
              </ul>
            </div>
          </div>

          {/* Writing Contests */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2 dark:text-gray-100">
              <Trophy className="text-yellow-600 dark:text-yellow-400" />
              <Link href="/contests" className="hover:text-yellow-700 transition-colors dark:text-yellow-300">{t('extra.beta.contests')}</Link>
            </h2>
            <p className="text-gray-700 mb-4 dark:text-gray-300">
              {t('extra.beta.contestsBody')}
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {t('extra.beta.contestsNote')}
            </p>
          </div>

          {/* Beta Status */}
          <div className="bg-yellow-50 border-2 border-yellow-400 rounded-lg p-6 mb-8">
            <h3 className="text-lg font-bold text-yellow-900 mb-2">{t('extra.beta.betaTitle')}</h3>
            <p className="text-yellow-800 mb-2 dark:text-yellow-200">
              {t('extra.beta.betaBody')}
            </p>
            <p className="text-yellow-800 font-semibold dark:text-yellow-200">
              {t('extra.beta.betaCurrent')}
            </p>
            <p className="text-yellow-800 dark:text-yellow-200">
              {t('extra.beta.betaComing')}
            </p>
          </div>

          {/* CTA */}
          <div className="text-center">
            <Link 
              href="/auth/signin"
              className="inline-block bg-gradient-to-r from-blue-600 to-purple-600 text-white px-8 py-4 rounded-lg font-semibold text-lg hover:from-blue-700 hover:to-purple-700 transition-all shadow-lg"
            >
              {t('hero.signInGoogle')}
            </Link>
            <p className="mt-4 text-sm text-gray-600 dark:text-gray-400">
              {t('extra.beta.agreePrefix')}{' '}
              <Link href="/legal/terms" className="text-blue-600 hover:underline dark:text-blue-400">{t('extra.beta.termsLink')}</Link>
              {' '}{t('extra.beta.andWord')}{' '}
              <Link href="/legal/privacy" className="text-blue-600 hover:underline dark:text-blue-400">{t('extra.beta.privacyLink')}</Link>
            </p>
          </div>
        </div>
      </div>
    )
  }

  // Sidebar for logged-in users
  return (
    <div 
      className={`fixed right-4 top-20 w-96 bg-white dark:bg-gray-800 rounded-lg shadow-xl border-2 border-purple-200 dark:border-purple-900 z-50 transition-all duration-300 ${
        isVisible ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'
      }`}
    >
      <div className="p-6">
        {/* Close Button */}
        <button
          onClick={handleDismiss}
          className="absolute top-2 right-2 text-gray-500 hover:text-gray-600 transition-colors dark:text-gray-400"
          aria-label={t('extra.beta.dismiss')}
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-2">
            <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">{t('auth.welcome')}</h3>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {t('extra.beta.sidebarSubtitle')}
          </p>
        </div>

        {/* Quick Info */}
        <div className="space-y-4 mb-4">
          <div className="flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-purple-600 mt-0.5 flex-shrink-0 dark:text-purple-400" />
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{t('extra.beta.noPaywalls')}</p>
              <p className="text-xs text-gray-600 dark:text-gray-400">{t('extra.beta.noPaywallsDesc')}</p>
            </div>
          </div>
          
          <div className="flex items-start gap-2">
            <DollarSign className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0 dark:text-green-400" />
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{t('extra.beta.fairRevenue')}</p>
              <p className="text-xs text-gray-600 dark:text-gray-400">{t('extra.beta.fairRevenueDesc')}</p>
              <p className="text-xs text-gray-600 mt-1 dark:text-gray-400">{t('extra.beta.fairRevenueNote')}</p>
            </div>
          </div>
          
          <div className="flex items-start gap-2">
            <Trophy className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0 dark:text-yellow-400" />
            <div>
              <Link href="/contests" className="text-sm font-semibold text-gray-900 hover:text-yellow-700 transition-colors dark:text-gray-100">
                {t('extra.beta.contests')}
              </Link>
              <p className="text-xs text-gray-600 dark:text-gray-400">{t('extra.beta.contestsSideDesc')}</p>
              <p className="text-xs text-gray-600 mt-1 dark:text-gray-400">{t('extra.beta.contestsSideNote1')}</p>
              <p className="text-xs text-gray-600 dark:text-gray-400">{t('extra.beta.contestsSideNote2')}</p>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Users className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0 dark:text-blue-400" />
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{t('extra.beta.c1Title')}</p>
              <p className="text-xs text-gray-600 dark:text-gray-400">{t('extra.beta.ownWorkDesc')}</p>
            </div>
          </div>
        </div>

        {/* Links */}
        <div className="border-t dark:border-gray-700 pt-4">
          <Link 
            href="/about/roadmap"
            className="block text-sm text-blue-600 hover:text-blue-700 font-medium mb-2 dark:text-blue-300"
          >
            {t('extra.beta.viewRoadmap')}
          </Link>
          <Link 
            href="/legal/creator-agreement"
            className="block text-sm text-blue-600 hover:text-blue-700 font-medium dark:text-blue-300"
          >
            {t('extra.beta.creatorAgreement')}
          </Link>
        </div>
      </div>
    </div>
  )
}
