"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function ImportLeads() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  async function upload() {
    if (!file) return;
    setUploading(true);
    const body = new FormData();
    body.append("file", file);

    try {
      const res = await fetch("/api/leads/import", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");
      toast.success(
        `Imported ${data.imported} lead${data.imported === 1 ? "" : "s"}` +
          (data.skipped ? ` (${data.skipped} skipped — no email or LinkedIn URL)` : "")
      );
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      router.push("/leads");
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Upload a CSV</CardTitle>
        <CardDescription>
          Works with Meet Alfred and Vibe Prospecting exports. We map common
          column names automatically (linkedin_url, first_name, company_name,
          email, job_title, …). Rows need at least an email or a LinkedIn URL.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm file:mr-4 file:rounded-md file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-medium file:text-primary-foreground hover:file:opacity-90"
        />
        {file ? (
          <p className="text-sm text-muted-foreground">
            Selected: <span className="font-medium">{file.name}</span> (
            {(file.size / 1024).toFixed(1)} KB)
          </p>
        ) : null}
        <Button onClick={upload} disabled={!file || uploading}>
          {uploading ? "Importing…" : "Import"}
        </Button>
      </CardContent>
    </Card>
  );
}
