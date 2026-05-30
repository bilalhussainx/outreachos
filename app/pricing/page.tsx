import Link from "next/link";
import { PricingTable } from "@/components/pricing/PricingTable";

export const metadata = { title: "Pricing — OutreachOS" };

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-16">
      <div className="mb-10 text-center">
        <h1 className="text-3xl font-bold tracking-tight">Simple, honest pricing</h1>
        <p className="mt-2 text-muted-foreground">
          Start free. Upgrade when outreach is booking you meetings. Credits cover
          enrichment + AI drafts; you never pay for leads you don&apos;t use.
        </p>
      </div>
      <PricingTable />
      <p className="mt-10 text-center text-sm text-muted-foreground">
        <Link href="/signup" className="underline">
          Create a free account
        </Link>{" "}
        — no card required.
      </p>
    </div>
  );
}
