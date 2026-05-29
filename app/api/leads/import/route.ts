import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { parseLeadsCsv, upsertLeads } from '@/lib/services/leads';

// POST /api/leads/import  — multipart form with `file` (CSV) and optional
// `campaign_id`. Returns { imported, skipped }.
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Expected multipart form data' }, { status: 400 });
  }

  const file = formData.get('file');
  const campaignId = (formData.get('campaign_id') as string | null) || null;

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'No CSV file provided' }, { status: 400 });
  }
  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: 'File too large (max 10MB)' }, { status: 413 });
  }

  let leads;
  try {
    const text = await file.text();
    leads = parseLeadsCsv(text);
  } catch (err) {
    return NextResponse.json(
      { error: `Could not parse CSV: ${(err as Error).message}` },
      { status: 400 }
    );
  }

  if (leads.length === 0) {
    return NextResponse.json({ error: 'CSV had no rows' }, { status: 400 });
  }

  try {
    const result = await upsertLeads(supabase, user.id, leads, 'csv');

    // Optionally attach imported leads to a campaign.
    if (campaignId && result.ids.length) {
      // Verify the campaign belongs to this user (defense-in-depth on top of RLS).
      const { data: campaign } = await supabase
        .from('campaigns')
        .select('id')
        .eq('id', campaignId)
        .eq('user_id', user.id)
        .single();

      if (campaign) {
        await supabase.from('campaign_leads').upsert(
          result.ids.map((leadId) => ({
            campaign_id: campaignId,
            lead_id: leadId,
            status: 'pending' as const,
          })),
          { onConflict: 'campaign_id,lead_id', ignoreDuplicates: true }
        );
      }
    }

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
