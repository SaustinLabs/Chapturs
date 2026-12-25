/**
 * Revenue-engine integration tests — run against a REAL throwaway Postgres.
 *
 *   DATABASE_URL=postgresql://postgres:testpass@localhost:55432/chapturs_test \
 *     npx tsx --test tests/integration/revenue.test.ts
 *
 * (CI: .github/workflows/integration-tests.yml spins postgres:16 and pushes the
 *  schema with `prisma db push` before running this file.)
 *
 * Why these exist: the existing unit tests mocked ids so that User.id == Author.id,
 * which is never true in production. These tests use real Prisma rows and real
 * ids, and assert on money amounts — the invariant "sum of credits == pool" is
 * checked numerically.
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { prisma } from '../../src/lib/database/PrismaService'
import { settleAdRevenue } from '../../src/lib/revenue/settlement'
import { completeTip } from '../../src/lib/tips'
import { distributePremiumPool } from '../../src/lib/revenue/premiumPool'
import { awardContestPrizes } from '../../src/lib/revenue/contestAward'
import { getAuthorId, isWorkOwner } from '../../src/lib/authz'

const close = (actual: number, expected: number, eps = 1e-6) =>
  assert.ok(Math.abs(actual - expected) < eps, `expected ${expected}, got ${actual}`)

const TABLES = [
  'revenue_splits', 'ad_impressions', 'tips', 'premium_pool_distributions', 'premium_pool_runs',
  'premium_revenue', 'reading_sessions', 'contest_entries', 'contests', 'work_collaborators',
  'fan_translations', 'notifications', 'author_earnings', 'sections', 'works', 'authors', 'users',
]

before(async () => {
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${TABLES.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY CASCADE`
  )
})

after(async () => {
  await prisma.$disconnect()
})

async function mkUser(name: string, opts: { premium?: boolean } = {}) {
  return prisma.user.create({
    data: { email: `${name}@integration.test`, username: name, isPremium: opts.premium ?? false },
  })
}

async function mkAuthor(userId: string) {
  return prisma.author.create({ data: { userId } })
}

async function mkWork(authorId: string, title: string) {
  return prisma.work.create({
    data: {
      title,
      description: 'integration test work',
      authorId,
      formatType: 'novel',
      genres: '[]',
      tags: '[]',
      statistics: '{}',
    },
  })
}

async function mkSection(workId: string, title = 'Chapter 1') {
  return prisma.section.create({
    data: { workId, title, content: '{}' },
  })
}

test('authz: getAuthorId / isWorkOwner resolve Author.id (not User.id)', async () => {
  const user = await mkUser('authz_owner')
  const other = await mkUser('authz_other')
  const author = await mkAuthor(user.id)
  const work = await mkWork(author.id, 'Authz Work')

  assert.equal(await getAuthorId(user.id), author.id)
  assert.equal(await getAuthorId(other.id), null)
  assert.equal(await isWorkOwner(work, user.id), true)
  assert.equal(await isWorkOwner(work, other.id), false)
  assert.equal(await isWorkOwner(work, null), false)
  // The classic bug: comparing Author.id to User.id is false for the real owner.
  assert.notEqual(work.authorId, user.id)
})

test('ad revenue settlement: 70/30 split, collaborator + translator shares, self-view/creator-promo zeroed, idempotent', async () => {
  const owner = await mkUser('rev_owner')
  const partner = await mkUser('rev_partner')
  const ownerAuthor = await mkAuthor(owner.id)
  const work = await mkWork(ownerAuthor.id, 'Settlement Work')
  const section = await mkSection(work.id)

  // partner is an active collaborator with 25% of the creator pool
  await prisma.workCollaborator.create({
    data: {
      workId: work.id,
      userId: partner.id,
      role: 'contributor',
      permissions: '{}',
      invitedBy: owner.id,
      status: 'active',
      revenueShare: 25,
      acceptedAt: new Date(),
    },
  })
  // partner is also the credited French translator
  await prisma.fanTranslation.create({
    data: {
      workId: work.id,
      chapterId: section.id,
      languageCode: 'fr',
      tier: 'TIER_3_PROFESSIONAL',
      translatorId: partner.id,
      translatedTitle: 'Travail',
      translatedContent: '{}',
      status: 'active',
    },
  })

  const past = new Date(Date.now() - 120_000)
  const mkImp = (data: Partial<{ language: string | null; userId: string | null; adType: string }> = {}) =>
    prisma.adImpression.create({
      data: {
        workId: work.id,
        sectionId: section.id,
        authorId: ownerAuthor.id,
        placement: 'inline',
        adType: data.adType ?? 'platform',
        revenue: 0,
        language: data.language ?? null,
        userId: data.userId ?? null,
        createdAt: past,
      },
    })
  const plain = await mkImp()
  const translated = await mkImp({ language: 'fr' })
  const selfView = await mkImp({ userId: owner.id })
  const promo = await mkImp({ adType: 'creator-promo' })

  const result = await settleAdRevenue({ limit: 100 })
  assert.equal(result.inspected, 4)
  assert.equal(result.settled, 2)
  assert.equal(result.zeroed, 2)
  assert.equal(result.splitRows, 5)
  close(result.grossRevenue, 0.004) // 2 × $2 eCPM / 1000
  close(result.creatorPool, 0.0028) // 70%
  close(result.platformShare, 0.0012) // 30%

  // plain impression: owner 75% of pool, collaborator 25%
  const plainSplits = await prisma.revenueSplit.findMany({ where: { impressionId: plain.id }, orderBy: { role: 'asc' } })
  assert.deepEqual(plainSplits.map((s) => [s.role, s.payeeUserId]), [['collaborator', partner.id], ['owner', owner.id]])
  close(plainSplits.find((s) => s.role === 'collaborator')!.amount, 0.00035)
  close(plainSplits.find((s) => s.role === 'owner')!.amount, 0.00105)

  // translated impression: translator 20% of pool, collaborator 25% of remainder, owner rest
  const frSplits = await prisma.revenueSplit.findMany({ where: { impressionId: translated.id } })
  const fr = Object.fromEntries(frSplits.map((s) => [s.role, s.amount]))
  close(fr.translator, 0.00028)
  close(fr.collaborator, 0.00028)
  close(fr.owner, 0.00084)
  close(fr.translator + fr.collaborator + fr.owner, 0.0014) // == creator pool per impression

  // self-view and creator-promo settle at $0 with no splits
  for (const id of [selfView.id, promo.id]) {
    const imp = await prisma.adImpression.findUnique({ where: { id }, include: { splits: true } })
    assert.equal(imp!.revenue, 0)
    assert.ok(imp!.settledAt)
    assert.equal(imp!.splits.length, 0)
  }

  // wallets: owner got both owner shares; partner was auto-created an Author wallet
  const ownerWallet = await prisma.authorEarnings.findUniqueOrThrow({ where: { authorId: ownerAuthor.id } })
  close(ownerWallet.totalRevenue, 0.00189)
  close(ownerWallet.pendingPayout, 0.00189)
  const partnerAuthorId = await getAuthorId(partner.id)
  assert.ok(partnerAuthorId, 'partner Author row lazily created')
  const partnerWallet = await prisma.authorEarnings.findUniqueOrThrow({ where: { authorId: partnerAuthorId! } })
  close(partnerWallet.totalRevenue, 0.00091) // 0.00035 + 0.00028 + 0.00028
  assert.equal(ownerWallet.totalImpressions, 2)

  // idempotent: nothing left to settle, running again changes nothing
  const again = await settleAdRevenue({ limit: 100 })
  assert.equal(again.inspected, 0)
  const walletAfter = await prisma.authorEarnings.findUniqueOrThrow({ where: { authorId: ownerAuthor.id } })
  close(walletAfter.totalRevenue, 0.00189)
})

test('tips: completeTip credits 95% once, records fee, notifies, is idempotent', async () => {
  const creator = await mkUser('tip_creator')
  const fan = await mkUser('tip_fan')
  const author = await mkAuthor(creator.id)
  const work = await mkWork(author.id, 'Tipped Work')

  const tip = await prisma.tip.create({
    data: {
      fromUserId: fan.id,
      toAuthorId: author.id,
      workId: work.id,
      amount: 5,
      message: 'lovely chapter',
      status: 'pending',
      stripeSessionId: 'cs_test_integration_1',
    },
  })

  const first = await completeTip({ tipId: tip.id, stripeSessionId: 'cs_test_integration_1', amountTotalCents: 500 })
  assert.equal(first.ok, true)
  close(first.credited!, 4.75)

  const stored = await prisma.tip.findUniqueOrThrow({ where: { id: tip.id } })
  assert.equal(stored.status, 'completed')
  close(stored.amount, 5)
  close(stored.platformFee, 0.25)
  close(stored.creatorAmount, 4.75)
  assert.ok(stored.completedAt)

  const wallet = await prisma.authorEarnings.findUniqueOrThrow({ where: { authorId: author.id } })
  close(wallet.tipRevenue, 4.75)
  close(wallet.totalRevenue, 4.75)
  close(wallet.pendingPayout, 4.75)

  const notif = await prisma.notification.findFirst({ where: { userId: creator.id, title: 'New tip received' } })
  assert.ok(notif)
  assert.match(notif!.message, /\$5\.00/)

  // duplicate webhook delivery → no double credit
  const second = await completeTip({ tipId: tip.id, stripeSessionId: 'cs_test_integration_1', amountTotalCents: 500 })
  assert.equal(second.ok, true)
  assert.equal(second.reason, 'already_completed')
  const wallet2 = await prisma.authorEarnings.findUniqueOrThrow({ where: { authorId: author.id } })
  close(wallet2.tipRevenue, 4.75)
  assert.equal(await prisma.notification.count({ where: { userId: creator.id, title: 'New tip received' } }), 1)
})

test('premium pool: 70/30 split pro-rata by premium-subscriber reading time, excludes non-premium, idempotent', async () => {
  const month = '2025-03'
  const reader = await mkUser('prem_reader', { premium: true })
  const freeReader = await mkUser('prem_free', { premium: false })
  const authorAUser = await mkUser('prem_author_a')
  const authorBUser = await mkUser('prem_author_b')
  const authorA = await mkAuthor(authorAUser.id)
  const authorB = await mkAuthor(authorBUser.id)
  const workA = await mkWork(authorA.id, 'Premium A')
  const workB = await mkWork(authorB.id, 'Premium B')

  await prisma.premiumRevenue.createMany({
    data: [
      { stripeInvoiceId: 'in_int_prem_1', amount: 150, periodMonth: month, userId: reader.id },
      { stripeInvoiceId: 'in_int_prem_2', amount: 50, periodMonth: month, userId: reader.id },
    ],
  })
  const mkSession = (userId: string, workId: string, seconds: number) =>
    prisma.readingSession.create({
      data: {
        userId,
        workId,
        sessionStart: new Date('2025-03-10T10:00:00Z'),
        sessionEnd: new Date('2025-03-10T10:00:00Z'),
        durationSeconds: seconds,
        wordsRead: 1000,
        scrollDepth: 0.9,
      },
    })
  await mkSession(reader.id, workA.id, 3600)
  await mkSession(reader.id, workB.id, 1800)
  await mkSession(freeReader.id, workA.id, 7200) // non-premium: must be ignored

  const run = await distributePremiumPool(month)
  assert.equal(run.status, 'distributed')
  assert.equal(run.grossRevenue, 200)
  assert.equal(run.creatorSharePct, 70)
  assert.equal(run.creatorPool, 140)
  assert.equal(run.platformShare, 60)
  assert.equal(run.totalReadingSeconds, 5400)

  const dists = await prisma.premiumPoolDistribution.findMany({ where: { month }, orderBy: { amount: 'desc' } })
  assert.equal(dists.length, 2)
  close(dists[0].amount, 93.33)
  close(dists[1].amount, 46.67)
  close(dists[0].amount + dists[1].amount, 140) // sums exactly to the pool

  const walletA = await prisma.authorEarnings.findUniqueOrThrow({ where: { authorId: authorA.id } })
  const walletB = await prisma.authorEarnings.findUniqueOrThrow({ where: { authorId: authorB.id } })
  close(walletA.premiumRevenue, 93.33)
  close(walletB.premiumRevenue, 46.67)
  assert.equal(await prisma.notification.count({ where: { title: 'Premium pool payout' } }), 2)

  const rerun = await distributePremiumPool(month)
  assert.equal(rerun.status, 'already_distributed')
  const walletA2 = await prisma.authorEarnings.findUniqueOrThrow({ where: { authorId: authorA.id } })
  close(walletA2.premiumRevenue, 93.33)

  await assert.rejects(() => distributePremiumPool('2025-13'))
})

test('contest award: ad-revenue pooling once, prizeSplit math, wallet credits, idempotent re-award', async () => {
  const admin = await mkUser('contest_admin')
  const ownerUser = await mkUser('contest_owner')
  const entrantUser = await mkUser('contest_entrant')
  const ownerAuthor = await mkAuthor(ownerUser.id)
  const entrantAuthor = await mkAuthor(entrantUser.id)
  const workA = await mkWork(ownerAuthor.id, 'Contest Entry A')
  const workB = await mkWork(entrantAuthor.id, 'Contest Entry B')
  const sectionA = await mkSection(workA.id)
  const sectionB = await mkSection(workB.id)

  const now = Date.now()
  const contest = await prisma.contest.create({
    data: {
      title: 'Integration Contest',
      description: 'test',
      rules: 'test',
      startDate: new Date(now - 3 * 3600_000),
      endDate: new Date(now + 7 * 86400_000),
      submissionDeadline: new Date(now + 6 * 86400_000),
      status: 'active',
      prizePool: 100,
      prizeSplit: JSON.stringify([{ place: 1, percent: 60 }, { place: 2, percent: 40 }]),
      judges: '[]',
      createdBy: admin.id,
      adRevenueShare: 10,
    },
  })
  const entryA = await prisma.contestEntry.create({ data: { contestId: contest.id, workId: workA.id, userId: ownerUser.id } })
  const entryB = await prisma.contestEntry.create({ data: { contestId: contest.id, workId: workB.id, userId: entrantUser.id } })

  // $25 settled ad revenue on entry A inside the contest window → 10% = $2.50 pooled
  await prisma.adImpression.create({
    data: {
      workId: workA.id,
      sectionId: sectionA.id,
      authorId: ownerAuthor.id,
      placement: 'inline',
      adType: 'platform',
      revenue: 25,
      settledAt: new Date(),
      createdAt: new Date(now - 3600_000),
    },
  })
  // an impression outside the window must not count
  await prisma.adImpression.create({
    data: {
      workId: workA.id,
      sectionId: sectionA.id,
      authorId: ownerAuthor.id,
      placement: 'inline',
      adType: 'platform',
      revenue: 999,
      settledAt: new Date(),
      createdAt: new Date(now - 30 * 3600_000),
    },
  })
  // settled ad revenue on entry B also pools
  await prisma.adImpression.create({
    data: {
      workId: workB.id,
      sectionId: sectionB.id,
      authorId: entrantAuthor.id,
      placement: 'inline',
      adType: 'platform',
      revenue: 60,
      settledAt: new Date(),
      createdAt: new Date(now - 3600_000),
    },
  })
  // base = 25 + 60 = 85 → funded = 8.50 → poolTotal = 108.50

  // validation errors
  const badEntry = await awardContestPrizes(contest.id, [{ entryId: 'nope', placement: 1 }])
  assert.equal(badEntry.ok, false)
  if (!badEntry.ok) assert.equal(badEntry.status, 400)
  const badPlace = await awardContestPrizes(contest.id, [{ entryId: entryA.id, placement: 0 }])
  assert.equal(badPlace.ok, false)

  const outcome = await awardContestPrizes(contest.id, [
    { entryId: entryA.id, placement: 1, score: 9.5 },
    { entryId: entryB.id, placement: 2 },
  ])
  assert.equal(outcome.ok, true)
  if (!outcome.ok) return
  assert.equal(outcome.poolTotal, 108.5)
  close(outcome.totalAwarded, 108.5)
  const byEntry = Object.fromEntries(outcome.awarded.map((a) => [a.entryId, a]))
  close(byEntry[entryA.id].prize, 65.1) // 60% of 108.5
  close(byEntry[entryB.id].prize, 43.4) // 40% of 108.5
  assert.equal(outcome.contestStatus, 'completed')

  const storedContest = await prisma.contest.findUniqueOrThrow({ where: { id: contest.id } })
  assert.equal(storedContest.status, 'completed')
  close(storedContest.adRevenueFunded, 8.5)
  close(storedContest.prizePool, 108.5)

  const storedA = await prisma.contestEntry.findUniqueOrThrow({ where: { id: entryA.id } })
  assert.equal(storedA.paidOut, true)
  assert.equal(storedA.placement, 1)
  assert.equal(storedA.score, 9.5)
  close(storedA.prizeAmount!, 65.1)

  const walletA = await prisma.authorEarnings.findUniqueOrThrow({ where: { authorId: ownerAuthor.id } })
  const walletB = await prisma.authorEarnings.findUniqueOrThrow({ where: { authorId: entrantAuthor.id } })
  close(walletA.contestRevenue, 65.1)
  close(walletB.contestRevenue, 43.4)
  assert.equal(await prisma.notification.count({ where: { title: 'Contest prize awarded' } }), 2)

  // re-award is a no-op: no double credit, no second funding
  const again = await awardContestPrizes(contest.id, [
    { entryId: entryA.id, placement: 1 },
    { entryId: entryB.id, placement: 2 },
  ])
  assert.equal(again.ok, true)
  if (again.ok) assert.equal(again.awarded.length, 0)
  const walletA2 = await prisma.authorEarnings.findUniqueOrThrow({ where: { authorId: ownerAuthor.id } })
  close(walletA2.contestRevenue, 65.1)
  const contestAfter = await prisma.contest.findUniqueOrThrow({ where: { id: contest.id } })
  close(contestAfter.adRevenueFunded, 8.5)
})
