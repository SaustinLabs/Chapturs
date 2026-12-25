/**
 * Reader tips / donations — server helpers.
 *
 * Flow:
 *   1. POST /api/tips/checkout creates a pending Tip row + a Stripe Checkout
 *      session (mode=payment, metadata.type='tip', metadata.tipId).
 *   2. Stripe webhook (checkout.session.completed) calls completeTip() which
 *      marks the Tip completed and credits the creator's AuthorEarnings:
 *        creatorAmount = amount - platformFee   (95/5 by default)
 *        tipRevenue / totalRevenue / pendingPayout += creatorAmount
 *      and drops an in-app notification for the creator.
 *   3. completeTip() is idempotent: a Tip already 'completed' is a no-op.
 */

import { prisma } from '@/lib/database/PrismaService'
import { getTipPlatformFeePct } from '@/lib/settings'

const round2 = (n: number) => Math.round(n * 100) / 100

export async function completeTip(params: {
  tipId: string
  stripeSessionId?: string
  amountTotalCents?: number | null
}): Promise<{ ok: boolean; credited?: number; reason?: string }> {
  const { tipId, stripeSessionId, amountTotalCents } = params

  const tip = await prisma.tip.findUnique({
    where: { id: tipId },
    select: {
      id: true,
      status: true,
      toAuthorId: true,
      fromUserId: true,
      workId: true,
      message: true,
      amount: true,
      author: { select: { userId: true } },
      work: { select: { title: true } },
      fromUser: { select: { username: true, displayName: true } },
    },
  })
  if (!tip) return { ok: false, reason: 'tip_not_found' }
  if (tip.status === 'completed') return { ok: true, credited: 0, reason: 'already_completed' }

  // Prefer the amount Stripe actually charged; fall back to the amount the
  // checkout session was created with.
  const amount =
    typeof amountTotalCents === 'number' && amountTotalCents > 0
      ? round2(amountTotalCents / 100)
      : round2(Number(tip.amount) || 0)
  if (amount <= 0) return { ok: false, reason: 'zero_amount' }

  const feePct = await getTipPlatformFeePct()
  const platformFee = round2(amount * (feePct / 100))
  const creatorAmount = round2(amount - platformFee)

  await prisma.$transaction(async (tx) => {
    // Claim the tip atomically so a duplicate webhook can't double-credit.
    const claimed = await tx.tip.updateMany({
      where: { id: tip.id, status: { not: 'completed' } },
      data: {
        status: 'completed',
        completedAt: new Date(),
        amount,
        platformFee,
        creatorAmount,
        ...(stripeSessionId ? { stripeSessionId } : {}),
      },
    })
    if (claimed.count === 0) return

    await tx.authorEarnings.upsert({
      where: { authorId: tip.toAuthorId },
      update: {
        tipRevenue: { increment: creatorAmount },
        totalRevenue: { increment: creatorAmount },
        pendingPayout: { increment: creatorAmount },
        lastCalculatedAt: new Date(),
      },
      create: {
        authorId: tip.toAuthorId,
        tipRevenue: creatorAmount,
        totalRevenue: creatorAmount,
        pendingPayout: creatorAmount,
        lastCalculatedAt: new Date(),
      },
    })

    if (tip.author?.userId) {
      const sender =
        tip.fromUser?.displayName || tip.fromUser?.username || 'A reader'
      const where = tip.work?.title ? ` on "${tip.work.title}"` : ''
      const note = tip.message ? ` — "${tip.message.slice(0, 140)}"` : ''
      await tx.notification.create({
        data: {
          userId: tip.author.userId,
          type: 'new_subscriber',
          title: 'New tip received',
          message: `${sender} tipped you $${amount.toFixed(2)}${where}${note}`,
          url: '/creator/monetization',
        },
      })
    }
  })

  return { ok: true, credited: creatorAmount }
}
