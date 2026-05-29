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

  try {
    const result = await upsertLeads(
      supabase,
      user.id,
      parsed.data.leads as Partial<LeadsInsert>[],
      'explorium'
    );
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
