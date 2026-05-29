import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCampaign } from "@/lib/services/campaigns";
import type { CampaignStep, CampaignStats } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LaunchControls } from "@/components/campaigns/LaunchControls";

export const dynamic = "force-dynamic";

const STEP_LABELS: Record<string, string> = {
  connection_request: "Connection request",
  linkedin_message: "LinkedIn message",
  email: "Email",
  wait: "Wait",
  engage_profile: "Engage profile",
};

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) notFound();

  let campaign: {
    id: string;
    name: string;
    status: string;
    platform: string;
    stats: CampaignStats;
    steps: CampaignStep[];
  };
  try {
    campaign = (await getCampaign(supabase, user.id, id)) as unknown as typeof campaign;
  } catch {
    notFound();
  }

  // Lead status breakdown.
  const { data: leadRows } = await supabase
    .from("campaign_leads")
    .select("status")
    .eq("campaign_id", id);
  const counts = (leadRows ?? []).reduce<Record<string, number>>((acc, r) => {
    acc[r.status] = (acc[r.status] ?? 0) + 1;
    return acc;
  }, {});
  const totalLeads = leadRows?.length ?? 0;

  const steps = [...(campaign.steps ?? [])].sort(
    (a, b) => a.step_order - b.step_order
  );
  const stats = campaign.stats;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <Link
            href="/campaigns"
            className="text-sm text-muted-foreground underline"
          >
            ← Campaigns
          </Link>
          <h1 className="mt-2 flex items-center gap-3 text-2xl font-bold tracking-tight">
            {campaign.name}
            <Badge variant={campaign.status === "active" ? "default" : "secondary"}>
              {campaign.status}
            </Badge>
          </h1>
          <p className="text-sm text-muted-foreground capitalize">
            {campaign.platform} · {totalLeads} leads
          </p>
        </div>
        <LaunchControls campaignId={campaign.id} status={campaign.status} />
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        {[
          { label: "Sent", value: stats.sent },
          { label: "Accepted", value: stats.accepted },
          { label: "Replied", value: stats.replied },
          { label: "Meetings", value: stats.meetings },
        ].map((s) => (
          <Card key={s.label}>
            <CardHeader className="pb-2">
              <CardDescription>{s.label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{s.value}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sequence</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {steps.map((step) => (
              <div
                key={step.id}
                className="flex items-start gap-3 rounded-md border p-3"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                  {step.step_order}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {STEP_LABELS[step.step_type] ?? step.step_type}
                    {step.delay_days ? (
                      <span className="text-muted-foreground">
                        {" "}
                        · after {step.delay_days}d
                      </span>
                    ) : null}
                  </p>
                  {step.message_template ? (
                    <p className="truncate text-xs text-muted-foreground">
                      {step.message_template}
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Lead progress</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {totalLeads === 0 ? (
              <p className="text-sm text-muted-foreground">No leads added.</p>
            ) : (
              Object.entries(counts).map(([status, n]) => (
                <div
                  key={status}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="capitalize text-muted-foreground">
                    {status.replace(/_/g, " ")}
                  </span>
                  <span className="tabular-nums">{n}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
