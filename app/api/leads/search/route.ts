import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { searchProspects } from '@/lib/services/prospecting';
import { explorium, type ProspectFilters } from '@/lib/explorium/client';

// Discovery search is FREE (Explorium preview). We never enrich (paid) here —
// emails/phones are enriched lazily, only when a lead reaches an email step.
const filterValue = z.object({
  type: z.enum(['includes', 'excludes']).optional(),
  values: z.array(z.string()).min(1),
});

const schema = z.object({
  filters: z.record(z.string(), filterValue),
  size: z.number().int().min(1).max(100).optional(),
});

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (!explorium.configured()) {
    return NextResponse.json(
      { error: 'Lead search is not configured (missing EXPLORIUM_API_KEY).' },
      { status: 503 }
    );
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid filters' }, { status: 400 });
  }
  if (Object.keys(parsed.data.filters).length === 0) {
    return NextResponse.json({ error: 'Add at least one filter' }, { status: 400 });
  }

  try {
    const result = await searchProspects({
      filters: parsed.data.filters as ProspectFilters,
      size: parsed.data.size ?? 25,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
