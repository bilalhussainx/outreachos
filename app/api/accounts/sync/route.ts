import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { syncUnipileAccounts } from '@/lib/services/accounts';

// POST /api/accounts/sync -> pull accounts from Unipile into this user's
// connected_accounts (fallback for the hosted-auth webhook in local dev).
export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const result = await syncUnipileAccounts(supabase, user.id);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: `Sync failed: ${(err as Error).message}` },
      { status: 502 }
    );
  }
}
