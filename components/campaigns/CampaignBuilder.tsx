"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { CampaignPlatform } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  SequenceBuilder,
  newStep,
  type DraftStep,
} from "@/components/campaigns/SequenceBuilder";
import { CAMPAIGN_TEMPLATES, getTemplate } from "@/lib/templates/campaign-templates";

export interface AccountOption {
  id: string;
  platform: string;
  label: string;
}
export interface LeadOption {
  id: string;
  label: string;
}

export function CampaignBuilder({
  accounts,
  leads,
}: {
  accounts: AccountOption[];
  leads: LeadOption[];
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [platform, setPlatform] = useState<CampaignPlatform>("linkedin");
  const [accountId, setAccountId] = useState<string>(accounts[0]?.id ?? "");
  const [steps, setSteps] = useState<DraftStep[]>([newStep()]);
  const [selectedLeads, setSelectedLeads] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  function applyTemplate(id: string) {
    const t = getTemplate(id);
    if (!t) return;
    setName(t.name);
    setPlatform(t.platform);
    setSteps(
      t.steps.map((s) => ({
        step_type: s.step_type,
        delay_days: s.delay_days,
        only_if_no_reply: s.only_if_no_reply,
        message_template: s.message_template,
        subject_template: s.subject_template ?? "",
      }))
    );
    toast.success(`Loaded template: ${t.name}`);
  }

  function toggleLead(id: string) {
    setSelectedLeads((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function selectAll() {
    setSelectedLeads(new Set(leads.map((l) => l.id)));
  }

  async function save(launch: boolean) {
    if (!name.trim()) return toast.error("Name your campaign");
    if (steps.length === 0) return toast.error("Add at least one step");

    setSaving(true);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          platform,
          connected_account_id: accountId || null,
          steps: steps.map((s) => ({
            step_type: s.step_type,
            delay_days: s.delay_days,
            only_if_no_reply: s.only_if_no_reply,
            message_template: s.message_template || null,
            subject_template: s.subject_template || null,
          })),
          leadIds: [...selectedLeads],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create campaign");

      const id = data.campaign.id as string;
      if (launch) {
        const lr = await fetch(`/api/campaigns/${id}/launch`, { method: "POST" });
        const ld = await lr.json();
        if (!lr.ok) {
          toast.error(`Created, but launch failed: ${ld.error}`);
        } else {
          toast.success(`Launched to ${ld.launched} leads`);
        }
      } else {
        toast.success("Campaign saved as draft");
      }
      router.push(`/campaigns/${id}`);
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Start from a template</CardTitle>
          <CardDescription>
            Proven sequences — value-first, no price, soft CTA. Pick one to
            prefill, then edit.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2">
          {CAMPAIGN_TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => applyTemplate(t.id)}
              className="rounded-md border p-3 text-left text-sm transition-colors hover:bg-muted"
            >
              <p className="font-medium">{t.name}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{t.goal}</p>
              <p className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">
                {t.platform} · {t.steps.length} steps
              </p>
            </button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Basics</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label>Campaign name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Q3 founders outreach"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Channel</Label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as CampaignPlatform)}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              >
                <option value="linkedin">LinkedIn</option>
                <option value="email">Email</option>
                <option value="multi">Multi-channel</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>Sending account</Label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              >
                {accounts.length === 0 ? (
                  <option value="">No accounts connected</option>
                ) : (
                  accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Sequence</CardTitle>
            <CardDescription>Steps run top to bottom.</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSteps([...steps, newStep("linkedin_message")])}
            >
              + Add step
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <SequenceBuilder steps={steps} onChange={setSteps} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Leads</CardTitle>
            <CardDescription>
              {selectedLeads.size} of {leads.length} selected
            </CardDescription>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={selectAll}>
            Select all
          </Button>
        </CardHeader>
        <CardContent>
          {leads.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No leads yet — import some first.
            </p>
          ) : (
            <div className="max-h-64 space-y-1 overflow-y-auto">
              {leads.map((l) => (
                <label
                  key={l.id}
                  className="flex items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted"
                >
                  <input
                    type="checkbox"
                    checked={selectedLeads.has(l.id)}
                    onChange={() => toggleLead(l.id)}
                  />
                  {l.label}
                </label>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => save(false)}
          disabled={saving}
        >
          Save draft
        </Button>
        <Button
          onClick={() => save(true)}
          disabled={saving || accounts.length === 0 || selectedLeads.size === 0}
        >
          {saving ? "Working…" : "Launch campaign"}
        </Button>
      </div>
    </div>
  );
}
