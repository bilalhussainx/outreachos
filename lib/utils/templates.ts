/**
 * Replace {{token}} placeholders with values. Unknown tokens become ''.
 * Used for message_template / subject_template interpolation.
 */
export function interpolate(
  template: string | null | undefined,
  vars: Record<string, string | null | undefined>
): string {
  if (!template) return '';
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => {
    const v = vars[key];
    return v == null ? '' : String(v);
  });
}

/** Build the standard token set from a lead row. */
export function leadVars(lead: {
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  company_name?: string | null;
  job_title?: string | null;
  city?: string | null;
  country?: string | null;
}): Record<string, string> {
  const first =
    lead.first_name || lead.full_name?.split(/\s+/)[0] || 'there';
  return {
    first_name: first,
    last_name: lead.last_name || '',
    full_name: lead.full_name || [lead.first_name, lead.last_name].filter(Boolean).join(' ') || first,
    company_name: lead.company_name || 'your company',
    job_title: lead.job_title || '',
    city: lead.city || '',
    country: lead.country || '',
  };
}
