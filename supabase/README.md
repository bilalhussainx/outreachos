# Supabase setup

Run these migrations **in order** in the Supabase SQL editor (or via the Supabase CLI):

1. `migrations/0001_core_tables.sql` — tables + indexes
2. `migrations/0002_rls.sql` — Row Level Security policies
3. `migrations/0003_triggers_and_rpc.sql` — triggers + `increment_campaign_stat` RPC

## Auth configuration (Supabase dashboard)

- **Authentication → Providers → Email**: enable Email + Password and Magic Link.
- **Authentication → URL Configuration**:
  - Site URL: `http://localhost:3000` (and your production URL when deployed)
  - Redirect URLs: add `http://localhost:3000/auth/callback`
- Copy the project URL and keys into `.env.local` (see `.env.local.example`):
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY` (server-only; bypasses RLS — never expose to the browser)

> The server-side Supabase client used by Inngest jobs and webhooks uses the
> service-role key, which bypasses RLS. All user-facing route handlers and
> server components use the anon key + the user's cookie session, so RLS applies.
