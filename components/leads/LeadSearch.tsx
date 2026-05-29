"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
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

const DEPARTMENTS = [
  "c-suite", "engineering", "sales", "marketing", "product", "finance",
  "operations", "human resources", "it", "data", "legal", "design",
];
const SIZES = [
  "1-10", "11-50", "51-200", "201-500", "501-1000", "1001-5000", "5001-10000", "10001+",
];

interface ResultLead {
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  company_name: string | null;
  job_title: string | null;
  city: string | null;
  country: string | null;
  linkedin_url: string | null;
  website: string | null;
  source: string;
  custom_fields?: Record<string, unknown>;
}

function CheckGroup({
  options,
  selected,
  onToggle,
}: {
  options: string[];
  selected: Set<string>;
  onToggle: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = selected.has(o);
        return (
          <button
            key={o}
            type="button"
            onClick={() => onToggle(o)}
            className={`rounded-full border px-3 py-1 text-xs capitalize transition-colors ${
              on
                ? "border-primary bg-primary text-primary-foreground"
                : "hover:bg-muted"
            }`}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

export function LeadSearch() {
  const router = useRouter();
  const [departments, setDepartments] = useState<Set<string>>(new Set());
  const [sizes, setSizes] = useState<Set<string>>(new Set());
  const [country, setCountry] = useState("");
  const [titles, setTitles] = useState("");
  const [results, setResults] = useState<ResultLead[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);

  function toggleSet(setter: typeof setDepartments) {
    return (v: string) =>
      setter((prev) => {
        const next = new Set(prev);
        if (next.has(v)) next.delete(v);
        else next.add(v);
        return next;
      });
  }

  function buildFilters() {
    const filters: Record<string, { type: "includes"; values: string[] }> = {};
    if (departments.size)
      filters.job_department = { type: "includes", values: [...departments] };
    if (sizes.size)
      filters.company_size = { type: "includes", values: [...sizes] };
    if (country.trim())
      filters.company_country_code = {
        type: "includes",
        values: country.split(",").map((c) => c.trim().toUpperCase()).filter(Boolean),
      };
    const titleList = titles.split(",").map((t) => t.trim()).filter(Boolean);
    if (titleList.length) filters.job_title = { type: "includes", values: titleList };
    return filters;
  }

  async function search() {
    const filters = buildFilters();
    if (Object.keys(filters).length === 0) {
      toast.error("Pick at least one filter");
      return;
    }
    setLoading(true);
    setSelected(new Set());
    try {
      const res = await fetch("/api/leads/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filters, size: 25 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Search failed");
      setResults(data.leads);
      setTotal(data.total);
      setSelected(new Set(data.leads.map((_: ResultLead, i: number) => i)));
      if (data.leads.length === 0) toast.info("No prospects matched.");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function importSelected() {
    const chosen = [...selected].map((i) => results[i]).filter(Boolean);
    if (chosen.length === 0) return toast.error("Select prospects to import");
    setImporting(true);
    try {
      const res = await fetch("/api/leads/import-prospects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leads: chosen }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");
      toast.success(`Imported ${data.imported} leads`);
      router.push("/leads");
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Find prospects</CardTitle>
          <CardDescription>
            Discovery preview is free — you only spend credits if you later
            enrich emails. Powered by Vibe Prospecting (Explorium).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs">Department</Label>
            <CheckGroup
              options={DEPARTMENTS}
              selected={departments}
              onToggle={toggleSet(setDepartments)}
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs">Company size</Label>
            <CheckGroup options={SIZES} selected={sizes} onToggle={toggleSet(setSizes)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">Country code(s) — e.g. US, GB</Label>
              <Input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="US"
                className="h-8"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Job titles (optional, comma-sep)</Label>
              <Input
                value={titles}
                onChange={(e) => setTitles(e.target.value)}
                placeholder="Founder, VP Sales"
                className="h-8"
              />
            </div>
          </div>
          <Button onClick={search} disabled={loading}>
            {loading ? "Searching…" : "Search"}
          </Button>
        </CardContent>
      </Card>

      {results.length > 0 ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">
                {results.length} shown
                {total != null ? ` · ~${total.toLocaleString()} match` : ""}
              </CardTitle>
              <CardDescription>{selected.size} selected</CardDescription>
            </div>
            <Button onClick={importSelected} disabled={importing}>
              {importing ? "Importing…" : `Import ${selected.size}`}
            </Button>
          </CardHeader>
          <CardContent>
            <div className="max-h-[28rem] space-y-1 overflow-y-auto">
              {results.map((r, i) => (
                <label
                  key={i}
                  className="flex items-center gap-3 rounded px-2 py-2 text-sm hover:bg-muted"
                >
                  <input
                    type="checkbox"
                    checked={selected.has(i)}
                    onChange={() =>
                      setSelected((prev) => {
                        const next = new Set(prev);
                        if (next.has(i)) next.delete(i);
                        else next.add(i);
                        return next;
                      })
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{r.full_name || "—"}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[r.job_title, r.company_name].filter(Boolean).join(" · ")}
                      {r.country ? ` · ${r.country}` : ""}
                    </p>
                  </div>
                  {r.linkedin_url ? (
                    <span className="text-xs text-muted-foreground">in</span>
                  ) : null}
                </label>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
