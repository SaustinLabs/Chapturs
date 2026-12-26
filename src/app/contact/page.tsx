import { Metadata } from 'next'
import { prisma } from '@/lib/database/PrismaService'
import { getServerT } from '@/lib/i18n-server'

export const metadata: Metadata = {
  title: 'Contact Us | Chapturs',
  description: 'Get in touch with the Chapturs team.',
}

async function getEmailSettings() {
  try {
    const rows = await prisma.siteSettings.findMany({ where: { group: 'email' } })
    const map: Record<string, string> = {}
    for (const row of rows) map[row.key] = row.value
    return map
  } catch {
    return {}
  }
}

function addr(map: Record<string, string>, key: string, fallback: string) {
  return map[key] || fallback
}

export default async function Contact() {
  const t = await getServerT()
  const emails = await getEmailSettings()

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-8 text-gray-900 dark:text-white">{t('pages.contact.title')}</h1>

      <div className="grid md:grid-cols-2 gap-8">
        <div>
          <h2 className="text-xl font-semibold mb-4 text-gray-900 dark:text-white">{t('pages.contact.getInTouch')}</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            {t('pages.contact.intro')}
          </p>

          <div className="space-y-4">
            <div>
              <h3 className="font-medium text-gray-900 dark:text-white">{t('pages.contact.general')}</h3>
              <a href={`mailto:${addr(emails, 'email_hello', 'hello@chapturs.com')}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                {addr(emails, 'email_hello', 'hello@chapturs.com')}
              </a>
            </div>
            <div>
              <h3 className="font-medium text-gray-900 dark:text-white">{t('pages.contact.support')}</h3>
              <a href={`mailto:${addr(emails, 'email_support', 'support@chapturs.com')}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                {addr(emails, 'email_support', 'support@chapturs.com')}
              </a>
            </div>
            <div>
              <h3 className="font-medium text-gray-900 dark:text-white">{t('pages.contact.partnerships')}</h3>
              <a href={`mailto:${addr(emails, 'email_creators', 'creators@chapturs.com')}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                {addr(emails, 'email_creators', 'creators@chapturs.com')}
              </a>
            </div>
            <div>
              <h3 className="font-medium text-gray-900 dark:text-white">{t('pages.contact.feedback')}</h3>
              <a href={`mailto:${addr(emails, 'email_feedback', 'feedback@chapturs.com')}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                {addr(emails, 'email_feedback', 'feedback@chapturs.com')}
              </a>
            </div>
          </div>
        </div>

        <div className="space-y-8">
          <div>
            <h2 className="text-xl font-semibold mb-4 text-gray-900 dark:text-white">{t('pages.contact.reportLegal')}</h2>
            <div className="space-y-4">
              <div>
                <h3 className="font-medium text-gray-900 dark:text-white">{t('pages.contact.reportContent')}</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">{t('pages.contact.reportContentDesc')}</p>
                <a href={`mailto:${addr(emails, 'email_report', 'report@chapturs.com')}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                  {addr(emails, 'email_report', 'report@chapturs.com')}
                </a>
              </div>
              <div>
                <h3 className="font-medium text-gray-900 dark:text-white">{t('pages.contact.dmca')}</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">{t('pages.contact.dmcaDesc')}</p>
                <a href={`mailto:${addr(emails, 'email_dmca', 'dmca@chapturs.com')}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                  {addr(emails, 'email_dmca', 'dmca@chapturs.com')}
                </a>
              </div>
              <div>
                <h3 className="font-medium text-gray-900 dark:text-white">{t('pages.contact.legalPrivacy')}</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">{t('pages.contact.legalPrivacyDesc')}</p>
                <a href={`mailto:${addr(emails, 'email_legal', 'legal@chapturs.com')}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                  {addr(emails, 'email_legal', 'legal@chapturs.com')}
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
