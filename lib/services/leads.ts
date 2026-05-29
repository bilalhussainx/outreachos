import { parse } from 'csv-parse/sync';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, LeadsInsert } from '@/types/database';

type DB = SupabaseClient<Database>;

/**
 * Shared leads logic. Every surface (web UI route handlers, REST API, and the
 * claude.ai MCP connector) calls these — never re-implement lead handling
 * elsewhere. Callers pass an authenticated Supabase client + the owning userId,
 * so RLS and ownership are enforced consistently.
 */

// Alfred-compatible CSV format + Vibe Prospecting exports (CLAUDE.md §10).
const COLUMN_MAP: Record<string, string> = {
  linkedin_url: 'linkedin_url',
  'linkedin profile url': 'linkedin_url',
  prospect_linkedin: 'linkedin_url',
  first_name: 'first_name',
  prospect_first_name: 'first_name',
  last_name: 'last_name',
  prospect_last_name: 'last_name',
  full_name: 'full_name',
  prospect_full_name: 'full_name',
  email: 'email',
  contact_professions_email: 'email',
  company_name: 'company_name',
  prospect_company_name: 'company_name',
  business_name: 'company_name',
  position: 'job_title',
  job_title: 'job_title',
  prospect_job_title: 'job_title',
  website: 'website',
  city: 'city',
  country: 'country',
};

export type RawLead = Record<string, string | undefined>;

/**
 * Normalize one inbound record (CSV row or API/MCP object) into a lead, mapping
 * known column aliases, splitting full_name, and fixing LinkedIn URLs.
 */
export function normalizeLead(row: RawLead): Partial<LeadsInsert> {
  const lead: Record<string, string> = {};

  for (const [rawCol, val] of Object.entries(row)) {
    if (val == null || val === '') continue;
    const normalized = rawCol.toLowerCase().trim().replace(/\s+/g, '_');
    const mapped = COLUMN_MAP[normalized] ?? COLUMN_MAP[rawCol.toLowerCase()];
    if (mapped) lead[mapped] = String(val).trim();
  }

  // Split full_name when first/last are missing.
  if (!lead.first_name && lead.full_name) {
    const parts = lead.full_name.replace(/[^\w\s-]/g, '').trim().split(/\s+/);
    lead.first_name = parts[0] ?? '';
    lead.last_name = parts.slice(1).join(' ');
  }

  // Fix bare LinkedIn URLs (e.g. "linkedin.com/in/x").
  if (lead.linkedin_url && !/^https?:\/\//i.test(lead.linkedin_url)) {
    lead.linkedin_url = 'https://www.' + lead.linkedin_url.replace(/^www\./, '');
  }

  return lead;
}

/** Parse a CSV string into normalized leads. */
export function parseLeadsCsv(text: string): Partial<LeadsInsert>[] {
  const records = parse(text, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    relax_column_count: true,
  }) as RawLead[];
  return records.map(normalizeLead);
}

/**
 * A lead is importable if we can reach the person (LinkedIn/email) OR it's a
 * provider-sourced discovery lead carrying a prospect_id we can enrich later.
 */
export function isImportable(lead: Partial<LeadsInsert>): boolean {
  if (lead.linkedin_url || lead.email) return true;
  const cf = lead.custom_fields as { prospect_id?: string } | null | undefined;
  return Boolean(cf && cf.prospect_id);
}

export interface UpsertResult {
  imported: number;
  skipped: number;
  ids: string[];
}

/**
 * Upsert leads for a user. Dedupes on (user_id, linkedin_url) via the partial
 * unique index. Email-only leads (no URL) are inserted plainly.
 */
export async function upsertLeads(
  supabase: DB,
  userId: string,
  rawLeads: Partial<LeadsInsert>[],
  source: string = 'csv'
): Promise<UpsertResult> {
  const valid = rawLeads.filter(isImportable);
  const skipped = rawLeads.length - valid.length;
  if (valid.length === 0) return { imported: 0, skipped, ids: [] };

  const withUrl = valid.filter((l) => l.linkedin_url);
  const withoutUrl = valid.filter((l) => !l.linkedin_url);
  const ids: string[] = [];

  if (withUrl.length) {
    const { data, error } = await supabase
      .from('leads')
      .upsert(
        withUrl.map((l) => ({ ...l, user_id: userId, source })) as LeadsInsert[],
        { onConflict: 'user_id,linkedin_url', ignoreDuplicates: false }
      )
      .select('id');
    if (error) throw new Error(`Lead upsert failed: ${error.message}`);
    ids.push(...(data ?? []).map((r) => r.id));
  }

  if (withoutUrl.length) {
    const { data, error } = await supabase
      .from('leads')
      .insert(
        withoutUrl.map((l) => ({ ...l, user_id: userId, source })) as LeadsInsert[]
      )
      .select('id');
    if (error) throw new Error(`Lead insert failed: ${error.message}`);
    ids.push(...(data ?? []).map((r) => r.id));
  }

  return { imported: ids.length, skipped, ids };
}

export interface ListLeadsOptions {
  search?: string;
  limit?: number;
  offset?: number;
}

export async function listLeads(
  supabase: DB,
  userId: string,
  opts: ListLeadsOptions = {}
) {
  const { search, limit = 50, offset = 0 } = opts;
  let query = supabase
    .from('leads')
    .select('*', { count: 'exact' })
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (search) {
    query = query.or(
      `full_name.ilike.%${search}%,first_name.ilike.%${search}%,company_name.ilike.%${search}%,email.ilike.%${search}%`
    );
  }

  const { data, error, count } = await query;
  if (error) throw new Error(`List leads failed: ${error.message}`);
  return { leads: data ?? [], total: count ?? 0 };
}
