"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function ConnectButton({
  provider,
  label,
  variant = "default",
}: {
  provider: "linkedin" | "gmail";
  label: string;
  variant?: "default" | "outline";
}) {
  const [loading, setLoading] = useState(false);

  async function connect() {
    setLoading(true);
    try {
      const res = await fetch("/api/accounts/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start connection");
      // Redirect to Unipile's hosted auth wizard.
      window.location.href = data.url;
    } catch (err) {
      toast.error((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <Button onClick={connect} disabled={loading} variant={variant}>
      {loading ? "Opening…" : label}
    </Button>
  );
}
