import { Link } from "@tanstack/react-router";

import { WorkflowBadge, formatDateTime } from "@/components/app/status-badge";
import { CritBadge, EmptyNote } from "@/components/bia/shared";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isReviewOverdue } from "@/lib/access";
import { CRITICALITIES, type Criticality } from "@/lib/bia-data";
import type { Assessment } from "@/lib/db";

export function asCriticality(value: string | null): Criticality | null {
  return CRITICALITIES.find((c) => c === value) ?? null;
}

export function AssessmentTable({ rows, empty }: { rows: Assessment[]; empty: string }) {
  if (rows.length === 0) return <EmptyNote>{empty}</EmptyNote>;
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>BIA ID</TableHead>
            <TableHead>Business process</TableHead>
            <TableHead>Department</TableHead>
            <TableHead>Classification</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Review due</TableHead>
            <TableHead>Submitted by</TableHead>
            <TableHead>Last updated</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((a) => {
            const crit = asCriticality(a.criticality);
            return (
              <TableRow key={a.id}>
                <TableCell className="font-medium whitespace-nowrap">
                  <Link to="/assessments/$id" params={{ id: a.id }} className="text-primary hover:underline">
                    {a.biaCode}
                  </Link>
                </TableCell>
                <TableCell className="min-w-48">{a.processName}</TableCell>
                <TableCell className="whitespace-nowrap">{a.department}</TableCell>
                <TableCell>{crit ? <CritBadge value={crit} /> : "–"}</TableCell>
                <TableCell>
                  <WorkflowBadge status={a.status} />
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {a.reviewDueDate ?? "–"}
                  {isReviewOverdue(a.status, a.reviewDueDate, new Date().toISOString().slice(0, 10)) ? <span className="ml-2 text-xs font-medium text-destructive">Overdue</span> : null}
                </TableCell>
                <TableCell className="whitespace-nowrap">{a.submittedByName ?? "–"}</TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(a.updatedAt)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
