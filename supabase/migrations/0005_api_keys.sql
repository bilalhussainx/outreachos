-- 0005_api_keys.sql
-- API keys for programmatic access (REST API + MCP server / claude.ai connector).
-- A key maps to a user; the server resolves it to scope every call to that user.

create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles not null,
  name text,
  key_hash text not null unique,   -- sha256 of the secret; we never store the raw key
  key_prefix text not null,        -- first chars for display (e.g. sk_live_ab12…)
  scopes text[] default array['read','write'],
  created_at timestamptz default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

alter table public.api_keys enable row level security;
create policy "users_own_data" on public.api_keys for all using (auth.uid() = user_id);
create index api_keys_hash_idx on public.api_keys (key_hash) where revoked_at is null;
