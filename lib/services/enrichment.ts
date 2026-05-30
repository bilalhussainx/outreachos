import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Lead } from '@/types/database';
import { explorium } from '@/lib/explorium/client';

type DB = SupabaseClient<Database>;

export interface EnrichNeeds {
  linkedin?: boolean;
  email?: boolean;
}

export interface EnrichResult {
  status: 'already-present' | 'cache-hit' | 'enriched' | 'no-prospect-id' | 'unavailable';
  spent: boolean; // whether we spent Explorium credits
  linkedin_url: string | null;
  email: string | null;
}

function getProspectId(lead: Pick<Lead, 'custom_fields'>): string | null {
  const cf = lead.custom_fields as { prospect_id?: string } | null;
  return cf?.prospect_id ?? null;
}

/**
 * Ensure a lead has the contact handle(s) a step needs, spending Explorium
 * credits ONLY when necessary:
 *   1. already on the lead            -> no spend
 *   2. in this user's enrichment_cache -> no spend (never re-pay a prospect_id)
 *   3. otherwise                       -> enrich via Explorium, then cache it
 *
 * This is the cost lever: discovery is free, and we pay per prospect at most
 * once per channel, only when a campaign actually reaches them.
 */
export async function enrichLeadIfNeeded(
  supabase: DB,
  userId: string,
  lead: Lead,
  needs: EnrichNeeds
): Promise<EnrichResult> {
  let linkedin = lead.linkedin_url;
  let email = lead.email;

  const needLinkedin = Boolean(needs.linkedin) && !linkedin;
  const needEmail = Boolean(needs.email) && !email;

  if (!needLinkedin && !needEmail) {
    return { status: 'already-present', spent: false, linkedin_url: linkedin, email };
  }

  const prospectId = getProspectId(lead);
  if (!prospectId) {
    // CSV/manual lead with no provider id — nothing to enrich from.
    return { status: 'no-prospect-id', spent: false, linkedin_url: linkedin, email };
  }

  // 2. Cache lookup (no spend).
  const { data: cached } = await supabase
    .from('enrichment_cache')
    .select('*')
    .eq('user_id', userId)
    .eq('prospect_id', prospectId)
    .maybeSingle();

  let stillNeedLinkedin = needLinkedin;
  let stillNeedEmail = needEmail;

  if (cached) {
    if (stillNeedLinkedin && cached.linkedin_url) {
      linkedin = cached.linkedin_url;
      stillNeedLinkedin = false;
    }
    if (stillNeedEmail && cached.email) {
      email = cached.email;
      stillNeedEmail = false;
    }
  }

  // 3. Spend only for what's still missing.
  let spent = false;
  let phone: string | null = cached?.phone ?? null;

  if (stillNeedLinkedin) {
    try {
      const res = await explorium.enrichProfile(prospectId);
      const li = res.data?.linkedin ?? null;
      if (li) {
        linkedin = li.startsWith('http') ? li : `https://${li}`;
        spent = true;
      }
    } catch {
      /* leave linkedin null; step will fail gracefully */
    }
  }

  if (stillNeedEmail) {
    try {
      const res = await explorium.enrichContacts(prospectId);
      const d = res.data;
      const best =
        d?.professions_email ||
        d?.emails?.find((e) => e.type === 'current_professional')?.address ||
        d?.emails?.[0]?.address ||
        null;
      if (best) {
        email = best;
        spent = true;
      }
      phone = d?.mobile_phone || d?.phone_numbers?.[0]?.phone_number || phone;
    } catch {
      /* leave email null */
    }
  }

  // Persist: update the lead + upsert the cache (so we never re-pay).
  if (spent || cached) {
    await supabase
      .from('leads')
      .update({
        linkedin_url: linkedin,
        email,
        enriched_at: new Date().toISOString(),
      })
      .eq('id', lead.id);

    await supabase.from('enrichment_cache').upsert(
      {
        user_id: userId,
        prospect_id: prospectId,
        linkedin_url: linkedin,
        email,
        phone,
        enriched_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,prospect_id', ignoreDuplicates: false }
    );
  }

  const resolvedAll =
    (!needs.linkedin || !!linkedin) && (!needs.email || !!email);
  return {
    status: cached && !spent ? 'cache-hit' : spent ? 'enriched' : resolvedAll ? 'already-present' : 'unavailable',
    spent,
    linkedin_url: linkedin,
    email,
  };
}
