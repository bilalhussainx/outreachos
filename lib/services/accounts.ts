import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Platform } from '@/types/database';
import { listUnipileAccounts } from '@/lib/unipile/accounts';

type DB = SupabaseClient<Database>;

/** Map a Unipile account `type` to our platform enum. */
export function unipileTypeToPlatform(type: string): Platform | null {
  const t = type.toUpperCase();
  if (t.includes('LINKEDIN')) return 'linkedin';
  if (t.includes('GOOGLE') || t.includes('GMAIL') || t === 'MAIL') return 'gmail';
  if (t.includes('TWITTER') || t === 'X') return 'twitter';
  return null;
}

// Per-platform default daily limits (kept under the hard ceilings in §14).
const DEFAULTS: Record<Platform, { connections: number; messages: number }> = {
  linkedin: { connections: 20, messages: 40 },
  gmail: { connections: 0, messages: 100 },
  twitter: { connections: 20, messages: 40 },
};

export async function listConnectedAccounts(supabase: DB, userId: string) {
  const { data, error } = await supabase
    .from('connected_accounts')
    .select('*')
    .eq('user_id', userId)
    .order('connected_at', { ascending: false });
  if (error) throw new Error(`List accounts failed: ${error.message}`);
  return data ?? [];
}

/**
 * Record (or refresh) a connected account. Called from the Unipile webhook when
 * a customer finishes the hosted-auth flow. Idempotent on
 * (user_id, platform, account_id).
 */
export async function upsertConnectedAccount(
  supabase: DB,
  params: {
    userId: string;
    platform: Platform;
    accountId: string;
    accountName?: string | null;
    accountEmail?: string | null;
  }
) {
  const { userId, platform, accountId, accountName, accountEmail } = params;
  const limits = DEFAULTS[platform];

  const { data, error } = await supabase
    .from('connected_accounts')
    .upsert(
      {
        user_id: userId,
        platform,
        account_id: accountId,
        account_name: accountName ?? null,
        account_email: accountEmail ?? null,
        status: 'active',
        daily_connections_limit: limits.connections,
        daily_messages_limit: limits.messages,
      },
      { onConflict: 'user_id,platform,account_id', ignoreDuplicates: false }
    )
    .select()
    .single();

  if (error) throw new Error(`Upsert account failed: ${error.message}`);
  return data;
}

/**
 * Pull accounts from Unipile and record them for this user. This is the manual
 * fallback for the hosted-auth webhook, which can't reach localhost in dev (and
 * is the fix for "connected in Unipile but app still says Connect").
 *
 * In production the webhook maps each account to its owner via the hosted-auth
 * `name` (= user_id). Here we claim Unipile accounts for the current user; for
 * a single-tenant/dev setup that's correct. (Multi-tenant should prefer the
 * webhook mapping and only claim accounts whose Unipile `name` matches userId.)
 */
export async function syncUnipileAccounts(supabase: DB, userId: string) {
  const { items } = await listUnipileAccounts();
  let synced = 0;
  for (const acct of items ?? []) {
    const platform = unipileTypeToPlatform(acct.type);
    if (!platform) continue;
    const email =
      platform === 'gmail' && /@/.test(acct.name ?? '') ? acct.name : null;
    await upsertConnectedAccount(supabase, {
      userId,
      platform,
      accountId: acct.id,
      accountName: acct.name ?? null,
      accountEmail: email,
    });
    synced++;
  }
  return { synced };
}

export async function markAccountStatus(
  supabase: DB,
  accountId: string,
  status: 'active' | 'expired' | 'disconnected'
) {
  await supabase
    .from('connected_accounts')
    .update({ status })
    .eq('account_id', accountId);
}
