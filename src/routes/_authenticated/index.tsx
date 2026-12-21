import { createFileRoute, redirect } from "@tanstack/react-router";
import { FileDown, FileSpreadsheet } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { CriticalitySection } from "@/components/bia/criticality-section";
import { DepartmentSection } from "@/components/bia/department-section";
import { ImpactSection } from "@/components/bia/impact-section";
import { InsightsSection } from "@/components/bia/insights-section";
import { ProcessDialog, type DrillState } from "@/components/bia/process-dialog";
import { RegisterSection, filterRegister } from "@/components/bia/register-section";
import { ReviewSection } from "@/components/bia/review-section";
import { CRIT_COLOR, STATUS_COLOR, StatTile, formatDate, type Drill } from "@/components/bia/shared";
import { YoySection } from "@/components/bia/yoy-section";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AS_OF,
  BIA_RECORDS,
  DEPARTMENTS,
  FYS,
  LATEST_FY,
  fyLabel,
  type Criticality,
  type Fy,
} from "@/lib/bia-data";
import { can, dashboardDepartments } from "@/lib/access";
import { exportRegisterToExcel } from "@/lib/bia-export";
import { rpc } from "@/lib/db";
import {
  buildInsights,
  byCriticality,
  byStatus,
  compareYears,
  previousFy,
  recordsFor,
  summarise,
} from "@/lib/bia-metrics";

const searchSchema = z.object({
  fy: z.string().optional(),
  dept: z.string().optional(),
  tab: z.string().optional(),
  owner: z.string().optional(),
  crit: z.string().optional(),
  status: z.string().optional(),
  q: z.string().optional(),
});
type DashboardSearch = z.infer<typeof searchSchema>;
const SEARCH_KEYS = ["fy", "dept", "tab", "owner", "crit", "status", "q"] as const;

const TABS = [
  { id: "criticality", label: "Criticality" },
  { id: "impact", label: "Impact" },
  { id: "review", label: "Review status" },
  { id: "yoy", label: "Year-on-year" },
  { id: "departments", label: "Departments" },
  { id: "register", label: "Register" },
  { id: "insights", label: "Insights" },
] as const;

const DESCRIPTION =
  "Annual Business Impact Analysis review: process criticality, impact assessments, review status and year-on-year changes.";

export const Route = createFileRoute("/_authenticated/")({
  validateSearch: searchSchema,
  beforeLoad: ({ context }) => {
    const departments = dashboardDepartments(context.access);
    if (!can(context.access, "history") || (departments !== "all" && departments.length === 0)) {
      throw redirect({ to: "/workspace" });
    }
  },
  head: () => ({
    meta: [
      { title: "BIA Annual Review Dashboard" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "BIA Annual Review Dashboard" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [drill, setDrill] = useState<DrillState | null>(null);
  const [exporting, setExporting] = useState(false);

  const { access } = Route.useRouteContext();
  const scope_ = dashboardDepartments(access);
  const allowedDepartments = scope_ === "all" ? DEPARTMENTS : DEPARTMENTS.filter((d) => scope_.includes(d));
  const restricted = scope_ !== "all";
  const canDownload = can(access, "download");

  const fy: Fy = FYS.find((f) => f === search.fy) ?? LATEST_FY;
  const department =
    allowedDepartments.find((d) => d === search.dept) ?? (restricted ? allowedDepartments[0] : undefined);
  const tab = TABS.find((t) => t.id === search.tab)?.id ?? "criticality";

  const setSearch = (patch: { [K in keyof DashboardSearch]?: string | undefined }) => {
    void navigate({
      to: ".",
      replace: true,
      resetScroll: false,
      search: (prev) => {
        const merged = { ...prev, ...patch };
        const next: DashboardSearch = {};
        for (const key of SEARCH_KEYS) {
          const value = merged[key];
          if (value) next[key] = value;
        }
        return next;
      },
    });
  };

  const onDrill: Drill = (title, records, note) =>
    setDrill(note ? { title, records, note } : { title, records });

  const data = useMemo(() => {
    const records = recordsFor(BIA_RECORDS, fy, department);
    const prev = previousFy(fy);
    const previous = prev ? recordsFor(BIA_RECORDS, prev, department) : [];
    const cmp = prev ? compareYears(records, previous) : null;
    return {
      records,
      summary: summarise(records),
      insights: buildInsights(records, cmp, AS_OF),
      previousCriticality: new Map<string, Criticality>(
        previous.map((r) => [r.processId, r.criticality]),
      ),
    };
  }, [fy, department]);
  const { records, summary, insights, previousCriticality } = data;

  const registerFilters = {
    owner: search.owner,
    crit: search.crit,
    status: search.status,
    q: search.q,
  };
  const registerRows = filterRegister(records, registerFilters);
  const openAlerts = insights.filter((i) => i.severity === "high" && i.records.length > 0).length;

  const scope = `${fyLabel(fy)} · ${department ?? "All departments"}`;

  const handlePdf = () => {
    void rpc("log_event", { _action: "report_download", _detail: `Annual review (PDF) · ${scope}` }).catch(() => undefined);
    window.print();
  };

  const handleExcel = async () => {
    setExporting(true);
    try {
      const rows = tab === "register" ? registerRows : records;
      await rpc("log_event", { _action: "report_download", _detail: `Annual review register (Excel) · ${scope}` });
      await exportRegisterToExcel(rows, previousCriticality, fy);
      toast.success(`Excel file downloaded with ${rows.length} processes.`);
    } catch {
      toast.error("The Excel file could not be created. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-header text-header-foreground">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-5 px-4 py-6 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-[0.18em] text-header-muted uppercase">
              Business Continuity Management
            </p>
            <h1 className="mt-1 font-display text-3xl leading-tight font-semibold sm:text-4xl">
              Business Impact Analysis — Annual Review
            </h1>
            <p className="mt-2 text-sm text-header-muted">
              {scope} · Position as of {formatDate(AS_OF)} ·{" "}
              <span className="rounded bg-header-foreground/15 px-1.5 py-0.5 font-medium text-header-foreground">
                Sample data
              </span>
            </p>
          </div>
          <div className="flex flex-col gap-2 text-foreground sm:flex-row sm:flex-wrap sm:items-center lg:shrink-0 lg:flex-nowrap print:hidden">
            <Select value={fy} onValueChange={(v) => setSearch({ fy: v === LATEST_FY ? undefined : v })}>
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
            <Select
              value={department ?? "all"}
              onValueChange={(v) => setSearch({ dept: v === "all" ? undefined : v, owner: undefined })}
            >
              <SelectTrigger aria-label="Department" className="bg-card sm:w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {restricted ? null : <SelectItem value="all">All departments</SelectItem>}
                {allowedDepartments.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {canDownload ? (
              <>
                <Button variant="secondary" onClick={handlePdf}>
                  <FileDown />
                  Export PDF
                </Button>
                <Button variant="secondary" onClick={handleExcel} disabled={exporting}>
                  <FileSpreadsheet />
                  {exporting ? "Preparing…" : "Export Excel"}
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-6">
        <section aria-label="Executive summary" className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
          <StatTile
            label="Total processes"
            value={summary.total}
            hint="Registered in the BIA"
            onClick={() => onDrill("All business processes", records)}
          />
          <StatTile
            label="Critical"
            value={summary.critical}
            color={CRIT_COLOR.Critical}
            hint="Classified critical"
            onClick={() => onDrill("Critical processes", byCriticality(records, "Critical"))}
          />
          <StatTile
            label="Necessary"
            value={summary.necessary}
            color={CRIT_COLOR.Necessary}
            hint="Classified necessary"
            onClick={() => onDrill("Necessary processes", byCriticality(records, "Necessary"))}
          />
          <StatTile
            label="Vital"
            value={summary.vital}
            color={CRIT_COLOR.Vital}
            hint="Classified vital"
            onClick={() => onDrill("Vital processes", byCriticality(records, "Vital"))}
          />
          <StatTile
            label="Review completed"
            value={
              <>
                {summary.completed}
                <span className="ml-2 font-sans text-base font-medium text-muted-foreground">
                  {summary.completionPct}%
                </span>
              </>
            }
            color={STATUS_COLOR.Completed}
            hint="Annual review done"
            onClick={() => onDrill("Review completed", byStatus(records, "Completed"))}
          />
          <StatTile
            label="In progress"
            value={summary.inProgress}
            color={STATUS_COLOR["In Progress"]}
            hint="Currently under review"
            onClick={() => onDrill("Review in progress", byStatus(records, "In Progress"))}
          />
          <StatTile
            label="Review pending"
            value={summary.pending}
            color={STATUS_COLOR.Pending}
            hint="Not yet started"
            onClick={() => onDrill("Review pending", byStatus(records, "Pending"))}
          />
        </section>

        <Tabs value={tab} onValueChange={(v) => setSearch({ tab: v === "criticality" ? undefined : v })}>
          <div className="overflow-x-auto print:hidden">
            <TabsList className="h-auto justify-start gap-1 bg-secondary p-1">
              {TABS.map((t) => (
                <TabsTrigger key={t.id} value={t.id} className="px-3 py-1.5">
                  {t.label}
                  {t.id === "insights" && openAlerts > 0 ? (
                    <span className="ml-1.5 rounded-full bg-destructive px-1.5 text-xs text-destructive-foreground tabular-nums">
                      {openAlerts}
                    </span>
                  ) : null}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          <h2 className="mt-2 hidden font-display text-2xl font-semibold print:block">
            {TABS.find((t) => t.id === tab)?.label}
          </h2>

          <TabsContent value="criticality" className="mt-4">
            <CriticalitySection records={records} onDrill={onDrill} />
          </TabsContent>
          <TabsContent value="impact" className="mt-4">
            <ImpactSection records={records} onDrill={onDrill} />
          </TabsContent>
          <TabsContent value="review" className="mt-4">
            <ReviewSection records={records} onDrill={onDrill} />
          </TabsContent>
          <TabsContent value="yoy" className="mt-4">
            <YoySection all={BIA_RECORDS} fy={fy} department={department} onDrill={onDrill} />
          </TabsContent>
          <TabsContent value="departments" className="mt-4">
            <DepartmentSection records={records} onDrill={onDrill} />
          </TabsContent>
          <TabsContent value="register" className="mt-4">
            <RegisterSection
              records={records}
              filtered={registerRows}
              previousCriticality={previousCriticality}
              filters={registerFilters}
              onFilter={setSearch}
            />
          </TabsContent>
          <TabsContent value="insights" className="mt-4">
            <InsightsSection insights={insights} onDrill={onDrill} />
          </TabsContent>
        </Tabs>

        <footer className="border-t pt-4 text-xs text-muted-foreground">
          All figures are calculated from the process register for {scope}. Year-on-year movements
          match processes on their unique process ID. Impact ratings: Low, Moderate, High, Severe.
        </footer>
      </main>

      <ProcessDialog state={drill} onClose={() => setDrill(null)} />
    </div>
  );
}
