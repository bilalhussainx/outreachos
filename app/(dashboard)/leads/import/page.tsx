import Link from "next/link";
import { ImportLeads } from "@/components/leads/ImportLeads";

export default function ImportLeadsPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/leads" className="text-sm text-muted-foreground underline">
          ← Back to leads
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">Import leads</h1>
        <p className="text-sm text-muted-foreground">
          Bring your prospects into OutreachOS.
        </p>
      </div>
      <ImportLeads />
    </div>
  );
}
