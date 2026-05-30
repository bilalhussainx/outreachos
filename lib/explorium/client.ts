// Explorium API client — powers in-app "Vibe Prospecting" lead search.
// Verified live: POST {BASE}/prospects with header `API_KEY` returns
// { data, total_results, page, total_pages }. Preview fetch is discovery-only
// (names/company/title/LinkedIn); emails/phones need the paid enrich endpoint.
const BASE = process.env.EXPLORIUM_API_URL || 'https://api.explorium.ai/v1';
const KEY = process.env.EXPLORIUM_API_KEY;

function headers() {
  return {
    API_KEY: KEY ?? '',
    'Content-Type': 'application/json',
    accept: 'application/json',
  };
}

export class ExploriumError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ExploriumError';
    this.status = status;
  }
}

async function post<T>(path: string, body: unknown): Promise<T> {
  if (!KEY) throw new ExploriumError(500, 'EXPLORIUM_API_KEY not set');
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let parsed: unknown = text;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    /* keep text */
  }
  if (!res.ok) {
    const detail =
      (parsed as { detail?: string })?.detail || `Explorium ${res.status}`;
    throw new ExploriumError(res.status, detail);
  }
  return parsed as T;
}

// Filter value shape Explorium expects: { type: "includes"|"excludes", values }.
export type FilterValue = { type?: 'includes' | 'excludes'; values: string[] };
export type ProspectFilters = Record<string, FilterValue>;

export interface ExploriumProspect {
  prospect_id: string;
  first_name: string | null;
  last_name: string | null;
  full_name: string | null;
  job_title: string | null;
  job_department_main: string | null;
  job_seniority_level: string | null;
  company_name: string | null;
  company_website: string | null;
  company_linkedin: string | null;
  business_id: string | null;
  city: string | null;
  region_name: string | null;
  country_name: string | null;
  linkedin: string | null;
  linkedin_url_array: string[] | null;
}

export interface FetchProspectsResponse {
  data: ExploriumProspect[];
  total_results: number;
  page: number;
  total_pages: number;
}

/**
 * Search prospects by filters. `mode: 'preview'` returns a free discovery
 * sample; `mode: 'full'` returns full result pages.
 */
export function fetchProspects(params: {
  filters: ProspectFilters;
  size?: number;
  page?: number;
  pageSize?: number;
  mode?: 'preview' | 'full';
}) {
  const { filters, size = 25, page = 1, pageSize = 25, mode = 'preview' } = params;
  return post<FetchProspectsResponse>('/prospects', {
    mode,
    size,
    page,
    page_size: pageSize,
    filters,
  });
}

/** Estimate audience size for a filter set before fetching. */
export function prospectsStats(filters: ProspectFilters) {
  return post<{ total_results?: number; [k: string]: unknown }>(
    '/prospects/stats',
    { filters }
  );
}

/** Standardize free-text into Explorium's controlled vocab for a field. */
export function autocomplete(field: string, query: string) {
  return post<{ data?: { value: string; [k: string]: unknown }[] }>(
    '/prospects/autocomplete',
    { field, query }
  );
}

// Verified response: { data: { professions_email, emails:[{address,type}],
//   mobile_phone, phone_numbers:[{phone_number}] } }. COSTS CREDITS (~1/prospect).
export interface ContactsEnrichResponse {
  data?: {
    professions_email?: string | null;
    professional_email_status?: string | null;
    emails?: { address: string; type?: string }[];
    mobile_phone?: string | null;
    phone_numbers?: { phone_number: string }[];
  };
}
export function enrichContacts(prospectId: string) {
  return post<ContactsEnrichResponse>(
    '/prospects/contacts_information/enrich',
    { prospect_id: prospectId }
  );
}

// Verified response: { data: { linkedin, full_name, first_name, last_name,
//   country_name, region_name, city, ... } }. COSTS CREDITS (~1/prospect).
export interface ProfileEnrichResponse {
  data?: {
    linkedin?: string | null;
    full_name?: string | null;
    first_name?: string | null;
    last_name?: string | null;
    city?: string | null;
    region_name?: string | null;
    country_name?: string | null;
  };
}
export function enrichProfile(prospectId: string) {
  return post<ProfileEnrichResponse>('/prospects/profiles/enrich', {
    prospect_id: prospectId,
  });
}

export const explorium = {
  fetchProspects,
  prospectsStats,
  autocomplete,
  enrichContacts,
  enrichProfile,
  configured: () => Boolean(KEY),
};
