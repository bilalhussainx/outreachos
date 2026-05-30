import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { sendChatMessage } from '@/lib/unipile/messaging';

const schema = z.object({ text: z.string().min(1).max(8000) });

type Params = { params: Promise<{ chatId: string }> };

// POST /api/inbox/{chatId}/reply { text } -> send a LinkedIn message.
export async function POST(req: NextRequest, { params }: Params) {
  const { chatId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  // Confirm the user has a connected LinkedIn account (authorization gate).
  const { data: acct } = await supabase
    .from('connected_accounts')
    .select('id')
    .eq('user_id', user.id)
    .eq('platform', 'linkedin')
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();
  if (!acct) {
    return NextResponse.json({ error: 'No connected LinkedIn account' }, { status: 400 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Message text required' }, { status: 400 });
  }

  try {
    const res = await sendChatMessage(chatId, parsed.data.text);
    return NextResponse.json({ ok: true, messageId: res.message_id });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
