import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { formatDateTime } from "@/components/app/status-badge";
import { EmptyNote, Panel, StatTile } from "@/components/bia/shared";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AT_BCMS, PERMISSIONS, PERMISSION_LABEL, ROLES, ROLE_LABEL, type Permission, type Role } from "@/lib/access";
import { LATEST_FY, fyLabel } from "@/lib/bia-data";
import {
  AUDIT_PAGE,
  auditQuery,
  errorText,
  rpc,
  type AdminUser,
  type Assessment,
  type AuditRow,
  type Department,
  type ProcessRow,
} from "@/lib/db";

// ---------- Overview ----------

export function OverviewTab({
  users,
  departments,
  processes,
  assessments,
}: {
  users: AdminUser[];
  departments: Department[];
  processes: ProcessRow[];
  assessments: Assessment[];
}) {
  const recent = useQuery(auditQuery(0, ""));
  const active = users.filter((u) => u.status === "active").length;
  const activeIds = new Set(processes.filter((p) => p.active).map((p) => p.id));
  const year = assessments.filter((a) => a.fy === LATEST_FY && activeIds.has(a.processId));
  const pending = year.filter((a) => AT_BCMS.includes(a.status) || a.status === "pending_head_approval").length;
  const activeProcesses = processes.filter((p) => p.active).length;
  const approved = year.filter((a) => a.status === "final_approved").length;
  const completion = activeProcesses === 0 ? 0 : Math.round((approved / activeProcesses) * 100);

  return (
    <div className="space-y-6">
      <section aria-label="Administrator summary" className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatTile label="Total registered users" value={users.length} hint="All accounts" />
        <StatTile label="Active users" value={active} hint="Can sign in" color="var(--status-completed)" />
        <StatTile label="Inactive users" value={users.length - active} hint="Access switched off" color="var(--status-pending)" />
        <StatTile label="Pending BIA approvals" value={pending} hint={`In review, ${fyLabel(LATEST_FY)}`} color="var(--status-progress)" />
        <StatTile label="Overall BIA completion" value={`${completion}%`} hint={`${approved} of ${activeProcesses} final approved`} />
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Users by role" description="A user with several roles is counted in each.">
          <ul className="divide-y text-sm">
            {ROLES.map((r) => (
              <li key={r} className="flex justify-between py-2">
                <span>{ROLE_LABEL[r]}</span>
                <span className="font-medium tabular-nums">{users.filter((u) => u.roles.includes(r)).length}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Department-wise user distribution" description="By the department on each user's profile.">
          <ul className="divide-y text-sm">
            {departments.map((d) => (
              <li key={d.id} className="flex justify-between py-2">
                <span>{d.name}</span>
                <span className="font-medium tabular-nums">{users.filter((u) => u.departmentId === d.id).length}</span>
              </li>
            ))}
            <li className="flex justify-between py-2 text-muted-foreground">
              <span>No department</span>
              <span className="tabular-nums">{users.filter((u) => !u.departmentId).length}</span>
            </li>
          </ul>
        </Panel>
      </div>
      <Panel title="Recent system activities" description="Latest entries from the audit trail.">
        {recent.data && recent.data.rows.length > 0 ? (
          <ul className="divide-y text-sm">
            {recent.data.rows.slice(0, 10).map((r) => (
              <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2">
                <span className="min-w-0 truncate">
                  <span className="font-medium">{r.action}</span>
                  {r.entity ? ` · ${r.entity}` : ""} · {r.actor_name}
                </span>
                <span className="whitespace-nowrap text-muted-foreground">{formatDateTime(r.created_at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyNote>{recent.isPending ? "Loading…" : "No activity recorded yet."}</EmptyNote>
        )}
      </Panel>
    </div>
  );
}

// ---------- Permission matrix ----------

export function PermissionsTab({ matrix }: { matrix: { role: Role; permission: Permission; allowed: boolean }[] }) {
  const queryClient = useQueryClient();
  const set = useMutation({
    mutationFn: (v: { role: Role; permission: Permission; allowed: boolean }) =>
      rpc("admin_set_permission", { _role: v.role, _permission: v.permission, _allowed: v.allowed }),
    onSuccess: async (_d, v) => {
      toast.success(`${PERMISSION_LABEL[v.permission]} ${v.allowed ? "allowed" : "removed"} for ${ROLE_LABEL[v.role]}.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "permissions"] }),
        queryClient.invalidateQueries({ queryKey: ["access"] }),
      ]);
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const allowed = (role: Role, permission: Permission) =>
    matrix.some((m) => m.role === role && m.permission === permission && m.allowed);

  return (
    <Panel
      title="Role and permission management"
      description="Changes apply immediately on the server. Stage rules always remain: no self-approval, no skipped stage, and users act only within their assigned department or process."
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Permission</TableHead>
              {ROLES.map((r) => (
                <TableHead key={r} className="text-center">
                  {ROLE_LABEL[r]}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {PERMISSIONS.map((p) => (
              <TableRow key={p}>
                <TableCell className="font-medium whitespace-nowrap">{PERMISSION_LABEL[p]}</TableCell>
                {ROLES.map((r) => (
                  <TableCell key={r} className="text-center">
                    <Checkbox
                      aria-label={`${PERMISSION_LABEL[p]} for ${ROLE_LABEL[r]}`}
                      checked={allowed(r, p)}
                      disabled={set.isPending}
                      onCheckedChange={(v) => set.mutate({ role: r, permission: p, allowed: v === true })}
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Panel>
  );
}

// ---------- Audit trail ----------

function Value({ value }: { value: unknown }) {
  if (value === null || value === undefined) return <span className="text-muted-foreground">–</span>;
  if (typeof value !== "object") return <span>{String(value)}</span>;
  return (
    <dl className="space-y-0.5 text-xs">
      {Object.entries(value as Record<string, unknown>).map(([k, v]) => (
        <div key={k} className="flex gap-1">
          <dt className="text-muted-foreground">{k.replace(/_/g, " ")}:</dt>
          <dd className="min-w-0 break-words">
            {v === null ? "–" : Array.isArray(v) ? v.join(", ") || "–" : typeof v === "object" ? JSON.stringify(v) : String(v)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function AuditTab() {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const { data, isPending } = useQuery({ ...auditQuery(page, term), placeholderData: keepPreviousData });
  const rows: AuditRow[] = data?.rows ?? [];
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / AUDIT_PAGE));

  return (
    <Panel title="Audit trail and activity logs" description="Read-only. Entries can never be edited or deleted.">
      <form
        className="mb-4 flex max-w-xl gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(0);
          setTerm(search);
        }}
      >
        <Input
          aria-label="Search the audit trail"
          placeholder="Search by action, user or Process / BIA ID"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="bg-card"
        />
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>
      {rows.length === 0 ? (
        <EmptyNote>{isPending ? "Loading…" : "No entries match."}</EmptyNote>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date and time</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Employee ID</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Process ID / BIA ID</TableHead>
                <TableHead>Previous value</TableHead>
                <TableHead>Updated value</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id} className="align-top">
                  <TableCell className="whitespace-nowrap">{formatDateTime(r.created_at)}</TableCell>
                  <TableCell className="whitespace-nowrap">{r.actor_name}</TableCell>
                  <TableCell className="whitespace-nowrap">{r.employee_id ?? "–"}</TableCell>
                  <TableCell className="font-medium whitespace-nowrap">{r.action}</TableCell>
                  <TableCell className="whitespace-nowrap">{r.entity ?? "–"}</TableCell>
                  <TableCell className="max-w-64">
                    <Value value={r.previous_value} />
                  </TableCell>
                  <TableCell className="max-w-64">
                    <Value value={r.new_value} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <div className="mt-4 flex items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">
          {total} entries · page {page + 1} of {pages}
        </span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      </div>
    </Panel>
  );
}
