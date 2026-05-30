import { createHash, randomBytes } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

type DB = SupabaseClient<Database>;

export function hashKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

/** Generate a new API key. The raw key is shown once; we store only its hash. */
export function generateApiKey(): { key: string; hash: string; prefix: string } {
  const secret = randomBytes(24).toString('base64url');
  const key = `sk_live_${secret}`;
  return { key, hash: hashKey(key), prefix: key.slice(0, 16) };
}

export interface ResolvedKey {
  userId: string;
  scopes: string[];
}

/**
 * Resolve a raw API key to its owning user. Uses a service-role client (no user
 * session in API/MCP context). Returns null if missing/revoked.
 */
export async function verifyApiKey(
  service: DB,
  rawKey: string | undefined | null
): Promise<ResolvedKey | null> {
  if (!rawKey) return null;
  const hash = hashKey(rawKey.trim());
  const { data } = await service
    .from('api_keys')
    .select('id, user_id, scopes, revoked_at')
    .eq('key_hash', hash)
    .is('revoked_at', null)
    .maybeSingle();
  if (!data) return null;

  // best-effort last_used bump (don't block on it)
  void service
    .from('api_keys')
    .update({ last_used_at: new Date().toISOString() })
    .eq('id', data.id);

  return { userId: data.user_id, scopes: data.scopes ?? ['read', 'write'] };
}
