import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { prisma } from '../../src/lib/database/PrismaService'
import {
  limitsFromWorld,
  validateWorldChapterLength,
  validateWorldWeeklyQuota,
  validateWorldWorkAttachment,
  getWorldRole,
} from '../../src/lib/living-world/limits'

const DAY = 86400000

let founderId = ''
let writerId = ''
let writerAuthorId = ''
let worldId = ''
let work1Id = ''
let work2Id = ''
let oldSectionId = ''

before(async () => {
  const stamp = Date.now()
  const founder = await prisma.user.create({
    data: { email: `lw-founder-${stamp}@test.local`, username: `lwfounder${stamp}` },
  })
  founderId = founder.id
  const writer = await prisma.user.create({
    data: { email: `lw-writer-${stamp}@test.local`, username: `lwwriter${stamp}` },
  })
  writerId = writer.id
  const author = await prisma.author.create({ data: { userId: writerId } })
  writerAuthorId = author.id

  const world = await prisma.livingWorld.create({
    data: { slug: `lw-test-${stamp}`, title: 'LW Test World', founderId },
  })
  worldId = world.id

  const base = {
    description: 'x',
    authorId: writerAuthorId,
    formatType: 'novel',
    genres: '[]',
    tags: '[]',
    statistics: '{}',
  }
  const w1 = await prisma.work.create({ data: { ...base, title: 'LW Work 1' } })
  const w2 = await prisma.work.create({ data: { ...base, title: 'LW Work 2' } })
  work1Id = w1.id
  work2Id = w2.id

  const inner = await prisma.section.create({
    data: {
      workId: work1Id,
      title: 'Ch1',
      content: '[]',
      status: 'published',
      publishedAt: new Date(Date.now() - 2 * DAY),
    },
  })
  oldSectionId = inner.id
})

after(async () => {
  await prisma.worldJoinRequest.deleteMany({ where: { worldId } })
  await prisma.section.deleteMany({ where: { workId: { in: [work1Id, work2Id] } } })
  await prisma.work.deleteMany({ where: { id: { in: [work1Id, work2Id] } } })
  await prisma.worldCouncilMember.deleteMany({ where: { worldId } })
  await prisma.livingWorld.deleteMany({ where: { id: worldId } })
  await prisma.author.deleteMany({ where: { id: writerAuthorId } })
  await prisma.user.deleteMany({ where: { id: { in: [founderId, writerId] } } })
  await prisma.$disconnect()
})

test('chapter length guard enforces min and max characters', () => {
  const limits = limitsFromWorld({ maxChapterChars: 15000, minChapterChars: 1500 })
  const tooLong = validateWorldChapterLength(limits, 15001)
  assert.equal(tooLong.ok, false)
  assert.equal(!tooLong.ok && tooLong.code, 'WORLD_CHAPTER_TOO_LONG')
  const tooShort = validateWorldChapterLength(limits, 1499)
  assert.equal(tooShort.ok, false)
  assert.equal(!tooShort.ok && tooShort.code, 'WORLD_CHAPTER_TOO_SHORT')
  assert.equal(validateWorldChapterLength(limits, 1500).ok, true)
  assert.equal(validateWorldChapterLength(limits, 15000).ok, true)
})

test('weekly quota blocks a second chapter in the trailing 7 days, excluding the current section', async () => {
  await prisma.work.update({ where: { id: work1Id }, data: { livingWorldId: worldId } })
  const limits = limitsFromWorld({ maxChaptersPerWeek: 1 })
  const blocked = await validateWorldWeeklyQuota(worldId, limits, writerId)
  assert.equal(blocked.ok, false)
  assert.equal(!blocked.ok && blocked.code, 'WORLD_WEEKLY_LIMIT')

  // Re-saving the same chapter (excluded) does not consume a fresh slot
  const editing = await validateWorldWeeklyQuota(worldId, limits, writerId, oldSectionId)
  assert.equal(editing.ok, true)

  const relaxed = limitsFromWorld({ maxChaptersPerWeek: 2 })
  assert.equal((await validateWorldWeeklyQuota(worldId, relaxed, writerId, oldSectionId)).ok, true)
  assert.equal((await validateWorldWeeklyQuota(worldId, relaxed, writerId)).ok, true)
})

test('work attachment guard: ownership, foreign world, per-writer cap', async () => {
  const limits = limitsFromWorld({ maxWorksPerWriter: 1 })

  // work1 is already attached to this world → attaching it again is a no-op ok
  assert.equal((await validateWorldWorkAttachment(worldId, limits, writerId, work1Id)).ok, true)

  // work2 is not attached; writer already has 1 work here → cap enforced
  const capped = await validateWorldWorkAttachment(worldId, limits, writerId, work2Id)
  assert.equal(capped.ok, false)
  assert.equal(!capped.ok && capped.code, 'WORLD_WORK_LIMIT')

  // someone else's work cannot be attached
  const notOwned = await validateWorldWorkAttachment(worldId, limits, founderId, work2Id)
  assert.equal(notOwned.ok, false)
  assert.equal(!notOwned.ok && notOwned.code, 'WORK_NOT_OWNED')

  // raising the cap lets it through
  const roomy = limitsFromWorld({ maxWorksPerWriter: 2 })
  assert.equal((await validateWorldWorkAttachment(worldId, roomy, writerId, work2Id)).ok, true)
})

test('world roles: founder is founder, admitted member is contributor, stranger is null', async () => {
  assert.equal(await getWorldRole(worldId, founderId), 'founder')
  assert.equal(await getWorldRole(worldId, writerId), null)
  await prisma.worldCouncilMember.create({ data: { worldId, userId: writerId, role: 'contributor' } })
  assert.equal(await getWorldRole(worldId, writerId), 'contributor')
})

test('world join request can be created and approved (attaches member + work)', async () => {
  await prisma.worldCouncilMember.deleteMany({ where: { worldId } })
  const req = await prisma.worldJoinRequest.create({
    data: { worldId, userId: writerId, workId: work2Id, message: 'Let me in' },
    select: { id: true, status: true },
  })
  assert.equal(req.status, 'pending')
  // approval sets member + attaches work (mirrors the PATCH route)
  await prisma.worldCouncilMember.upsert({
    where: { worldId_userId: { worldId, userId: writerId } },
    create: { worldId, userId: writerId, role: 'contributor' },
    update: { role: 'contributor' },
  })
  await prisma.work.update({ where: { id: work2Id }, data: { livingWorldId: worldId } })
  await prisma.worldJoinRequest.update({
    where: { id: req.id },
    data: { status: 'approved', reviewedById: founderId, reviewedAt: new Date() },
  })
  const after = await prisma.worldJoinRequest.findUnique({ where: { id: req.id }, select: { status: true } })
  assert.equal(after?.status, 'approved')
  const attached = await prisma.work.findUnique({ where: { id: work2Id }, select: { livingWorldId: true } })
  assert.equal(attached?.livingWorldId, worldId)
  assert.equal(await getWorldRole(worldId, writerId), 'contributor')
})
