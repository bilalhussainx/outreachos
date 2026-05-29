import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { listLeads, normalizeLead, upsertLeads } from '@/lib/services/leads';

// GET /api/leads?search=&limit=&offset=
export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const search = searchParams.get('search') ?? undefined;
  const limit = Math.min(Number(searchParams.get('limit') ?? 50), 200);
  const offset = Number(searchParams.get('offset') ?? 0);

  try {
    const result = await listLeads(supabase, user.id, { search, limit, offset });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

const manualLeadSchema = z
  .object({
    first_name: z.string().optional(),
    last_name: z.string().optional(),
    full_name: z.string().optional(),
    email: z.string().email().optional().or(z.literal('')),
    linkedin_url: z.string().optional(),
    company_name: z.string().optional(),
    job_title: z.string().optional(),
    website: z.string().optional(),
    city: z.string().optional(),
    country: z.string().optional(),
  })
  .passthrough();

// POST /api/leads  — manual create (single object or { leads: [...] })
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

  const rawList = Array.isArray((body as { leads?: unknown })?.leads)
    ? (body as { leads: unknown[] }).leads
    : [body];

  const parsed = z.array(manualLeadSchema).safeParse(rawList);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const leads = parsed.data.map((l) => normalizeLead(l as Record<string, string>));

  try {
    const result = await upsertLeads(supabase, user.id, leads, 'manual');
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
