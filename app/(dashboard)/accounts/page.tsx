import { createClient } from "@/lib/supabase/server";
import { listConnectedAccounts } from "@/lib/services/accounts";
import type { ConnectedAccount, Platform } from "@/types/database";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConnectButton } from "@/components/accounts/ConnectButton";
import { UsageBar } from "@/components/accounts/UsageBar";
import { SyncButton } from "@/components/accounts/SyncButton";

export const dynamic = "force-dynamic";

const PLATFORMS: {
  platform: Platform;
  name: string;
  description: string;
}[] = [
  {
    platform: "linkedin",
    name: "LinkedIn",
    description: "Send connection requests and messages via the Unipile API.",
  },
  {
    platform: "gmail",
    name: "Gmail",
    description: "Send email steps from your own inbox for best deliverability.",
  },
];

function StatusBadge({ status }: { status: string }) {
  const variant =
    status === "active" ? "default" : status === "expired" ? "secondary" : "destructive";
  return <Badge variant={variant}>{status}</Badge>;
}

export default async function AccountsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const accounts: ConnectedAccount[] = user
    ? await listConnectedAccounts(supabase, user.id)
    : [];

  const byPlatform = new Map<Platform, ConnectedAccount[]>();
  for (const a of accounts) {
    byPlatform.set(a.platform, [...(byPlatform.get(a.platform) ?? []), a]);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Connected accounts</h1>
          <p className="text-sm text-muted-foreground">
            Connect the accounts your campaigns send from. You log in on a secure
            hosted page — we never see your password. Already connected in Unipile?
            Click Sync.
          </p>
        </div>
        <SyncButton />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {PLATFORMS.map(({ platform, name, description }) => {
          const connected = byPlatform.get(platform) ?? [];
          return (
            <Card key={platform}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{name}</CardTitle>
                  {connected.length === 0 ? (
                    <ConnectButton
                      provider={platform as "linkedin" | "gmail"}
                      label={`Connect ${name}`}
                    />
                  ) : (
                    <ConnectButton
                      provider={platform as "linkedin" | "gmail"}
                      label="Add another"
                      variant="outline"
                    />
                  )}
                </div>
                <CardDescription>{description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {connected.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Not connected yet.
                  </p>
                ) : (
                  connected.map((acct) => (
                    <div key={acct.id} className="space-y-3 rounded-md border p-3">
                      <div className="flex items-center justify-between">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {acct.account_name || acct.account_email || acct.account_id}
                          </p>
                          {acct.account_email ? (
                            <p className="truncate text-xs text-muted-foreground">
                              {acct.account_email}
                            </p>
                          ) : null}
                        </div>
                        <StatusBadge status={acct.status} />
                      </div>
                      {platform === "linkedin" ? (
                        <UsageBar
                          label="Connections today"
                          used={acct.daily_connections_used}
                          limit={acct.daily_connections_limit}
                        />
                      ) : null}
                      <UsageBar
                        label="Messages today"
                        used={acct.daily_messages_used}
                        limit={acct.daily_messages_limit}
                      />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
