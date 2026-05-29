"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function LaunchControls({
  campaignId,
  status,
}: {
  campaignId: string;
  status: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function act(action: "launch" | "pause") {
    setBusy(true);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/${action}`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `${action} failed`);
      toast.success(
        action === "launch"
          ? `Launched to ${data.launched} leads`
          : "Campaign paused"
      );
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex gap-2">
      {status === "active" ? (
        <Button variant="outline" onClick={() => act("pause")} disabled={busy}>
          {busy ? "…" : "Pause"}
        </Button>
      ) : (
        <Button onClick={() => act("launch")} disabled={busy}>
          {busy ? "…" : status === "paused" ? "Resume" : "Launch"}
        </Button>
      )}
    </div>
  );
}
