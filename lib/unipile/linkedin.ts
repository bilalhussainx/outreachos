import { unipile } from './client';

// LinkedIn + email sending via Unipile (single aggregator for all channels).
// See docs/MULTI_ACCOUNT_EMAIL_INFRA.md for the channel-adapter rationale.

export interface UnipileProfile {
  provider_id: string;
  public_identifier?: string;
  name?: string;
}

/**
 * Engage a profile: retrieving a user profile via Unipile performs a real
 * profile visit (shows up as "viewed your profile") — a legitimate soft touch
 * before a connection request. Returns whether it resolved.
 */
export async function engageProfile(accountId: string, linkedinUrl: string) {
  const profile = await getProfile(accountId, linkedinUrl);
  return { visited: !!profile, providerId: profile?.provider_id ?? null };
}

/** Resolve a LinkedIn URL to a Unipile profile (for the connected account). */
export async function getProfile(accountId: string, linkedinUrl: string) {
  const data = await unipile.get<{ items?: UnipileProfile[] }>(
    `/api/v1/users?account_id=${accountId}&linkedin_url=${encodeURIComponent(linkedinUrl)}`
  );
  return data.items?.[0] ?? null;
}

/** Send a LinkedIn connection (invitation) with an optional note (<=300 chars). */
export async function sendConnectionRequest(
  accountId: string,
  linkedinUrl: string,
  message: string
) {
  const profile = await getProfile(accountId, linkedinUrl);
  if (!profile) throw new Error(`LinkedIn profile not found for ${linkedinUrl}`);

  return unipile.post(`/api/v1/users/${profile.provider_id}/relations`, {
    account_id: accountId,
    message: message.slice(0, 300), // LinkedIn hard limit
  });
}

/** Create (or get) a 1:1 chat with an attendee and return the chat id. */
export async function getOrCreateChat(accountId: string, attendeeId: string) {
  const res = await unipile.post<{ id?: string; chat_id?: string }>(
    `/api/v1/chats`,
    { account_id: accountId, attendees_ids: [attendeeId] }
  );
  return res.id ?? res.chat_id ?? null;
}

/** Send a message into an existing chat. */
export async function sendChatMessage(chatId: string, text: string) {
  return unipile.post(`/api/v1/chats/${chatId}/messages`, { text });
}

/**
 * Send a LinkedIn message to a lead by URL: resolve profile -> chat -> send.
 * Returns the chat id so the caller can persist it for reply tracking.
 */
export async function sendLinkedInMessageByUrl(
  accountId: string,
  linkedinUrl: string,
  text: string
): Promise<string | null> {
  const profile = await getProfile(accountId, linkedinUrl);
  if (!profile) throw new Error(`LinkedIn profile not found for ${linkedinUrl}`);
  const chatId = await getOrCreateChat(accountId, profile.provider_id);
  if (!chatId) throw new Error('Could not open chat');
  await sendChatMessage(chatId, text);
  return chatId;
}

/**
 * Send an email through a connected Unipile email account (Gmail/Outlook/IMAP).
 */
export async function sendEmail(params: {
  accountId: string;
  to: string;
  subject: string;
  body: string;
}) {
  const { accountId, to, subject, body } = params;
  return unipile.post(`/api/v1/emails`, {
    account_id: accountId,
    to: [{ identifier: to }],
    subject,
    body,
  });
}
