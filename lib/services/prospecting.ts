import {
  explorium,
  type ProspectFilters,
  type ExploriumProspect,
} from '@/lib/explorium/client';
import type { LeadsInsert } from '@/types/database';

/** Map an Explorium prospect to our lead insert shape (pre-enrichment). */
export function mapProspectToLead(p: ExploriumProspect): Partial<LeadsInsert> {
  const linkedin =
    p.linkedin ||
    (p.linkedin_url_array && p.linkedin_url_array[0]) ||
    null;
  return {
    first_name: p.first_name ?? null,
    last_name: p.last_name ?? null,
    full_name: p.full_name ?? null,
    company_name: p.company_name ?? null,
    job_title: p.job_title ?? null,
    website: p.company_website ?? null,
    city: p.city ?? null,
    country: p.country_name ?? null,
    linkedin_url: linkedin
      ? linkedin.startsWith('http')
        ? linkedin
        : `https://www.${linkedin.replace(/^www\./, '')}`
      : null,
    source: 'explorium',
    // Keep provider ids so we can enrich (emails/phones) later.
    custom_fields: { prospect_id: p.prospect_id, business_id: p.business_id },
  };
}

/** Search prospects (discovery preview) and return them mapped to leads. */
export async function searchProspects(params: {
  filters: ProspectFilters;
  size?: number;
}) {
  const res = await explorium.fetchProspects({
    filters: params.filters,
    size: params.size ?? 25,
    mode: 'preview',
  });
  return {
    leads: res.data.map(mapProspectToLead),
    total: res.total_results,
  };
}
