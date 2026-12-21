import {
  AT_BCMS,
  EDITABLE,
  hasRole,
  isCoordinatorFor,
  isHeadOf,
  type Access,
  type BiaStatus,
  type Role,
} from "@/lib/access";
import type { Assessment, ProcessRow } from "@/lib/db";

export interface Tile {
  label: string;
  hint: string;
  rows: Assessment[];
  /** Shown instead of the number of rows, e.g. a percentage or a process count. */
  value?: string | number;
  color?: string;
}
export interface DepartmentProgress {
  department: string;
  processes: number;
  approved: number;
  pct: number;
}
export interface Board {
  role: Exclude<Role, "system_admin">;
  tiles: Tile[];
  /** Assessments waiting for this user in this role. */
  pending: Assessment[];
  /** Assigned processes with no assessment yet in the year (Process Owner only). */
  notStarted: ProcessRow[];
  progress: DepartmentProgress[];
}

const within = (rows: Assessment[], statuses: readonly BiaStatus[]) => rows.filter((r) => statuses.includes(r.status));
const RETURNED: readonly BiaStatus[] = ["returned_to_owner", "returned_by_head", "revision_required", "rejected"];
const pctOf = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 100));

function progress(rows: Assessment[], processes: ProcessRow[]): DepartmentProgress[] {
  const departments = [...new Set(processes.map((p) => p.department))].sort();
  return departments.map((department) => {
    const total = processes.filter((p) => p.department === department).length;
    const approved = rows.filter((r) => r.department === department && r.status === "final_approved").length;
    return { department, processes: total, approved, pct: pctOf(approved, total) };
  });
}

/** Builds one dashboard per business role the user holds, from the rows they are allowed to see. */
export function buildBoards(access: Access, yearRows: Assessment[], allProcesses: ProcessRow[]): Board[] {
  const boards: Board[] = [];
  const processes = allProcesses.filter((p) => p.active);

  if (hasRole(access, "process_owner")) {
    const mine = processes.filter((p) => access.ownedProcessIds.includes(p.id));
    const rows = yearRows.filter((r) => access.ownedProcessIds.includes(r.processId));
    const notStarted = mine.filter((p) => !rows.some((r) => r.processId === p.id));
    const pending = within(rows, EDITABLE);
    boards.push({
      role: "process_owner",
      pending,
      notStarted,
      progress: [],
      tiles: [
        { label: "My assigned processes", hint: "Processes you own", rows, value: mine.length },
        { label: "Total BIA assessments", hint: "Started this year", rows },
        { label: "Draft assessments", hint: "Not yet submitted", rows: within(rows, ["draft"]) },
        { label: "Submitted for review", hint: "With the BCMS Coordinator", rows: within(rows, AT_BCMS) },
        { label: "Returned for correction", hint: "Need your changes", rows: within(rows, RETURNED) },
        { label: "Final approved", hint: "Locked for the year", rows: within(rows, ["final_approved"]) },
        {
          label: "Pending actions",
          hint: "To start, complete or correct",
          rows: pending,
          value: pending.length + notStarted.length,
        },
      ],
    });
  }

  if (hasRole(access, "bcms_coordinator")) {
    const rows = yearRows.filter((r) => isCoordinatorFor(access, r.department) && r.status !== "draft");
    const scoped = processes.filter((p) => isCoordinatorFor(access, p.department));
    const pending = within(rows, AT_BCMS).filter(
      (r) => r.createdBy !== access.userId && r.submittedBy !== access.userId,
    );
    boards.push({
      role: "bcms_coordinator",
      pending,
      notStarted: [],
      progress: progress(rows, scoped),
      tiles: [
        { label: "Total BIA submissions", hint: "Received this year", rows },
        { label: "Pending BCMS reviews", hint: "Waiting to be picked up", rows: within(rows, ["submitted", "resubmitted"]) },
        { label: "Reviews in progress", hint: "Under BCMS review", rows: within(rows, ["under_review"]) },
        { label: "Returned to Process Owners", hint: "Awaiting correction", rows: within(rows, ["returned_to_owner"]) },
        {
          label: "Approved by BCMS",
          hint: "Passed the BCMS stage",
          rows: within(rows, ["bcms_approved", "pending_head_approval", "final_approved"]),
        },
        { label: "Pending Department Head", hint: "Awaiting final approval", rows: within(rows, ["pending_head_approval"]) },
        {
          label: "Critical awaiting review",
          hint: "Critical processes at BCMS stage",
          rows: within(rows, AT_BCMS).filter((r) => r.criticality === "Critical"),
        },
      ],
    });
  }

  if (hasRole(access, "department_head")) {
    const rows = yearRows.filter((r) => isHeadOf(access, r.department) && r.status !== "draft");
    const scoped = processes.filter((p) => isHeadOf(access, p.department));
    const approved = within(rows, ["final_approved"]);
    const pending = within(rows, ["pending_head_approval"]).filter(
      (r) => r.createdBy !== access.userId && r.submittedBy !== access.userId,
    );
    boards.push({
      role: "department_head",
      pending,
      notStarted: [],
      progress: progress(rows, scoped),
      tiles: [
        { label: "Total department processes", hint: "In your departments", rows, value: scoped.length },
        { label: "BIA submissions received", hint: "Submitted this year", rows },
        { label: "Pending final approval", hint: "Waiting for your decision", rows: within(rows, ["pending_head_approval"]) },
        { label: "Approved BIA assessments", hint: "Final approved", rows: approved },
        { label: "Returned assessments", hint: "Sent back for correction", rows: within(rows, RETURNED) },
        {
          label: "Critical processes",
          hint: "Classified critical",
          rows: rows.filter((r) => r.criticality === "Critical"),
        },
        {
          label: "Annual review completion",
          hint: "Final approved of all processes",
          rows: approved,
          value: `${pctOf(approved.length, scoped.length)}%`,
        },
      ],
    });
  }
  return boards;
}
