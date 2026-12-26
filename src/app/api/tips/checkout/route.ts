export const runtime = 'nodejs'

import crypto from 'crypto'
import { penNameOf } from '@/lib/penName'
import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'
import {
  getTipsEnabled,
  getTipMinUsd,
  getTipMaxUsd,
} from '@/lib/settings'
import { getClientIp, hashIp, bumpWindow } from '@/lib/analytics/viewGuard'

const BASE_URL = process.env.AUTH_URL || process.env.NEXTAUTH_URL || 'https://chapturs.com'

/**
 * POST /api/tips/checkout
 * Body: { authorId?: string, workId?: string, amount: number, message?: string }
 * Creates a pending Tip + a Stripe Checkout session (mode=payment) and returns
 * the checkout URL. The webhook credits the creator once Stripe confirms payment.
 * Guests may tip (fromUserId stays null).
 */
export async function POST(request: NextRequest) {
  try {
    if (!(await getTipsEnabled())) {
      return NextResponse.json({ error: 'Tips are currently disabled' }, { status: 503 })
    }
    if (!process.env.STRIPE_SECRET_KEY) {
      return NextResponse.json({ error: 'Tips are not configured yet (Stripe missing)' }, { status: 503 })
    }

    // Coarse IP burst guard — tipping is a checkout create, not a hot path.
    const ipHash = hashIp(getClientIp(request))
    const burst = await bumpWindow(`tip:burst:${ipHash}`, 60)
    if (burst > 10) {
      return NextResponse.json({ error: 'Too many attempts, try again in a minute' }, { status: 429 })
    }

    const session = await auth()
    const fromUserId = session?.user?.id ?? null

    const body = await request.json().catch(() => ({}))
    const workId = typeof body?.workId === 'string' && body.workId ? body.workId : null
    let authorId = typeof body?.authorId === 'string' && body.authorId ? body.authorId : null
    const rawAmount = Number(body?.amount)
    const messageRaw = typeof body?.message === 'string' ? body.message.trim().slice(0, 280) : ''

    const [minUsd, maxUsd] = await Promise.all([getTipMinUsd(), getTipMaxUsd()])
    if (!Number.isFinite(rawAmount) || rawAmount < minUsd || rawAmount > maxUsd) {
      return NextResponse.json(
        { error: `Tip amount must be between $${minUsd.toFixed(2)} and $${maxUsd.toFixed(2)}` },
        { status: 400 }
      )
    }
    const amount = Math.round(rawAmount * 100) / 100

    // Resolve the payee from the DB (work's author wins over a client-supplied authorId).
    let author: { id: string; userId: string; user: { username: string; displayName: string | null } } | null = null
    let workTitle: string | null = null
    if (workId) {
      const work = await prisma.work.findUnique({
        where: { id: workId },
        select: {
          title: true,
          author: { select: { id: true, userId: true, user: { select: { username: true, displayName: true } } } },
        },
      })
      if (!work?.author) {
        return NextResponse.json({ error: 'Work not found' }, { status: 404 })
      }
      author = work.author
      workTitle = work.title
    } else if (authorId) {
      // Callers pass either the Author profile id or the User id — resolve both.
      author =
        (await prisma.author.findUnique({
          where: { id: authorId },
          select: { id: true, userId: true, user: { select: { username: true, displayName: true } } },
        })) ||
        (await prisma.author.findUnique({
          where: { userId: authorId },
          select: { id: true, userId: true, user: { select: { username: true, displayName: true } } },
        }))
      if (!author) {
        return NextResponse.json({ error: 'Creator not found' }, { status: 404 })
      }
    } else {
      return NextResponse.json({ error: 'authorId or workId is required' }, { status: 400 })
    }

    if (fromUserId && fromUserId === author.userId) {
      return NextResponse.json({ error: "You can't tip yourself" }, { status: 400 })
    }

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)

    // Create the pending Tip first so the webhook has an id to settle.
    const placeholderSessionId = `pending_${crypto.randomUUID()}`
    const tip = await prisma.tip.create({
      data: {
        fromUserId,
        toAuthorId: author.id,
        workId,
        amount,
        message: messageRaw || null,
        status: 'pending',
        stripeSessionId: placeholderSessionId,
      },
      select: { id: true },
    })

    const authorName = penNameOf(author, author.user.username || 'a creator')
    const productName = workTitle ? `Tip for ${authorName} — ${workTitle}` : `Tip for ${authorName}`
    const returnPath = workId ? `/story/${workId}` : `/profile/${author.user.username}`

    const checkout = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: { name: productName.slice(0, 120) },
            unit_amount: Math.round(amount * 100),
          },
          quantity: 1,
        },
      ],
      ...(session?.user?.email ? { customer_email: session.user.email } : {}),
      success_url: `${BASE_URL}${returnPath}?tip=success`,
      cancel_url: `${BASE_URL}${returnPath}?tip=canceled`,
      metadata: {
        type: 'tip',
        tipId: tip.id,
        authorId: author.id,
        fromUserId: fromUserId || '',
        workId: workId || '',
      },
    })

    if (!checkout.url) {
      await prisma.tip.update({ where: { id: tip.id }, data: { status: 'failed' } }).catch(() => {})
      return NextResponse.json({ error: 'Stripe did not return a checkout URL' }, { status: 500 })
    }

    await prisma.tip.update({
      where: { id: tip.id },
      data: { stripeSessionId: checkout.id },
    })

    return NextResponse.json({ success: true, url: checkout.url, tipId: tip.id })
  } catch (error) {
    console.error('[tips/checkout] error:', error)
    return NextResponse.json({ error: 'Failed to start tip checkout' }, { status: 500 })
  }
}
