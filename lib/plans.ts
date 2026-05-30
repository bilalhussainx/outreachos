// Plans + credits model. Credits are spent on metered actions that cost us money
// (Explorium enrichment, AI drafts). Sends are gated by plan limits, not credits.
// Yearly = ~2 months free. One-time credit packs top up any plan.

export type PlanId = 'free' | 'starter' | 'pro';

export interface Plan {
  id: PlanId;
  name: string;
  tagline: string;
  priceMonthly: number; // USD/mo
  priceYearly: number; // USD/yr (effective)
  monthlyCredits: number; // enrichment + AI draft credits granted each period
  limits: {
    campaigns: number | 'unlimited';
    leads: number | 'unlimited';
    connectedAccounts: number;
    dailyConnections: number;
    dailyMessages: number;
    aiDrafts: boolean;
    mcpAccess: boolean;
  };
  highlights: string[];
}

export const PLANS: Plan[] = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'Try the full loop',
    priceMonthly: 0,
    priceYearly: 0,
    monthlyCredits: 50, // enough to enrich/draft for a small test batch
    limits: {
      campaigns: 1,
      leads: 100,
      connectedAccounts: 1,
      dailyConnections: 10,
      dailyMessages: 20,
      aiDrafts: true, // limited by credits
      mcpAccess: false,
    },
    highlights: [
      '1 campaign',
      '100 leads',
      '50 credits/mo (enrichment + AI drafts)',
      '10 connections / 20 messages per day',
      'Smart Inbox',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    tagline: 'For solo operators',
    priceMonthly: 29,
    priceYearly: 290, // 2 months free
    monthlyCredits: 1000,
    limits: {
      campaigns: 5,
      leads: 2500,
      connectedAccounts: 2,
      dailyConnections: 25,
      dailyMessages: 60,
      aiDrafts: true,
      mcpAccess: true,
    },
    highlights: [
      '5 campaigns',
      '2,500 leads',
      '1,000 credits/mo',
      '25 connections / 60 messages per day',
      'AI reply drafts + templates',
      'API + MCP access',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'For agencies & power users',
    priceMonthly: 69,
    priceYearly: 690,
    monthlyCredits: 4000,
    limits: {
      campaigns: 'unlimited',
      leads: 'unlimited',
      connectedAccounts: 10,
      dailyConnections: 50,
      dailyMessages: 150,
      aiDrafts: true,
      mcpAccess: true,
    },
    highlights: [
      'Unlimited campaigns & leads',
      '4,000 credits/mo',
      '50 connections / 150 messages per day (safe ceiling)',
      '10 connected accounts',
      'Priority AI model option',
      'API + MCP access',
    ],
  },
];

// One-time credit packs (top-ups), priced to undercut Vibe/Explorium's repackaged
// rate while staying profitable. Credits never expire within 12 months.
export interface CreditPack {
  id: string;
  credits: number;
  price: number;
}
export const CREDIT_PACKS: CreditPack[] = [
  { id: 'pack_500', credits: 500, price: 9 },
  { id: 'pack_2000', credits: 2000, price: 29 },
  { id: 'pack_6000', credits: 6000, price: 79 },
];

export function getPlan(id: PlanId): Plan {
  return PLANS.find((p) => p.id === id) ?? PLANS[0];
}

export function yearlyMonthly(plan: Plan): number {
  return plan.priceYearly === 0 ? 0 : Math.round((plan.priceYearly / 12) * 100) / 100;
}
