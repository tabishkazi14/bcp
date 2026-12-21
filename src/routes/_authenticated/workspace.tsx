import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect, type ErrorComponentProps } from "@tanstack/react-router";
import { FileSpreadsheet } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { RouteError } from "@/components/app/access-denied";
import { AssessmentTable } from "@/components/app/assessment-table";
import { EmptyNote, Panel, StatTile } from "@/components/bia/shared";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ROLE_LABEL, STATUS_LABEL, can, hasBusinessRole } from "@/lib/access";
import { FYS, IMPACT_KEYS, IMPACT_LABEL, LATEST_FY, fyLabel, impactLevel, type Fy } from "@/lib/bia-data";
import { buildBoards } from "@/lib/boards";
import { assessmentsQuery, errorText, processesQuery, rpc, type Assessment } from "@/lib/db";

const DESCRIPTION = "Your BIA assessments, reviews and approvals for the annual review cycle.";

export const Route = createFileRoute("/_authenticated/workspace")({
  validateSearch: (s: Record<string, unknown>): { fy?: string; role?: string } => {
    const fy = s["fy"];
    const role = s["role"];
    return {
      ...(typeof fy === "string" ? { fy } : {}),
      ...(typeof role === "string" ? { role } : {}),
    };
  },
  beforeLoad: ({ context }) => {
    if (context.access.active && context.access.roles.length > 0 && !hasBusinessRole(context.access)) {
      throw redirect({ to: "/admin" });
    }
  },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(assessmentsQuery),
      context.queryClient.ensureQueryData(processesQuery),
    ]),
  head: () => ({
    meta: [
      { title: "My workspace · BIA Annual Review" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "My workspace · BIA Annual Review" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: ({ error }: ErrorComponentProps) => <RouteError message={errorText(error)} />,
  notFoundComponent: () => <RouteError message="That page does not exist." />,
  component: Workspace,
});

async function exportAssessments(rows: Assessment[], fy: Fy) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const header = [
    "BIA ID",
    "Process ID",
    "Business Process Name",
    "Department",
    ...IMPACT_KEYS.map((k) => `${IMPACT_LABEL[k]} Impact`),
    "Criticality Classification",
    "Status",
    "Submitted By",
    "BCMS Reviewed By",
    "Final Approved By",
    "Final Approved On",
  ].map((value) => ({ value, fontWeight: "bold" as const }));
  const body = rows.map((r) =>
    [
      r.biaCode,
      r.processCode,
      r.processName,
      r.department,
      ...IMPACT_KEYS.map((k) => (r.impacts[k] ? impactLevel(r.impacts[k]) : "")),
      r.criticality ?? "",
      STATUS_LABEL[r.status],
      r.submittedByName ?? "",
      r.bcmsReviewedByName ?? "",
      r.finalApprovedByName ?? "",
      r.finalApprovedAt ? r.finalApprovedAt.slice(0, 10) : "",
    ].map((value) => ({ value })),
  );
  const blob = await writeXlsxFile([header, ...body], { sheet: `BIA ${fy}` }).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `bia-assessments-${fy}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function Workspace() {
  const { access } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const { data: all } = useSuspenseQuery(assessmentsQuery);
  const { data: processes } = useSuspenseQuery(processesQuery);
  const [selected, setSelected] = useState<string | null>(null);

  const fy: Fy = FYS.find((f) => f === search.fy) ?? LATEST_FY;
  const boards = buildBoards(
    access,
    all.filter((a) => a.fy === fy),
    processes,
  );
  const board = boards.find((b) => b.role === search.role) ?? boards[0];
  const tile = board?.tiles.find((t) => t.label === selected);
  const editable = fy === LATEST_FY;

  const start = useMutation({
    mutationFn: (processId: string) =>
      rpc<string>("save_assessment", {
        _process_id: processId,
        _fy: fy,
        _financial: null,
        _reputational: null,
        _regulatory: null,
        _operational: null,
        _customer: null,
        _justification: "",
        _comments: "",
      }),
    onSuccess: async (id) => {
      await queryClient.invalidateQueries({ queryKey: ["assessments"] });
      void navigate({ to: "/assessments/$id", params: { id } });
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const download = async (rows: Assessment[]) => {
    try {
      await rpc("log_event", { _action: "report_download", _detail: `BIA assessments (Excel) · ${fyLabel(fy)}` });
      await exportAssessments(rows, fy);
      toast.success(`Excel file downloaded with ${rows.length} assessments.`);
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  if (!board) return <RouteError message="No dashboard is available for your role." />;
  const listed = tile ? tile.rows : board.pending;

  return (
    <main className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
            {ROLE_LABEL[board.role]} dashboard
          </p>
          <h1 className="mt-1 font-display text-3xl leading-tight font-semibold">
            Welcome, {access.profile?.fullName || "colleague"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">BIA assessments for {fyLabel(fy)}</p>
        </div>
        <Select
          value={fy}
          onValueChange={(v) => {
            setSelected(null);
            void navigate({ to: ".", search: (prev) => ({ ...prev, fy: v }), replace: true });
          }}
        >
          <SelectTrigger aria-label="Financial year" className="bg-card sm:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FYS.map((f) => (
              <SelectItem key={f} value={f}>
                {fyLabel(f)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </header>

      {boards.length > 1 ? (
        <Tabs
          value={board.role}
          onValueChange={(v) => {
            setSelected(null);
            void navigate({ to: ".", search: (prev) => ({ ...prev, role: v }), replace: true });
          }}
        >
          <TabsList className="h-auto justify-start gap-1 bg-secondary p-1">
            {boards.map((b) => (
              <TabsTrigger key={b.role} value={b.role} className="px-3 py-1.5">
                {ROLE_LABEL[b.role]}
                {b.pending.length + b.notStarted.length > 0 ? (
                  <span className="ml-1.5 rounded-full bg-destructive px-1.5 text-xs text-destructive-foreground tabular-nums">
                    {b.pending.length + b.notStarted.length}
                  </span>
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      ) : null}

      <section aria-label="Summary" className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {board.tiles.map((t) => (
          <StatTile
            key={t.label}
            label={t.label}
            value={t.value ?? t.rows.length}
            hint={t.hint}
            onClick={() => setSelected(t.label === selected ? null : t.label)}
          />
        ))}
      </section>

      {board.role === "process_owner" && board.notStarted.length > 0 ? (
        <Panel
          title="Processes without a BIA this year"
          description={
            editable
              ? "Start the annual assessment for each process assigned to you."
              : "New assessments can only be started for the current financial year."
          }
        >
          <ul className="divide-y">
            {board.notStarted.map((p) => (
              <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{p.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.code} · {p.department}
                  </p>
                </div>
                {editable && can(access, "create") ? (
                  <Button size="sm" disabled={start.isPending} onClick={() => start.mutate(p.id)}>
                    Start BIA
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      <Panel
        title={tile ? tile.label : "Waiting for your action"}
        description={
          tile ? "Select the same card again to return to your pending actions." : "Assessments that need a step from you."
        }
        action={
          can(access, "download") && listed.length > 0 ? (
            <Button variant="secondary" size="sm" onClick={() => void download(listed)}>
              <FileSpreadsheet />
              Export Excel
            </Button>
          ) : null
        }
      >
        <AssessmentTable rows={listed} empty={tile ? "No assessments in this group." : "Nothing is waiting for you right now."} />
      </Panel>

      {board.progress.length > 0 ? (
        <Panel title="Department-wise review completion" description="Final-approved assessments against registered processes.">
          {board.progress.every((d) => d.processes === 0) ? (
            <EmptyNote>No processes are in your scope yet.</EmptyNote>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Department</TableHead>
                  <TableHead className="text-right">Processes</TableHead>
                  <TableHead className="text-right">Final approved</TableHead>
                  <TableHead className="w-1/3">Completion</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {board.progress.map((d) => (
                  <TableRow key={d.department}>
                    <TableCell className="font-medium">{d.department}</TableCell>
                    <TableCell className="text-right tabular-nums">{d.processes}</TableCell>
                    <TableCell className="text-right tabular-nums">{d.approved}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Progress value={d.pct} className="h-2" />
                        <span className="w-10 text-right text-sm tabular-nums">{d.pct}%</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      ) : null}
    </main>
  );
}
