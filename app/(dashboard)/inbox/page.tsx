import { createClient } from "@/lib/supabase/server";
import { getConversations } from "@/lib/services/inbox";
import { InboxClient } from "@/components/inbox/InboxClient";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { accountId, conversations } = user
    ? await getConversations(supabase, user.id)
    : { accountId: null, conversations: [] };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Smart Inbox</h1>
        <p className="text-sm text-muted-foreground">
          {accountId
            ? "Your LinkedIn conversations. Reply directly or draft with AI."
            : "No LinkedIn account connected. Go to Accounts → Sync from Unipile."}
        </p>
      </div>
      <InboxClient conversations={conversations} />
    </div>
  );
}
