import Link from "next/link";
import type { Lead } from "@/types/database";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

function displayName(lead: Lead) {
  return (
    lead.full_name ||
    [lead.first_name, lead.last_name].filter(Boolean).join(" ") ||
    "—"
  );
}

export function LeadTable({ leads }: { leads: Lead[] }) {
  if (leads.length === 0) {
    return (
      <Card>
        <CardContent className="py-16 text-center">
          <p className="text-sm text-muted-foreground">
            No leads yet. Import a CSV to get started.
          </p>
          <Link
            href="/leads/import"
            className="mt-3 inline-block text-sm font-medium underline"
          >
            Import leads
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Company</TableHead>
            <TableHead>Title</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>LinkedIn</TableHead>
            <TableHead>Source</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {leads.map((lead) => (
            <TableRow key={lead.id}>
              <TableCell className="font-medium">{displayName(lead)}</TableCell>
              <TableCell>{lead.company_name || "—"}</TableCell>
              <TableCell>{lead.job_title || "—"}</TableCell>
              <TableCell className="text-muted-foreground">
                {lead.email || "—"}
              </TableCell>
              <TableCell>
                {lead.linkedin_url ? (
                  <a
                    href={lead.linkedin_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm underline"
                  >
                    Profile
                  </a>
                ) : (
                  "—"
                )}
              </TableCell>
              <TableCell>
                {lead.source ? (
                  <Badge variant="secondary">{lead.source}</Badge>
                ) : (
                  "—"
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
