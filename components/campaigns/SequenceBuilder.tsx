"use client";

import type { StepType } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export interface DraftStep {
  step_type: StepType;
  delay_days: number;
  only_if_no_reply: boolean;
  message_template: string;
  subject_template: string;
}

const STEP_LABELS: Record<StepType, string> = {
  connection_request: "LinkedIn connection request",
  linkedin_message: "LinkedIn message",
  email: "Email",
  wait: "Wait",
  engage_profile: "Engage profile",
};

const TOKENS = ["first_name", "last_name", "company_name", "job_title"];

export function newStep(step_type: StepType = "connection_request"): DraftStep {
  return {
    step_type,
    delay_days: 0,
    only_if_no_reply: true,
    message_template: "",
    subject_template: "",
  };
}

export function SequenceBuilder({
  steps,
  onChange,
}: {
  steps: DraftStep[];
  onChange: (steps: DraftStep[]) => void;
}) {
  function update(i: number, patch: Partial<DraftStep>) {
    onChange(steps.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  }
  function remove(i: number) {
    onChange(steps.filter((_, idx) => idx !== i));
  }
  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= steps.length) return;
    const next = [...steps];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  }

  return (
    <div className="space-y-3">
      {steps.map((step, i) => {
        const limit = step.step_type === "connection_request" ? 300 : 5000;
        const over = step.message_template.length > limit;
        return (
          <Card key={i}>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                  {i + 1}
                </span>
                <select
                  value={step.step_type}
                  onChange={(e) =>
                    update(i, { step_type: e.target.value as StepType })
                  }
                  className="rounded-md border bg-background px-2 py-1 text-sm"
                >
                  {Object.entries(STEP_LABELS).map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                >
                  ↑
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => move(i, 1)}
                  disabled={i === steps.length - 1}
                >
                  ↓
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => remove(i)}
                >
                  ✕
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Label className="text-xs">Wait (days)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={60}
                    value={step.delay_days}
                    onChange={(e) =>
                      update(i, { delay_days: Number(e.target.value) })
                    }
                    className="h-8 w-20"
                  />
                </div>
                {i > 0 ? (
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={step.only_if_no_reply}
                      onChange={(e) =>
                        update(i, { only_if_no_reply: e.target.checked })
                      }
                    />
                    Only if no reply
                  </label>
                ) : null}
              </div>

              {step.step_type === "email" ? (
                <div className="space-y-1">
                  <Label className="text-xs">Subject</Label>
                  <Input
                    value={step.subject_template}
                    onChange={(e) =>
                      update(i, { subject_template: e.target.value })
                    }
                    placeholder="Quick question, {{first_name}}"
                    className="h-8"
                  />
                </div>
              ) : null}

              {step.step_type === "wait" || step.step_type === "engage_profile" ? (
                <p className="text-xs text-muted-foreground">
                  No message — this step just {step.step_type === "wait" ? "waits" : "engages the profile"}.
                </p>
              ) : (
                <div className="space-y-1">
                  <Label className="text-xs">Message</Label>
                  <Textarea
                    value={step.message_template}
                    onChange={(e) =>
                      update(i, { message_template: e.target.value })
                    }
                    placeholder="Hi {{first_name}}, …"
                    rows={4}
                  />
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Tokens: {TOKENS.map((t) => `{{${t}}}`).join(" ")}</span>
                    <span className={over ? "text-destructive" : ""}>
                      {step.message_template.length}/{limit}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
