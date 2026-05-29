import { unipile } from './client';

// Unipile account object (subset we use).
export interface UnipileAccount {
  id: string;
  type: string; // 'LINKEDIN' | 'GOOGLE_OAUTH' | 'MAIL' | ...
  name?: string;
  created_at?: string;
  sources?: { id: string; status: string }[];
}

export interface UnipileAccountList {
  object: string;
  items: UnipileAccount[];
}

export type ConnectProvider = 'LINKEDIN' | 'GOOGLE';

/** List every account connected to this Unipile workspace. */
export function listUnipileAccounts() {
  return unipile.get<UnipileAccountList>('/api/v1/accounts');
}

export function getUnipileAccount(accountId: string) {
  return unipile.get<UnipileAccount>(`/api/v1/accounts/${accountId}`);
}

export function deleteUnipileAccount(accountId: string) {
  return unipile.delete(`/api/v1/accounts/${accountId}`);
}

/**
 * Create a Hosted Auth Wizard link. The user opens this URL, logs into their
 * own LinkedIn/Google on Unipile's hosted page, and Unipile POSTs `notify_url`
 * with the resulting account_id. `name` is echoed back so we can map the new
 * account to our user. This is the multi-tenant connect flow for every customer.
 */
export async function createHostedAuthLink(params: {
  userId: string;
  providers: ConnectProvider[];
  appUrl: string;
}): Promise<string> {
  const { userId, providers, appUrl } = params;

  // Unipile requires the full DSN URL (https://{subdomain}.unipile.com:{port})
  // so the wizard knows which node to provision the account on.
  const apiUrl = process.env.UNIPILE_API_URL || '';

  const res = await unipile.post<{ url: string; object?: string }>(
    '/api/v1/hosted/accounts/link',
    {
      type: 'create',
      providers,
      api_url: apiUrl,
      // 1 hour expiry
      expiresOn: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      // `name` is returned in the notify webhook -> maps to our user.
      name: userId,
      success_redirect_url: `${appUrl}/accounts?connected=1`,
      failure_redirect_url: `${appUrl}/accounts?error=1`,
      notify_url: `${appUrl}/api/webhooks/unipile`,
    }
  );
  return res.url;
}
