import { NextResponse } from 'next/server'
import { requireRole, toErrorResponse } from '@/lib/auth/account'
import { createStripeCheckoutSession, getStripe } from '@/lib/stripe/stripe'

const MIN_TOPUP_INR = 50
const MAX_TOPUP_INR = 500_000

export async function POST(request: Request) {
  try {
    const { accountId, userId, supabase } = await requireRole('admin')

    const body = (await request.json().catch(() => null)) as { amount?: unknown } | null
    const rawAmount = Number(body?.amount)

    if (!Number.isFinite(rawAmount) || rawAmount < MIN_TOPUP_INR || rawAmount > MAX_TOPUP_INR) {
      return NextResponse.json(
        { error: `Amount must be between ₹${MIN_TOPUP_INR} and ₹${MAX_TOPUP_INR.toLocaleString('en-IN')}.` },
        { status: 400 },
      )
    }

    const stripe = getStripe()
    if (!stripe) {
      return NextResponse.json({ error: 'Stripe is not configured' }, { status: 503 })
    }

    const { data: userData } = await supabase.auth.getUser()
    const originHeader = request.headers.get('origin')
    const originUrl =
      originHeader ||
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      'https://b4u.chat'

    const session = await createStripeCheckoutSession(stripe, {
      accountId,
      userId,
      userEmail: userData?.user?.email ?? null,
      amount: Math.round(rawAmount),
      originUrl,
    })

    return NextResponse.json({
      sessionId: session.id,
      url: session.url,
      publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || null,
    })
  } catch (err) {
    return toErrorResponse(err)
  }
}
