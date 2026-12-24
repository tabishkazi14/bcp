// Roles, permissions and workflow statuses shared by every screen. The database
// enforces the same rules; these helpers only decide what the screens offer.

export const ROLES = ["process_owner", "bcms_coordinator", "department_head", "system_admin"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABEL: Record<Role, string> = {
  process_owner: "Process Owner",
  bcms_coordinator: "BCMS Coordinator",
  department_head: "Department Head",
  system_admin: "System Administrator",
};

export const PERMISSIONS = [
  "view",
  "create",
  "edit",
  "submit",
  "review",
  "return",
  "approve",
  "final_approve",
  "download",
  "history",
] as const;
export type Permission = (typeof PERMISSIONS)[number];
export const PERMISSION_LABEL: Record<Permission, string> = {
  view: "View",
  create: "Create",
  edit: "Edit",
  submit: "Submit",
  review: "Review",
  return: "Return for Correction",
  approve: "Approve",
  final_approve: "Final Approve",
  download: "Download",
  history: "Access Historical Records",
};

export const BIA_STATUSES = [
  "draft",
  "submitted",
  "under_review",
  "returned_to_owner",
  "resubmitted",
  "bcms_approved",
  "pending_head_approval",
  "returned_by_head",
  "final_approved",
  "rejected",
  "revision_required",
] as const;
export type BiaStatus = (typeof BIA_STATUSES)[number];
export const STATUS_LABEL: Record<BiaStatus, string> = {
  draft: "Draft",
  submitted: "Submitted for BCMS Review",
  under_review: "Under BCMS Review",
  returned_to_owner: "Returned to Process Owner",
  resubmitted: "Resubmitted for BCMS Review",
  bcms_approved: "Approved by BCMS Coordinator",
  pending_head_approval: "Pending Department Head Approval",
  returned_by_head: "Returned by Department Head",
  final_approved: "Final Approved",
  rejected: "Rejected",
  revision_required: "Revision Required",
};
export const STATUS_TONE: Record<BiaStatus, string> = {
  draft: "var(--status-pending)",
  submitted: "var(--status-progress)",
  under_review: "var(--status-progress)",
  returned_to_owner: "var(--crit-vital)",
  resubmitted: "var(--status-progress)",
  bcms_approved: "var(--crit-necessary)",
  pending_head_approval: "var(--crit-necessary)",
  returned_by_head: "var(--crit-vital)",
  final_approved: "var(--status-completed)",
  rejected: "var(--crit-critical)",
  revision_required: "var(--crit-vital)",
};

/** Statuses in which the Process Owner may change the assessment. */
export const EDITABLE: readonly BiaStatus[] = [
  "draft",
  "returned_to_owner",
  "returned_by_head",
  "revision_required",
  "rejected",
];
/** Statuses that sit with the BCMS Coordinator. */
export const AT_BCMS: readonly BiaStatus[] = ["submitted", "resubmitted", "under_review"];

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  employeeId: string | null;
  status: string;
}

export interface Access {
  userId: string;
  profile: Profile | null;
  active: boolean;
  roles: Role[];
  permissions: Permission[];
  headDepartments: string[];
  coordinatorOrgWide: boolean;
  coordinatorDepartments: string[];
  ownedProcessIds: string[];
}

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

export function parseAccess(raw: unknown, userId: string): Access {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const p = (o["profile"] && typeof o["profile"] === "object" ? o["profile"] : null) as Record<
    string,
    unknown
  > | null;
  return {
    userId,
    profile: p
      ? {
          id: userId,
          email: String(p["email"] ?? ""),
          fullName: String(p["full_name"] ?? ""),
          employeeId: typeof p["employee_id"] === "string" ? p["employee_id"] : null,
          status: String(p["status"] ?? "inactive"),
        }
      : null,
    active: o["active"] === true,
    roles: strings(o["roles"]).filter((r): r is Role => (ROLES as readonly string[]).includes(r)),
    permissions: strings(o["permissions"]).filter((r): r is Permission =>
      (PERMISSIONS as readonly string[]).includes(r),
    ),
    headDepartments: strings(o["head_departments"]),
    coordinatorOrgWide: o["coordinator_org_wide"] === true,
    coordinatorDepartments: strings(o["coordinator_departments"]),
    ownedProcessIds: strings(o["owned_process_ids"]),
  };
}

export const hasRole = (a: Access, role: Role) => a.active && a.roles.includes(role);
export const can = (a: Access, p: Permission) => a.active && a.permissions.includes(p);
export const hasBusinessRole = (a: Access) =>
  hasRole(a, "process_owner") || hasRole(a, "bcms_coordinator") || hasRole(a, "department_head");

/** Where a user lands after signing in. */
export function landingPath(a: Access): "/workspace" | "/admin" {
  return hasRole(a, "system_admin") && !hasBusinessRole(a) ? "/admin" : "/workspace";
}

/** Departments a user may see on the annual review dashboard; "all" for organisation-wide access. */
export function dashboardDepartments(a: Access): string[] | "all" {
  if (hasRole(a, "system_admin")) return "all";
  if (hasRole(a, "bcms_coordinator") && a.coordinatorOrgWide) return "all";
  const set = new Set<string>();
  if (hasRole(a, "department_head")) a.headDepartments.forEach((d) => set.add(d));
  if (hasRole(a, "bcms_coordinator")) a.coordinatorDepartments.forEach((d) => set.add(d));
  return [...set];
}

export interface AssessmentScope {
  status: BiaStatus;
  processId: string;
  department: string;
  createdBy: string;
  submittedBy: string | null;
}

export const isOwnerOf = (a: Access, s: AssessmentScope) =>
  hasRole(a, "process_owner") && a.ownedProcessIds.includes(s.processId);
export const isCoordinatorFor = (a: Access, department: string) =>
  hasRole(a, "bcms_coordinator") && (a.coordinatorOrgWide || a.coordinatorDepartments.includes(department));
export const isHeadOf = (a: Access, department: string) =>
  hasRole(a, "department_head") && a.headDepartments.includes(department);

export type WorkflowAction =
  | "edit"
  | "submit"
  | "start_review"
  | "bcms_approve"
  | "bcms_return"
  | "head_approve"
  | "head_return"
  | "head_reject"
  | "open_revision"
  | "comment";

/** Actions the screens offer for one assessment. Mirrors the checks the database runs. */
export function availableActions(a: Access, s: AssessmentScope): WorkflowAction[] {
  const out: WorkflowAction[] = [];
  const own = s.createdBy === a.userId || s.submittedBy === a.userId;
  const owner = isOwnerOf(a, s);
  const coordinator = isCoordinatorFor(a, s.department);
  const head = isHeadOf(a, s.department);

  if (owner && EDITABLE.includes(s.status)) {
    if (can(a, "edit")) out.push("edit");
    if (can(a, "submit")) out.push("submit");
  }
  if (coordinator && !own) {
    if ((s.status === "submitted" || s.status === "resubmitted") && can(a, "review")) out.push("start_review");
    if (AT_BCMS.includes(s.status)) {
      if (can(a, "approve")) out.push("bcms_approve");
      if (can(a, "return")) out.push("bcms_return");
    }
  }
  if (head && !own && s.status === "pending_head_approval") {
    if (can(a, "final_approve")) out.push("head_approve", "head_reject");
    if (can(a, "return")) out.push("head_return");
  }
  if (
    s.status === "final_approved" &&
    (hasRole(a, "system_admin") || (coordinator && can(a, "approve")))
  ) {
    out.push("open_revision");
  }
  if (s.status !== "final_approved" && (owner || head || (coordinator && can(a, "review")))) {
    out.push("comment");
  }
  return out;
}

/** A BIA becomes overdue the day after its own due date, while a review stage is pending. */
export function isReviewOverdue(status: BiaStatus, dueDate: string | null, today: string): boolean {
  return dueDate !== null && dueDate < today && (AT_BCMS.includes(status) || status === "pending_head_approval");
}
