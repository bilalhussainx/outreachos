import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { listCampaigns } from "@/lib/services/campaigns";
import type { Campaign } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive"> = {
  active: "default",
  draft: "secondary",
  paused: "secondary",
  completed: "secondary",
};

export default async function CampaignsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const campaigns: Campaign[] = user ? await listCampaigns(supabase, user.id) : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Campaigns</h1>
          <p className="text-sm text-muted-foreground">
            Build and run multi-step outreach sequences.
          </p>
        </div>
        <Button asChild>
          <Link href="/campaigns/new">New campaign</Link>
        </Button>
      </div>

      {campaigns.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-sm text-muted-foreground">
            No campaigns yet.{" "}
            <Link href="/campaigns/new" className="font-medium underline">
              Create your first
            </Link>
            .
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {campaigns.map((c) => {
            const stats = c.stats;
            return (
              <Link key={c.id} href={`/campaigns/${c.id}`}>
                <Card className="transition-colors hover:bg-muted/40">
                  <CardContent className="flex items-center justify-between py-4">
                    <div>
                      <p className="font-medium">{c.name}</p>
                      <p className="text-xs text-muted-foreground capitalize">
                        {c.platform}
                      </p>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="hidden gap-4 text-xs text-muted-foreground sm:flex">
                        <span>{stats.sent} sent</span>
                        <span>{stats.replied} replied</span>
                        <span>{stats.meetings} meetings</span>
                      </div>
                      <Badge variant={STATUS_VARIANT[c.status] ?? "secondary"}>
                        {c.status}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
