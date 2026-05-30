"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { PLANS, CREDIT_PACKS, yearlyMonthly } from "@/lib/plans";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function PricingTable({ currentPlan }: { currentPlan?: string }) {
  const [yearly, setYearly] = useState(true);
  const router = useRouter();

  const [loading, setLoading] = useState<string | null>(null);

  async function choose(planId: string) {
    if (planId === "free") {
      router.push("/signup");
      return;
    }
    setLoading(planId);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: planId,
          period: yearly ? "yearly" : "monthly",
        }),
      });
      if (res.status === 401) {
        router.push("/signup?next=/pricing");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Checkout failed");
      window.location.href = data.url; // Stripe Checkout
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-8">
      {/* Billing period toggle */}
      <div className="flex items-center justify-center gap-3">
        <button
          onClick={() => setYearly(false)}
          className={`text-sm font-medium ${!yearly ? "text-foreground" : "text-muted-foreground"}`}
        >
          Monthly
        </button>
        <button
          onClick={() => setYearly((v) => !v)}
          className="relative h-6 w-11 rounded-full bg-primary transition-colors"
          aria-label="Toggle billing period"
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-background transition-transform ${yearly ? "translate-x-5" : "translate-x-0.5"}`}
          />
        </button>
        <button
          onClick={() => setYearly(true)}
          className={`text-sm font-medium ${yearly ? "text-foreground" : "text-muted-foreground"}`}
        >
          Yearly <span className="text-primary">(2 months free)</span>
        </button>
      </div>

      {/* Plans */}
      <div className="grid gap-6 md:grid-cols-3">
        {PLANS.map((plan) => {
          const isCurrent = currentPlan === plan.id;
          const price = yearly ? yearlyMonthly(plan) : plan.priceMonthly;
          const featured = plan.id === "starter";
          return (
            <Card
              key={plan.id}
              className={featured ? "border-primary shadow-md" : undefined}
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{plan.name}</CardTitle>
                  {featured ? <Badge>Most popular</Badge> : null}
                </div>
                <CardDescription>{plan.tagline}</CardDescription>
                <div className="pt-2">
                  <span className="text-3xl font-bold">${price}</span>
                  <span className="text-sm text-muted-foreground">
                    {plan.priceMonthly === 0 ? "" : "/mo"}
                    {yearly && plan.priceMonthly > 0 ? ", billed yearly" : ""}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-sm">
                  {plan.highlights.map((h) => (
                    <li key={h} className="flex gap-2">
                      <span className="text-primary">✓</span>
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  className="w-full"
                  variant={featured ? "default" : "outline"}
                  disabled={isCurrent || loading === plan.id}
                  onClick={() => choose(plan.id)}
                >
                  {loading === plan.id
                    ? "Opening…"
                    : isCurrent
                      ? "Current plan"
                      : plan.id === "free"
                        ? "Get started"
                        : `Choose ${plan.name}`}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* One-time credit packs */}
      <div>
        <h3 className="mb-3 text-center text-sm font-medium text-muted-foreground">
          Need more credits? One-time top-ups (no subscription)
        </h3>
        <div className="grid gap-4 sm:grid-cols-3">
          {CREDIT_PACKS.map((p) => (
            <Card key={p.id}>
              <CardContent className="flex items-center justify-between py-4">
                <div>
                  <p className="font-medium">{p.credits.toLocaleString()} credits</p>
                  <p className="text-xs text-muted-foreground">one-time</p>
                </div>
                <div className="text-right">
                  <p className="font-bold">${p.price}</p>
                  <Button size="sm" variant="outline" className="mt-1">
                    Buy
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
