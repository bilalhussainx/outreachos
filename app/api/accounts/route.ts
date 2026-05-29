import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { listConnectedAccounts } from '@/lib/services/accounts';

// GET /api/accounts -> connected accounts for the current user (from our DB).
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const accounts = await listConnectedAccounts(supabase, user.id);
    return NextResponse.json({ accounts });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
