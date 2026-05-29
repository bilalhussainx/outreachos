import { createServerClient } from '@supabase/ssr';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import type { Database } from '@/types/database';

/**
 * Cookie-bound Supabase client for Server Components, Route Handlers, and
 * Server Actions. Uses the anon key + the user's session cookie, so RLS
 * applies. In Next 16 `cookies()` is async, so this returns a Promise.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Called from a Server Component — safe to ignore. The session is
            // refreshed by middleware instead.
          }
        },
      },
    }
  );
}

/**
 * Service-role Supabase client for trusted server contexts with NO user
 * session: Inngest jobs, webhook handlers, cron. Bypasses RLS — never expose
 * to the browser and never instantiate in client code.
 */
export function createServiceClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}
