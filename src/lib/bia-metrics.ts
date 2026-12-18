import {
  CRITICALITIES,
  FYS,
  IMPACT_KEYS,
  IMPACT_LABEL,
  STATUSES,
  fyLabel,
  type BiaRecord,
  type Criticality,
  type Fy,
  type ImpactKey,
  type ReviewStatus,
} from "./bia-data";

export const CRIT_RANK: Record<Criticality, number> = { Necessary: 1, Vital: 2, Critical: 3 };

export function pct(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}

export function recordsFor(all: BiaRecord[], fy: Fy, department?: string): BiaRecord[] {
  return all.filter((r) => r.fy === fy && (!department || r.department === department));
}

export function previousFy(fy: Fy): Fy | null {
  const i = FYS.indexOf(fy);
  return i > 0 ? (FYS[i - 1] ?? null) : null;
}

export function byCriticality(records: BiaRecord[], c: Criticality): BiaRecord[] {
  return records.filter((r) => r.criticality === c);
}

export function byStatus(records: BiaRecord[], s: ReviewStatus): BiaRecord[] {
  return records.filter((r) => r.reviewStatus === s);
}

export function isOverdue(r: BiaRecord, asOf: string): boolean {
  return r.reviewStatus !== "Completed" && r.nextReviewDue < asOf;
}

export interface Summary {
  total: number;
  critical: number;
  vital: number;
  necessary: number;
  completed: number;
  inProgress: number;
  pending: number;
  completionPct: number;
}

export function summarise(records: BiaRecord[]): Summary {
  const completed = byStatus(records, "Completed").length;
  return {
    total: records.length,
    critical: byCriticality(records, "Critical").length,
    vital: byCriticality(records, "Vital").length,
    necessary: byCriticality(records, "Necessary").length,
    completed,
    inProgress: byStatus(records, "In Progress").length,
    pending: byStatus(records, "Pending").length,
    completionPct: pct(completed, records.length),
  };
}

export interface DepartmentSummary extends Summary {
  department: string;
  records: BiaRecord[];
}

export function departmentSummaries(records: BiaRecord[]): DepartmentSummary[] {
  const groups = new Map<string, BiaRecord[]>();
  for (const r of records) {
    const list = groups.get(r.department);
    if (list) list.push(r);
    else groups.set(r.department, [r]);
  }
  return [...groups.entries()].map(([department, list]) => ({
    department,
    records: list,
    ...summarise(list),
  }));
}

export interface Movement {
  current: BiaRecord;
  previous: BiaRecord;
}

export interface ImpactChange extends Movement {
  /** Sum of absolute rating changes across the five parameters. */
  delta: number;
  changed: ImpactKey[];
}

export interface Transition {
  from: Criticality;
  to: Criticality;
  movements: Movement[];
}

export interface YearComparison {
  upgraded: Movement[];
  downgraded: Movement[];
  unchanged: Movement[];
  /** In the current year but not the previous one (matched on process ID). */
  added: BiaRecord[];
  /** In the previous year but not the current one. */
  removed: BiaRecord[];
  impactChanged: ImpactChange[];
  transitions: Transition[];
}

/** A change of two or more rating points in total counts as significant. */
export const SIGNIFICANT_IMPACT_DELTA = 2;

/** Compares two years of records. Processes are matched on processId only. */
export function compareYears(current: BiaRecord[], previous: BiaRecord[]): YearComparison {
  const prevById = new Map(previous.map((r) => [r.processId, r]));
  const currentIds = new Set(current.map((r) => r.processId));
  const cmp: YearComparison = {
    upgraded: [],
    downgraded: [],
    unchanged: [],
    added: [],
    removed: previous.filter((p) => !currentIds.has(p.processId)),
    impactChanged: [],
    transitions: [],
  };
  const transitions = new Map<string, Transition>();
  for (const r of current) {
    const p = prevById.get(r.processId);
    if (!p) {
      cmp.added.push(r);
      continue;
    }
    const m: Movement = { current: r, previous: p };
    const diff = CRIT_RANK[r.criticality] - CRIT_RANK[p.criticality];
    if (diff > 0) cmp.upgraded.push(m);
    else if (diff < 0) cmp.downgraded.push(m);
    else cmp.unchanged.push(m);
    if (diff !== 0) {
      const key = `${p.criticality}>${r.criticality}`;
      const t = transitions.get(key);
      if (t) t.movements.push(m);
      else transitions.set(key, { from: p.criticality, to: r.criticality, movements: [m] });
    }
    const changed = IMPACT_KEYS.filter((k) => r.impacts[k] !== p.impacts[k]);
    const delta = changed.reduce((s, k) => s + Math.abs(r.impacts[k] - p.impacts[k]), 0);
    if (delta >= SIGNIFICANT_IMPACT_DELTA) cmp.impactChanged.push({ ...m, delta, changed });
  }
  cmp.transitions = [...transitions.values()];
  return cmp;
}

export function averageImpact(records: BiaRecord[], key: ImpactKey): number {
  if (records.length === 0) return 0;
  return records.reduce((s, r) => s + r.impacts[key], 0) / records.length;
}

export interface ImpactStat {
  key: ImpactKey;
  label: string;
  /** Number of processes at each rating, index 0 = Low … 3 = Severe. */
  levels: [number, number, number, number];
  average: number;
  /** Processes rated High or Severe. */
  highOrAbove: BiaRecord[];
  /** Critical processes rated High or Severe on this parameter. */
  criticalDrivers: BiaRecord[];
}

export function impactStats(records: BiaRecord[]): ImpactStat[] {
  return IMPACT_KEYS.map((key) => {
    const levels: [number, number, number, number] = [0, 0, 0, 0];
    for (const r of records) {
      const v = r.impacts[key];
      if (v === 1) levels[0] += 1;
      else if (v === 2) levels[1] += 1;
      else if (v === 3) levels[2] += 1;
      else levels[3] += 1;
    }
    const highOrAbove = records.filter((r) => r.impacts[key] >= 3);
    return {
      key,
      label: IMPACT_LABEL[key],
      levels,
      average: averageImpact(records, key),
      highOrAbove,
      criticalDrivers: highOrAbove.filter((r) => r.criticality === "Critical"),
    };
  });
}

export function highImpactCount(r: BiaRecord): number {
  return IMPACT_KEYS.filter((k) => r.impacts[k] >= 3).length;
}

/** Processes rated High or Severe on at least `min` parameters. */
export function multiHighImpact(records: BiaRecord[], min = 3): BiaRecord[] {
  return records
    .filter((r) => highImpactCount(r) >= min)
    .sort((a, b) => highImpactCount(b) - highImpactCount(a));
}

export interface YearPoint {
  fy: Fy;
  label: string;
  total: number;
  Critical: number;
  Vital: number;
  Necessary: number;
  upgraded: number;
  downgraded: number;
  added: number;
  removed: number;
  impacts: Record<ImpactKey, number>;
}

export function yearTrend(all: BiaRecord[], department?: string): YearPoint[] {
  return FYS.map((fy) => {
    const records = recordsFor(all, fy, department);
    const prev = previousFy(fy);
    const cmp = prev ? compareYears(records, recordsFor(all, prev, department)) : null;
    const s = summarise(records);
    return {
      fy,
      label: fyLabel(fy),
      total: s.total,
      Critical: s.critical,
      Vital: s.vital,
      Necessary: s.necessary,
      upgraded: cmp?.upgraded.length ?? 0,
      downgraded: cmp?.downgraded.length ?? 0,
      added: cmp?.added.length ?? 0,
      removed: cmp?.removed.length ?? 0,
      impacts: {
        financial: averageImpact(records, "financial"),
        reputational: averageImpact(records, "reputational"),
        regulatory: averageImpact(records, "regulatory"),
        operational: averageImpact(records, "operational"),
        customer: averageImpact(records, "customer"),
      },
    };
  });
}

export const LOW_COMPLETION_PCT = 60;
export const HIGH_CRITICAL_SHARE_PCT = 40;

export interface Insight {
  id: string;
  severity: "high" | "medium" | "info";
  title: string;
  detail: string;
  records: BiaRecord[];
}

export function buildInsights(
  records: BiaRecord[],
  cmp: YearComparison | null,
  asOf: string,
): Insight[] {
  const depts = departmentSummaries(records);
  const low = depts.filter((d) => d.completionPct < LOW_COMPLETION_PCT);
  const concentrated = depts.filter(
    (d) => d.total >= 3 && pct(d.critical, d.total) >= HIGH_CRITICAL_SHARE_PCT,
  );
  const critical = byCriticality(records, "Critical");
  const criticalOpen = critical.filter((r) => r.reviewStatus !== "Completed");
  const overdue = records.filter((r) => isOverdue(r, asOf));
  const criticalOverdue = overdue.filter((r) => r.criticality === "Critical");
  const names = (list: { department: string }[]) => list.map((d) => d.department).join(", ");

  const out: Insight[] = [
    {
      id: "critical-overdue",
      severity: "high",
      title: "Critical processes with overdue reviews",
      detail: criticalOverdue.length
        ? `${criticalOverdue.length} critical process${criticalOverdue.length === 1 ? " is" : "es are"} past the review due date.`
        : "No critical process is past its review due date.",
      records: criticalOverdue,
    },
    {
      id: "critical-open",
      severity: "high",
      title: "Critical processes awaiting annual review",
      detail: criticalOpen.length
        ? `${criticalOpen.length} of ${critical.length} critical processes are not yet reviewed this cycle.`
        : "Every critical process has completed its annual review.",
      records: criticalOpen,
    },
    {
      id: "overdue",
      severity: "high",
      title: "Overdue BIA reviews",
      detail: overdue.length
        ? `${overdue.length} review${overdue.length === 1 ? " is" : "s are"} past the due date across all classifications.`
        : "No reviews are past their due date.",
      records: overdue,
    },
    {
      id: "low-completion",
      severity: "medium",
      title: "Departments with low review completion",
      detail: low.length
        ? `Below ${LOW_COMPLETION_PCT}% complete: ${low.map((d) => `${d.department} (${d.completionPct}%)`).join(", ")}.`
        : `Every department is at or above ${LOW_COMPLETION_PCT}% completion.`,
      records: low.flatMap((d) => d.records.filter((r) => r.reviewStatus !== "Completed")),
    },
    {
      id: "concentration",
      severity: "medium",
      title: "High concentration of critical processes",
      detail: concentrated.length
        ? `${HIGH_CRITICAL_SHARE_PCT}% or more of processes are critical in: ${names(concentrated)}.`
        : `No department has ${HIGH_CRITICAL_SHARE_PCT}% or more of its processes classified critical.`,
      records: concentrated.flatMap((d) => byCriticality(d.records, "Critical")),
    },
  ];

  if (cmp) {
    const newCritical = cmp.added.filter((r) => r.criticality === "Critical");
    out.push(
      {
        id: "new-critical",
        severity: "medium",
        title: "Newly identified critical processes",
        detail: newCritical.length
          ? `${newCritical.length} process${newCritical.length === 1 ? "" : "es"} registered this year entered as critical.`
          : "No newly registered process is classified critical.",
        records: newCritical,
      },
      {
        id: "upgraded",
        severity: "medium",
        title: "Processes upgraded in criticality",
        detail: cmp.upgraded.length
          ? `${cmp.upgraded.length} moved to a higher classification than last year.`
          : "No process moved to a higher classification.",
        records: cmp.upgraded.map((m) => m.current),
      },
      {
        id: "downgraded",
        severity: "info",
        title: "Processes downgraded in criticality",
        detail: cmp.downgraded.length
          ? `${cmp.downgraded.length} moved to a lower classification than last year.`
          : "No process moved to a lower classification.",
        records: cmp.downgraded.map((m) => m.current),
      },
      {
        id: "impact-change",
        severity: "info",
        title: "Significant changes in impact ratings",
        detail: cmp.impactChanged.length
          ? `${cmp.impactChanged.length} process${cmp.impactChanged.length === 1 ? "" : "es"} changed by two or more rating points in total.`
          : "No process changed by two or more rating points.",
        records: cmp.impactChanged.map((m) => m.current),
      },
    );
  }
  return out;
}

export { CRITICALITIES, STATUSES };
