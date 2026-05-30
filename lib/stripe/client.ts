import Stripe from 'stripe';
import type { PlanId } from '@/lib/plans';

// Lazy singleton — instantiate on first use (NOT at module load), so the build
// worker doesn't crash when env isn't present during page-data collection.
let _stripe: Stripe | null = null;
export function getStripe(): Stripe {
  if (!_stripe) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error('STRIPE_SECRET_KEY not set');
    _stripe = new Stripe(key);
  }
  return _stripe;
}

export type BillingPeriod = 'monthly' | 'yearly';

// Map (plan, period) -> Stripe price id (server-side env).
export function priceIdFor(plan: PlanId, period: BillingPeriod): string | null {
  const map: Record<string, string | undefined> = {
    'starter:monthly': process.env.STRIPE_PRICE_STARTER_MONTHLY,
    'starter:yearly': process.env.STRIPE_PRICE_STARTER_YEARLY,
    'pro:monthly': process.env.STRIPE_PRICE_PRO_MONTHLY,
    'pro:yearly': process.env.STRIPE_PRICE_PRO_YEARLY,
  };
  return map[`${plan}:${period}`] ?? null;
}

// Reverse lookup: price id -> plan (for webhook handling).
export function planForPriceId(priceId: string): PlanId | null {
  if (
    priceId === process.env.STRIPE_PRICE_STARTER_MONTHLY ||
    priceId === process.env.STRIPE_PRICE_STARTER_YEARLY
  )
    return 'starter';
  if (
    priceId === process.env.STRIPE_PRICE_PRO_MONTHLY ||
    priceId === process.env.STRIPE_PRICE_PRO_YEARLY
  )
    return 'pro';
  return null;
}
