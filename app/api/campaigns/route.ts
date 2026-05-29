import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createCampaign, listCampaigns } from '@/lib/services/campaigns';

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const campaigns = await listCampaigns(supabase, user.id);
    return NextResponse.json({ campaigns });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

const stepSchema = z.object({
  step_type: z.enum([
    'connection_request',
    'linkedin_message',
    'email',
    'wait',
    'engage_profile',
  ]),
  delay_days: z.number().int().min(0).max(60).optional(),
  only_if_no_reply: z.boolean().optional(),
  message_template: z.string().max(5000).nullable().optional(),
  subject_template: z.string().max(500).nullable().optional(),
});

const createSchema = z.object({
  name: z.string().min(1).max(200),
  platform: z.enum(['linkedin', 'email', 'multi']),
  connected_account_id: z.string().uuid().nullable().optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
  steps: z.array(stepSchema).min(1),
  leadIds: z.array(z.string().uuid()).optional(),
});

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // Connection-note length guard (LinkedIn hard limit).
  for (const s of parsed.data.steps) {
    if (
      s.step_type === 'connection_request' &&
      s.message_template &&
      s.message_template.length > 300
    ) {
      return NextResponse.json(
        { error: 'Connection request note must be 300 characters or fewer' },
        { status: 400 }
      );
    }
  }

  try {
    const campaign = await createCampaign(supabase, user.id, parsed.data);
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
