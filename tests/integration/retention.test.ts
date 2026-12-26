import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { NextRequest } from 'next/server'
import { prisma } from '../../src/lib/database/PrismaService'

// Loaded dynamically so CRON_SECRET is set before the route module captures it.
let retention: (req: NextRequest) => Promise<Response>

// Retention job: rolls raw event rows into daily aggregates, then deletes the
// raw rows — while RevenueSplit (money ledger) survives via ON DELETE SET NULL.
const DAY = 86400000
const oldDate = new Date(Date.now() - 120 * DAY)
const newDate = new Date(Date.now() - 10 * DAY)
const SECRET = 'retention-test-secret'

let userId = ''
let authorId = ''
let workId = ''
let sectionId = ''

function call(qs: string) {
  return retention(
    new NextRequest(`http://localhost/api/cron/retention${qs}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${SECRET}` },
    })
  )
}

before(async () => {
  process.env.CRON_SECRET = SECRET
  retention = (await import('../../src/app/api/cron/retention/route')).POST
  const user = await prisma.user.create({
    data: { email: `ret-${Date.now()}@test.local`, username: `ret${Date.now()}` },
  })
  userId = user.id
  const author = await prisma.author.create({ data: { userId } })
  authorId = author.id
  const work = await prisma.work.create({
    data: {
      title: 'Retention Test Work',
      description: 'x',
      authorId,
      formatType: 'novel',
      genres: '[]',
      tags: '[]',
      statistics: '{}',
    },
  })
  workId = work.id
  const section = await prisma.section.create({
    data: { workId, title: 'Ch1', content: '[]' },
  })
  sectionId = section.id
})

after(async () => {
  await prisma.revenueSplit.deleteMany({ where: { payeeUserId: userId } })
  await prisma.adDailyRollup.deleteMany({ where: { workId } })
  await prisma.readingDailyRollup.deleteMany({ where: { workId } })
  await prisma.adImpression.deleteMany({ where: { workId } })
  await prisma.readingSession.deleteMany({ where: { workId } })
  await prisma.section.deleteMany({ where: { id: sectionId } })
  await prisma.work.deleteMany({ where: { id: workId } })
  await prisma.author.deleteMany({ where: { id: authorId } })
  await prisma.user.deleteMany({ where: { id: userId } })
  await prisma.$disconnect()
})

test('retention rolls up old events, prunes raw rows, keeps the money ledger', async () => {
  const imp1 = await prisma.adImpression.create({
    data: { userId, authorId, workId, sectionId, placement: 'inline', adType: 'platform', revenue: 2.0, language: 'es', settledAt: oldDate, createdAt: oldDate, clicked: true },
  })
  await prisma.adImpression.create({
    data: { userId, authorId, workId, sectionId, placement: 'inline', adType: 'platform', revenue: 1.0, language: null, settledAt: oldDate, createdAt: oldDate },
  })
  await prisma.adImpression.create({
    data: { userId, authorId, workId, sectionId, placement: 'inline', adType: 'platform', revenue: 5.0, language: 'en', settledAt: newDate, createdAt: newDate },
  })
  const split = await prisma.revenueSplit.create({
    data: { impressionId: imp1.id, workId, sectionId, payeeUserId: userId, payeeAuthorId: authorId, role: 'owner', sharePct: 70, amount: 1.4 },
  })
  await prisma.readingSession.createMany({
    data: [
      { userId, workId, sectionId, sessionStart: oldDate, durationSeconds: 600, wordsRead: 1000 },
      { userId, workId, sectionId, sessionStart: new Date(oldDate.getTime() + 3600000), durationSeconds: 300, wordsRead: 500 },
      { userId, workId, sectionId, sessionStart: newDate, durationSeconds: 120, wordsRead: 200 },
    ],
  })

  const dry = await ((await call('?dryRun=1')) as any).json()
  assert.equal(dry.adImpressions.rowsOld, 2)
  assert.equal(dry.readingSessions.rowsOld, 2)

  const run = await ((await call('')) as any).json()
  assert.equal(run.adImpressions.deleted, 2)
  assert.equal(run.adImpressions.days, 1)
  assert.equal(run.readingSessions.deleted, 2)
  assert.equal(run.readingSessions.days, 1)

  const rollups = await prisma.adDailyRollup.findMany({ where: { workId }, orderBy: { language: 'asc' } })
  const es = rollups.find((r) => r.language === 'es')!
  assert.equal(es.impressions, 1)
  assert.equal(es.clicks, 1)
  assert.ok(Math.abs(es.revenue - 2.0) < 1e-9)
  const en = rollups.find((r) => r.language === 'en' && r.revenue === 1.0)!
  assert.equal(en.impressions, 1)
  assert.equal(en.clicks, 0)

  const rroll = await prisma.readingDailyRollup.findMany({ where: { workId } })
  assert.equal(rroll.length, 1)
  assert.equal(rroll[0].sessions, 2)
  assert.equal(rroll[0].durationSeconds, 900)
  assert.equal(rroll[0].wordsRead, 1500)

  assert.equal(await prisma.adImpression.count({ where: { workId } }), 1) // recent row kept
  assert.equal(await prisma.readingSession.count({ where: { workId } }), 1)

  const splitAfter = await prisma.revenueSplit.findUnique({ where: { id: split.id } })
  assert.ok(splitAfter, 'revenue split must survive impression pruning')
  assert.equal(splitAfter!.impressionId, null)
  assert.ok(Math.abs(splitAfter!.amount - 1.4) < 1e-9)

  const again = await ((await call('')) as any).json()
  assert.equal(again.adImpressions.deleted, 0)
  assert.equal(again.readingSessions.deleted, 0)
})
