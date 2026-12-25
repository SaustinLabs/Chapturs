export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { prisma } from '@/lib/database/PrismaService'
import { logMonetizationError, logMonetizationInfo, logMonetizationWarn } from '@/lib/observability/monetization-logger'
import { completeTip } from '@/lib/tips'

export async function POST(req: NextRequest) {
  const sig = req.headers.get('stripe-signature')
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

  if (!sig || !webhookSecret || !process.env.STRIPE_SECRET_KEY) {
    logMonetizationError('stripe_webhook_misconfigured')
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 400 })
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
  const body = await req.text()

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret)
  } catch (err) {
    logMonetizationWarn('stripe_webhook_invalid_signature', {
      error: err instanceof Error ? err.message : 'Invalid signature',
    })
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  // Idempotency guard: Stripe can retry the same event multiple times.
  const existing = await prisma.stripeEventLog.findUnique({
    where: { eventId: event.id },
    select: { id: true },
  })
  if (existing) {
    logMonetizationInfo('stripe_webhook_duplicate_skipped', { eventId: event.id, eventType: event.type })
    return NextResponse.json({ received: true, duplicate: true })
  }

  let logId: string | null = null
  try {
    const log = await prisma.stripeEventLog.create({
      data: {
        eventId: event.id,
        eventType: event.type,
        status: 'running',
      },
      select: { id: true },
    })
    logId = log.id
  } catch (error) {
    // Race condition fallback: duplicate insert from parallel retry.
    const duplicate = await prisma.stripeEventLog.findUnique({
      where: { eventId: event.id },
      select: { id: true },
    })
    if (duplicate) {
      logMonetizationInfo('stripe_webhook_duplicate_race_skipped', {
        eventId: event.id,
        eventType: event.type,
      })
      return NextResponse.json({ received: true, duplicate: true })
    }
    logMonetizationError('stripe_webhook_event_log_create_failed', {
      eventId: event.id,
      eventType: event.type,
      error: error instanceof Error ? error.message : 'Unknown log create failure',
    })
    return NextResponse.json({ error: 'Webhook event logging failed' }, { status: 500 })
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session
        // Reader tip / donation checkout — credit the creator (95/5 by default).
        if (session.metadata?.type === 'tip' && session.metadata?.tipId) {
          const result = await completeTip({
            tipId: session.metadata.tipId,
            stripeSessionId: session.id,
            amountTotalCents: typeof session.amount_total === 'number' ? session.amount_total : null,
          })
          if (!result.ok) {
            logMonetizationWarn('stripe_tip_completion_failed', {
              eventId: event.id,
              tipId: session.metadata.tipId,
              reason: result.reason,
            })
          } else {
            logMonetizationInfo('stripe_tip_completed', {
              eventId: event.id,
              tipId: session.metadata.tipId,
              credited: result.credited,
            })
          }
          break
        }
        const userId = session.metadata?.userId
        if (userId && session.subscription) {
          await prisma.user.update({
            where: { id: userId },
            data: {
              isPremium: true,
              stripeCustomerId: session.customer as string,
              stripeSubscriptionId: session.subscription as string,
            },
          })
        }
        break
      }

      case 'invoice.payment_succeeded':
      case 'invoice.paid': {
        // Record Premium subscription revenue so the monthly creator pool can be
        // distributed by reading time (src/lib/revenue/premiumPool.ts).
        const invoice = event.data.object as Stripe.Invoice & {
          subscription?: string
          parent?: { subscription_details?: { subscription?: string } }
        }
        const subId = invoice.subscription || invoice.parent?.subscription_details?.subscription || null
        const amountPaid = typeof invoice.amount_paid === 'number' ? invoice.amount_paid : 0
        if (invoice.id && amountPaid > 0) {
          let userId: string | null = null
          if (subId) {
            const subUser = await prisma.user.findFirst({
              where: { stripeSubscriptionId: subId as string },
              select: { id: true },
            })
            userId = subUser?.id ?? null
          }
          const paidAtRaw = (invoice as any).status_transitions?.paid_at
          const paidAt = paidAtRaw
            ? new Date(paidAtRaw * 1000)
            : new Date(((event as any).created || Math.floor(Date.now() / 1000)) * 1000)
          const periodMonth = paidAt.toISOString().slice(0, 7)
          await prisma.premiumRevenue.upsert({
            where: { stripeInvoiceId: invoice.id },
            update: {},
            create: {
              stripeInvoiceId: invoice.id,
              amount: Math.round(amountPaid) / 100,
              currency: invoice.currency || 'usd',
              periodMonth,
              userId,
            },
          })
          logMonetizationInfo('premium_revenue_recorded', {
            eventId: event.id,
            invoiceId: invoice.id,
            amount: amountPaid / 100,
            month: periodMonth,
          })
        }
        break
      }

      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription
        await prisma.user.updateMany({
          where: { stripeSubscriptionId: sub.id },
          data: { isPremium: false, stripeSubscriptionId: null },
        })
        break
      }

      case 'customer.subscription.updated': {
        const sub = event.data.object as Stripe.Subscription
        const premiumStatuses = new Set(['active', 'trialing'])
        await prisma.user.updateMany({
          where: { stripeSubscriptionId: sub.id },
          data: { isPremium: premiumStatuses.has(sub.status) },
        })
        break
      }

      case 'invoice.payment_failed': {
        // stripe v19: `subscription` moved to `parent.subscription_details.subscription`
        const invoice = event.data.object as Stripe.Invoice & { subscription?: string }
        if (invoice.subscription) {
          await prisma.user.updateMany({
            where: { stripeSubscriptionId: invoice.subscription as string },
            data: { isPremium: false },
          })
        }
        break
      }
    }

    if (logId) {
      await prisma.stripeEventLog.update({
        where: { id: logId },
        data: {
          status: 'completed',
          processedAt: new Date(),
        },
      })
    }
    logMonetizationInfo('stripe_webhook_processed', { eventId: event.id, eventType: event.type })
  } catch (error) {
    if (logId) {
      await prisma.stripeEventLog.update({
        where: { id: logId },
        data: {
          status: 'failed',
          processedAt: new Date(),
          errorMessage: error instanceof Error ? error.message : 'Unknown webhook error',
        },
      })
    }
    logMonetizationError('stripe_webhook_handler_failed', {
      eventId: event.id,
      eventType: event.type,
      error: error instanceof Error ? error.message : 'Unknown webhook error',
    })
    return NextResponse.json({ error: 'Webhook handler failed' }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}
