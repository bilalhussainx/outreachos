import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { listLeads } from "@/lib/services/leads";
import { LeadTable } from "@/components/leads/LeadTable";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const { search } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { leads, total } = user
    ? await listLeads(supabase, user.id, { search, limit: 200 })
    : { leads: [], total: 0 };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Leads</h1>
          <p className="text-sm text-muted-foreground">
            {total} {total === 1 ? "lead" : "leads"} in your database.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/leads/search">Find leads</Link>
          </Button>
          <Button asChild>
            <Link href="/leads/import">Import leads</Link>
          </Button>
        </div>
      </div>

      <form className="max-w-sm">
        <input
          type="search"
          name="search"
          defaultValue={search ?? ""}
          placeholder="Search name, company, email…"
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
        />
      </form>

      <LeadTable leads={leads} />
    </div>
  );
}
