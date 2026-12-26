import { Metadata } from 'next'
import { getServerT } from '@/lib/i18n-server'

export const metadata: Metadata = {
  title: 'Content Policy | Chapturs',
  description: 'Content Policy for Chapturs - Guidelines for publishing content on our platform.',
}

export default async function ContentPolicy() {
  const t = await getServerT()
  return (
    <div className="max-w-4xl mx-auto px-4 py-12 prose dark:prose-invert">
      <h1>{t('pages.policy.title')}</h1>
      <p><em>{t('pages.policy.lastUpdated')}</em></p>

      <h2>{t('pages.policy.commitment')}</h2>
      <p>
        {t('pages.policy.commitmentBody')}
      </p>

      <h2>{t('pages.policy.allowed')}</h2>
      <ul>
        <li>{t('pages.policy.allowed1')}</li>
        <li>{t('pages.policy.allowed2')}</li>
        <li>{t('pages.policy.allowed3')}</li>
      </ul>

      <h2>{t('pages.policy.prohibited')}</h2>
      <p>{t('pages.policy.prohibitedIntro')}</p>
      <ul>
        <li><strong>{t('pages.policy.p1Title')}</strong> {t('pages.policy.p1Body')}</li>
        <li><strong>{t('pages.policy.p2Title')}</strong> {t('pages.policy.p2Body')}</li>
        <li><strong>{t('pages.policy.p3Title')}</strong> {t('pages.policy.p3Body')}</li>
        <li><strong>{t('pages.policy.p4Title')}</strong> {t('pages.policy.p4Body')}</li>
        <li><strong>{t('pages.policy.p5Title')}</strong> {t('pages.policy.p5Body')}</li>
        <li><strong>{t('pages.policy.p6Title')}</strong> {t('pages.policy.p6Body')}</li>
        <li><strong>{t('pages.policy.p7Title')}</strong> {t('pages.policy.p7Body')}</li>
      </ul>

      <h2>{t('pages.policy.ratings')}</h2>
      <p>{t('pages.policy.ratingsIntro')}</p>
      <ul>
        <li><strong>{t('pages.policy.r1Title')}</strong> {t('pages.policy.r1Body')}</li>
        <li><strong>{t('pages.policy.r2Title')}</strong> {t('pages.policy.r2Body')}</li>
        <li><strong>{t('pages.policy.r3Title')}</strong> {t('pages.policy.r3Body')}</li>
      </ul>

      <h2>{t('pages.policy.reporting')}</h2>
      <p>
        {t('pages.policy.reportingPre')}<strong>report@chapturs.com</strong>{t('pages.policy.reportingPost')}
      </p>

      <h2>{t('pages.policy.enforcement')}</h2>
      <p>{t('pages.policy.enforcementIntro')}</p>
      <ul>
        <li>{t('pages.policy.e1')}</li>
        <li>{t('pages.policy.e2')}</li>
        <li>{t('pages.policy.e3')}</li>
        <li>{t('pages.policy.e4')}</li>
      </ul>

      <h2>{t('pages.policy.appeals')}</h2>
      <p>
        {t('pages.policy.appealsPre')}<a href="/contact">{t('pages.policy.appealsLink')}</a>{t('pages.policy.appealsPost')}
      </p>
    </div>
  )
}
