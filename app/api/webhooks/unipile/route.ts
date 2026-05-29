import { NextResponse, type NextRequest } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { getUnipileAccount } from '@/lib/unipile/accounts';
import {
  unipileTypeToPlatform,
  upsertConnectedAccount,
} from '@/lib/services/accounts';

/**
 * Unipile webhook. Handles two kinds of events:
 *  1. Hosted-auth completion — a customer finished connecting an account.
 *     We map it to our user (via the `name` we passed = user_id) and store it.
 *  2. (Phase 4) message.new / relation.accepted — reply detection + sequencing.
 *
 * No auth: Unipile calls this. Uses the service-role client (bypasses RLS).
 */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'bad json' }, { status: 400 });
  }

  const supabase = createServiceClient();

  // --- 1. Hosted-auth account connection ---
  // Unipile sends { status, account_id, name } when the wizard completes.
  const accountId = (body.account_id || body.accountId) as string | undefined;
  const userId = (body.name || body.identifier) as string | undefined;
  const status = (body.status || body.event) as string | undefined;

  const isCreation =
    !!accountId &&
    !!userId &&
    (!body.type || /creat|success/i.test(String(status ?? '')));

  if (isCreation) {
    try {
      const account = await getUnipileAccount(accountId);
      const platform = unipileTypeToPlatform(account.type);
      if (platform) {
        const email =
          platform === 'gmail' && /@/.test(account.name ?? '')
            ? account.name
            : null;
        await upsertConnectedAccount(supabase, {
          userId,
          platform,
          accountId,
          accountName: account.name ?? null,
          accountEmail: email,
        });
      }
    } catch (err) {
      // Log but still 200 so Unipile doesn't hammer retries on a soft failure.
      console.error('unipile webhook account upsert failed:', (err as Error).message);
    }
    return NextResponse.json({ ok: true });
  }

  // --- 2. Reply / relation events (Phase 4) ---
  // TODO(Phase 4): handle body.type === 'message.new' (write to inbox_messages,
  // pause sequence, trigger AI draft) and 'relation.accepted' (advance step).
  return NextResponse.json({ ok: true });
}
