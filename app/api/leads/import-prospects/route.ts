import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { upsertLeads } from '@/lib/services/leads';
import type { LeadsInsert } from '@/types/database';

// Import already-mapped provider (Explorium) prospects, preserving source and
// custom_fields (prospect_id/business_id) so they can be enriched later.
const leadSchema = z.object({
  first_name: z.string().nullable().optional(),
  last_name: z.string().nullable().optional(),
  full_name: z.string().nullable().optional(),
  company_name: z.string().nullable().optional(),
  job_title: z.string().nullable().optional(),
  website: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  linkedin_url: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  source: z.string().optional(),
  custom_fields: z.record(z.string(), z.unknown()).optional(),
});

const schema = z.object({ leads: z.array(leadSchema).min(1).max(200) });

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  const incoming = parsed.data.leads as Partial<LeadsInsert>[];

  // Dedup: drop prospects the user already has (never re-import / re-pay).
  const incomingIds = incoming
    .map((l) => (l.custom_fields as { prospect_id?: string } | undefined)?.prospect_id)
    .filter((x): x is string => Boolean(x));

  let alreadyOwned = new Set<string>();
  if (incomingIds.length) {
    const { data: existing } = await supabase
      .from('leads')
      .select('pid:custom_fields->>prospect_id')
      .eq('user_id', user.id)
      .in('custom_fields->>prospect_id', incomingIds);
    alreadyOwned = new Set(
      (existing ?? [])
        .map((r) => (r as { pid: string | null }).pid)
        .filter((x): x is string => Boolean(x))
    );
  }

  const fresh = incoming.filter((l) => {
    const pid = (l.custom_fields as { prospect_id?: string } | undefined)?.prospect_id;
    return !pid || !alreadyOwned.has(pid);
  });
  const duplicatesSkipped = incoming.length - fresh.length;

  try {
    const result =
      fresh.length > 0
        ? await upsertLeads(supabase, user.id, fresh, 'explorium')
        : { imported: 0, skipped: 0, ids: [] };
    return NextResponse.json({ ...result, duplicatesSkipped });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
