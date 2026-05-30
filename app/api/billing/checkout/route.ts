import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { getStripe, priceIdFor, type BillingPeriod } from '@/lib/stripe/client';

const schema = z.object({
  plan: z.enum(['starter', 'pro']),
  period: z.enum(['monthly', 'yearly']),
});

// POST /api/billing/checkout { plan, period } -> { url } Stripe Checkout link.
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid plan/period' }, { status: 400 });
  }

  const priceId = priceIdFor(parsed.data.plan, parsed.data.period as BillingPeriod);
  if (!priceId) {
    return NextResponse.json({ error: 'Price not configured' }, { status: 500 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;

  // Reuse a stored Stripe customer if present.
  const { data: profile } = await supabase
    .from('profiles')
    .select('stripe_customer_id, email')
    .eq('id', user.id)
    .single();

  try {
    const session = await getStripe().checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      ...(profile?.stripe_customer_id
        ? { customer: profile.stripe_customer_id }
        : { customer_email: profile?.email || user.email || undefined }),
      client_reference_id: user.id, // map the session back to our user
      metadata: { user_id: user.id, plan: parsed.data.plan },
      success_url: `${appUrl}/settings?upgraded=1`,
      cancel_url: `${appUrl}/pricing?canceled=1`,
      allow_promotion_codes: true,
    });
    return NextResponse.json({ url: session.url });
  } catch (err) {
    return NextResponse.json(
      { error: `Checkout failed: ${(err as Error).message}` },
      { status: 502 }
    );
  }
}
