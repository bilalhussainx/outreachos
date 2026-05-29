import Link from "next/link";
import { LeadSearch } from "@/components/leads/LeadSearch";

export default function LeadSearchPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/leads" className="text-sm text-muted-foreground underline">
          ← Back to leads
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">Find leads</h1>
        <p className="text-sm text-muted-foreground">
          Search a live B2B database and import prospects into your leads.
        </p>
      </div>
      <LeadSearch />
    </div>
  );
}
