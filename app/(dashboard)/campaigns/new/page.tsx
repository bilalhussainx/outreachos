import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { listConnectedAccounts } from "@/lib/services/accounts";
import { listLeads } from "@/lib/services/leads";
import {
  CampaignBuilder,
  type AccountOption,
  type LeadOption,
} from "@/components/campaigns/CampaignBuilder";

export const dynamic = "force-dynamic";

export default async function NewCampaignPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [accountsRaw, leadsRes] = user
    ? await Promise.all([
        listConnectedAccounts(supabase, user.id),
        listLeads(supabase, user.id, { limit: 200 }),
      ])
    : [[], { leads: [], total: 0 }];

  const accounts: AccountOption[] = accountsRaw.map((a) => ({
    id: a.id,
    platform: a.platform,
    label: `${a.platform} — ${a.account_name || a.account_email || a.account_id}`,
  }));

  const leads: LeadOption[] = leadsRes.leads.map((l) => ({
    id: l.id,
    label:
      l.full_name ||
      [l.first_name, l.last_name].filter(Boolean).join(" ") ||
      l.email ||
      l.linkedin_url ||
      l.id,
  }));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/campaigns" className="text-sm text-muted-foreground underline">
          ← Back to campaigns
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">New campaign</h1>
      </div>
      <CampaignBuilder accounts={accounts} leads={leads} />
    </div>
  );
}
