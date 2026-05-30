import { NextResponse, type NextRequest } from 'next/server';
import { getStripe, planForPriceId } from '@/lib/stripe/client';
import { createServiceClient } from '@/lib/supabase/server';
import type { Plan } from '@/types/database';
import type Stripe from 'stripe';

// Stripe webhook. Verifies signature, then syncs the user's plan on
// subscription lifecycle events. Service-role client (no user session).
export async function POST(req: NextRequest) {
  const sig = req.headers.get('stripe-signature');
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!sig || !secret) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
  }

  const body = await req.text(); // raw body required for signature verification
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(body, sig, secret);
  } catch (err) {
    return NextResponse.json(
      { error: `Signature verification failed: ${(err as Error).message}` },
      { status: 400 }
    );
  }

  const supabase = createServiceClient();

  async function setPlan(
    userId: string,
    plan: string,
    customerId?: string | null,
    subId?: string | null
  ) {
    await supabase
      .from('profiles')
      .update({
        plan: plan as Plan,
        ...(customerId ? { stripe_customer_id: customerId } : {}),
        ...(subId ? { stripe_subscription_id: subId } : {}),
      })
      .eq('id', userId);
  }

  try {
    if (event.type === 'checkout.session.completed') {
      const s = event.data.object as Stripe.Checkout.Session;
      const userId = (s.client_reference_id || s.metadata?.user_id) as string | undefined;
      const plan = s.metadata?.plan as string | undefined;
      if (userId && plan) {
        await setPlan(
          userId,
          plan,
          typeof s.customer === 'string' ? s.customer : null,
          typeof s.subscription === 'string' ? s.subscription : null
        );
      }
    } else if (
      event.type === 'customer.subscription.updated' ||
      event.type === 'customer.subscription.deleted'
    ) {
      const sub = event.data.object as Stripe.Subscription;
      const priceId = sub.items.data[0]?.price.id;
      const plan =
        event.type === 'customer.subscription.deleted'
          ? 'free'
          : (priceId && planForPriceId(priceId)) || null;
      const customerId = typeof sub.customer === 'string' ? sub.customer : null;
      if (plan && customerId) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('id')
          .eq('stripe_customer_id', customerId)
          .maybeSingle();
        if (prof) await setPlan(prof.id, plan, customerId, sub.id);
      }
    }
  } catch (err) {
    console.error('stripe webhook handler error:', (err as Error).message);
  }

  return NextResponse.json({ received: true });
}
