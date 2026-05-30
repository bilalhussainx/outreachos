import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import {
  listChats,
  listChatMessages,
  resolveCounterpartName,
} from '@/lib/unipile/messaging';

type DB = SupabaseClient<Database>;

export interface Conversation {
  chatId: string;
  name: string;
  lastMessage: string;
  unread: number;
  timestamp: string | null;
}

/** The user's active LinkedIn connected account (the one we read inbox from). */
async function linkedinAccount(supabase: DB, userId: string) {
  const { data } = await supabase
    .from('connected_accounts')
    .select('account_id')
    .eq('user_id', userId)
    .eq('platform', 'linkedin')
    .eq('status', 'active')
    .order('connected_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return data?.account_id ?? null;
}

export async function getConversations(
  supabase: DB,
  userId: string,
  limit = 15
): Promise<{ accountId: string | null; conversations: Conversation[] }> {
  const accountId = await linkedinAccount(supabase, userId);
  if (!accountId) return { accountId: null, conversations: [] };

  const { items } = await listChats(accountId, limit);
  // Resolve counterpart names in parallel (capped by `limit`).
  const conversations = await Promise.all(
    (items ?? []).map(async (c) => ({
      chatId: c.id,
      name: c.name || (await resolveCounterpartName(c.id)),
      lastMessage: c.last_message?.text?.slice(0, 120) ?? '',
      unread: c.unread_count ?? 0,
      timestamp: c.last_message?.timestamp ?? c.timestamp ?? null,
    }))
  );
  return { accountId, conversations };
}

export interface ThreadMessage {
  id: string;
  from: 'me' | 'them';
  text: string;
  timestamp: string | null;
}

export async function getThread(
  supabase: DB,
  userId: string,
  chatId: string
): Promise<{ name: string; messages: ThreadMessage[] } | null> {
  // NOTE: multi-tenant should verify this chat belongs to the user's account.
  // Single-tenant dev: the chat came from this user's conversation list.
  const accountId = await linkedinAccount(supabase, userId);
  if (!accountId) return null;

  const [{ items }, name] = await Promise.all([
    listChatMessages(chatId, 40),
    resolveCounterpartName(chatId),
  ]);

  const messages: ThreadMessage[] = (items ?? [])
    .map((m) => ({
      id: m.id,
      from: (m.is_sender ? 'me' : 'them') as 'me' | 'them',
      text: m.text ?? '',
      timestamp: m.timestamp ?? null,
    }))
    .reverse(); // oldest first

  return { name, messages };
}
