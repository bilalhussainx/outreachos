-- 0004_enrichment_cache.sql
-- Lazy-enrichment + caching: never re-pay Explorium for a prospect we've already
-- enriched (per user, ToS-safe), and track when a lead was enriched.

create table public.enrichment_cache (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles not null,
  prospect_id text not null,
  linkedin_url text,
  email text,
  phone text,
  raw jsonb,
  enriched_at timestamptz default now(),
  unique(user_id, prospect_id)
);

alter table public.enrichment_cache enable row level security;
create policy "users_own_data" on public.enrichment_cache
  for all using (auth.uid() = user_id);

create index enrichment_cache_lookup on public.enrichment_cache (user_id, prospect_id);

-- Track enrichment state on leads.
alter table public.leads add column if not exists enriched_at timestamptz;

-- Fast lookup / dedup of provider-sourced leads by prospect_id.
create index if not exists leads_prospect_id_idx
  on public.leads (user_id, (custom_fields->>'prospect_id'));
