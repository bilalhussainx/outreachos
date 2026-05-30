import { unipile } from './client';

// Read-side messaging helpers for the Smart Inbox. Verified live against the
// real LinkedIn account (chats, attendees, messages).

export interface UnipileChat {
  id: string;
  name?: string | null;
  attendee_provider_id?: string | null;
  unread_count?: number;
  last_message?: { text?: string; timestamp?: string } | null;
  timestamp?: string;
}

export interface UnipileMessage {
  id: string;
  text?: string | null;
  is_sender?: boolean | number;
  timestamp?: string;
  attendee_id?: string;
}

export interface UnipileAttendee {
  id?: string;
  provider_id?: string;
  name?: string | null;
  profile_url?: string | null;
}

export function listChats(accountId: string, limit = 25) {
  return unipile.get<{ items: UnipileChat[] }>(
    `/api/v1/chats?account_id=${accountId}&limit=${limit}`
  );
}

export function listChatMessages(chatId: string, limit = 30) {
  return unipile.get<{ items: UnipileMessage[] }>(
    `/api/v1/chats/${chatId}/messages?limit=${limit}`
  );
}

export function listChatAttendees(chatId: string) {
  return unipile.get<{ items: UnipileAttendee[] }>(
    `/api/v1/chats/${chatId}/attendees`
  );
}

export function sendChatMessage(chatId: string, text: string) {
  return unipile.post<{ message_id?: string }>(
    `/api/v1/chats/${chatId}/messages`,
    { text }
  );
}

/** Resolve the non-self attendee name for a 1:1 chat (best effort). */
export async function resolveCounterpartName(chatId: string): Promise<string> {
  try {
    const { items } = await listChatAttendees(chatId);
    const named = (items ?? []).map((a) => a.name).filter(Boolean) as string[];
    return named[0] ?? 'Unknown';
  } catch {
    return 'Unknown';
  }
}
