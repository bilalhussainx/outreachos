import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { generateReplyDraft } from '@/lib/ai/draft-reply';

const schema = z.object({
  incomingMessage: z.string().min(1),
  senderName: z.string().min(1),
  jobTitle: z.string().nullable().optional(),
  company: z.string().nullable().optional(),
  goal: z.string().nullable().optional(),
  thread: z
    .array(z.object({ from: z.enum(['me', 'them']), text: z.string() }))
    .optional(),
});

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  try {
    const draft = await generateReplyDraft(parsed.data.incomingMessage, {
      senderName: parsed.data.senderName,
      jobTitle: parsed.data.jobTitle,
      company: parsed.data.company,
      goal: parsed.data.goal,
      thread: parsed.data.thread,
    });
    return NextResponse.json({ draft });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
