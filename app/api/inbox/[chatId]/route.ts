import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getThread } from '@/lib/services/inbox';

type Params = { params: Promise<{ chatId: string }> };

// GET /api/inbox/{chatId} -> { name, messages }
export async function GET(_req: NextRequest, { params }: Params) {
  const { chatId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const thread = await getThread(supabase, user.id, chatId);
    if (!thread) return NextResponse.json({ error: 'No LinkedIn account' }, { status: 400 });
    return NextResponse.json(thread);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
