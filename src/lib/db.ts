import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { parseAccess, type BiaStatus, type Role } from "@/lib/access";

type LooseRpc = {
  rpc: (
    fn: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

/** Calls a checked database action; the generated argument types do not allow the nulls drafts need. */
export async function rpc<T = null>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase as unknown as LooseRpc).rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");

function ok<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

/** Read through short API responses: a project cap can be lower than the requested page size. */
export async function readPages<T>(
  read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  limit = Number.POSITIVE_INFINITY,
): Promise<T[]> {
  const rows: T[] = [];
  while (rows.length < limit) {
    const size = Math.min(500, limit - rows.length);
    const result = await read(rows.length, rows.length + size - 1);
    if (result.error) throw new Error(result.error.message);
    const batch = result.data ?? [];
    if (!batch.length) break;
    rows.push(...batch);
  }
  return rows;
}

export const accessQuery = (userId: string) =>
  queryOptions({
    queryKey: ["access", userId],
    queryFn: async () => parseAccess(await rpc<unknown>("my_access"), userId),
    staleTime: 15_000,
  });

export interface Department {
  id: string;
  name: string;
  active: boolean;
}
export const departmentsQuery = queryOptions({
  queryKey: ["departments"],
  queryFn: async (): Promise<Department[]> =>
    readPages((from, to) => supabase.from("departments").select("id,name,active").order("name").order("id").range(from, to)),
});

export interface ProcessRow {
  id: string;
  code: string;
  name: string;
  active: boolean;
  departmentId: string;
  department: string;
}
export const processesQuery = queryOptions({
  queryKey: ["processes"],
  queryFn: async (): Promise<ProcessRow[]> => {
    const rows = await readPages((from, to) => supabase
      .from("processes").select("id,code,name,active,department_id,departments(name)")
      .order("code").order("id").range(from, to));
    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      active: r.active,
      departmentId: r.department_id,
      department: r.departments?.name ?? "",
    }));
  },
});

const ASSESSMENT_COLUMNS =
  "id,bia_code,fy,status,review_due_date,criticality,financial_impact,reputational_impact,regulatory_impact,operational_impact,customer_impact,justification,comments,created_by,created_by_name,submitted_by,submitted_by_name,submitted_at,bcms_reviewed_by_name,bcms_reviewed_at,final_approved_by_name,final_approved_at,updated_at,process_id,processes(code,name,departments(name))";

export interface Assessment {
  id: string;
  biaCode: string;
  fy: string;
  status: BiaStatus;
  reviewDueDate: string | null;
  criticality: string | null;
  impacts: {
    financial: number | null;
    reputational: number | null;
    regulatory: number | null;
    operational: number | null;
    customer: number | null;
  };
  justification: string;
  comments: string;
  createdBy: string;
  createdByName: string;
  submittedBy: string | null;
  submittedByName: string | null;
  submittedAt: string | null;
  bcmsReviewedByName: string | null;
  bcmsReviewedAt: string | null;
  finalApprovedByName: string | null;
  finalApprovedAt: string | null;
  updatedAt: string;
  processId: string;
  processCode: string;
  processName: string;
  department: string;
}

async function fetchAssessments(id?: string): Promise<Assessment[]> {
  let q = supabase.from("bia_assessments").select(ASSESSMENT_COLUMNS).order("updated_at", { ascending: false }).order("id");
  if (id) q = q.eq("id", id);
  const rows = await readPages((from, to) => q.range(from, to));
  return rows.map((r) => ({
    id: r.id,
    biaCode: r.bia_code,
    fy: r.fy,
    status: r.status,
    reviewDueDate: r.review_due_date,
    criticality: r.criticality,
    impacts: {
      financial: r.financial_impact,
      reputational: r.reputational_impact,
      regulatory: r.regulatory_impact,
      operational: r.operational_impact,
      customer: r.customer_impact,
    },
    justification: r.justification,
    comments: r.comments,
    createdBy: r.created_by,
    createdByName: r.created_by_name,
    submittedBy: r.submitted_by,
    submittedByName: r.submitted_by_name,
    submittedAt: r.submitted_at,
    bcmsReviewedByName: r.bcms_reviewed_by_name,
    bcmsReviewedAt: r.bcms_reviewed_at,
    finalApprovedByName: r.final_approved_by_name,
    finalApprovedAt: r.final_approved_at,
    updatedAt: r.updated_at,
    processId: r.process_id,
    processCode: r.processes?.code ?? "",
    processName: r.processes?.name ?? "",
    department: r.processes?.departments?.name ?? "",
  }));
}

export const assessmentsQuery = queryOptions({
  queryKey: ["assessments"],
  queryFn: () => fetchAssessments(),
});

export interface HistoryEntry {
  id: string;
  action: string;
  from_status: BiaStatus | null;
  to_status: BiaStatus | null;
  actor_name: string;
  actor_role: string | null;
  comment: string | null;
  created_at: string;
  assessment_snapshot: Record<string, unknown> | null;
}
export const assessmentQuery = (id: string) =>
  queryOptions({
    queryKey: ["assessment", id],
    queryFn: async () => {
      const [list, history] = await Promise.all([
        fetchAssessments(id),
        readPages((from, to) => supabase.from("bia_workflow_history")
          .select("id,action,from_status,to_status,actor_name,actor_role,comment,created_at,assessment_snapshot")
          .eq("assessment_id", id).order("created_at").order("id").range(from, to)),
      ]);
      return { assessment: list[0] ?? null, history: history as HistoryEntry[] };
    },
  });

export interface NotificationRow {
  id: string;
  title: string;
  requiredAction: string | null;
  readAt: string | null;
  createdAt: string;
  assessmentId: string | null;
  biaCode: string;
  status: BiaStatus | null;
  submittedBy: string | null;
  processName: string;
  department: string;
}
export const notificationsQuery = queryOptions({
  queryKey: ["notifications"],
  queryFn: async (): Promise<NotificationRow[]> => {
    const rows = ok(
      await supabase
        .from("notifications")
        .select(
          "id,title,required_action,read_at,created_at,assessment_id,bia_assessments(bia_code,status,submitted_by_name,processes(name,departments(name)))",
        )
        .order("created_at", { ascending: false })
        .limit(40),
    );
    const reminders = await rpc<NotificationRow[]>("my_review_reminders");
    return [...reminders, ...rows.map((r) => ({
      id: r.id,
      title: r.title,
      requiredAction: r.required_action,
      readAt: r.read_at,
      createdAt: r.created_at,
      assessmentId: r.assessment_id,
      biaCode: r.bia_assessments?.bia_code ?? "",
      status: r.bia_assessments?.status ?? null,
      submittedBy: r.bia_assessments?.submitted_by_name ?? null,
      processName: r.bia_assessments?.processes?.name ?? "",
      department: r.bia_assessments?.processes?.departments?.name ?? "",
    }))];
  },
  refetchInterval: 60_000,
});

// ---------- Admin console ----------

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  employeeId: string | null;
  departmentId: string | null;
  designation: string | null;
  reportingManager: string | null;
  status: string;
  lastLoginAt: string | null;
  roles: Role[];
  processIds: string[];
  headDepartmentIds: string[];
  coordinatorOrgWide: boolean;
  coordinatorDepartmentIds: string[];
}

export const adminUsersQuery = queryOptions({
  queryKey: ["admin", "users"],
  queryFn: async (): Promise<AdminUser[]> => {
    const [profiles, roles, owners, heads, scopes] = await Promise.all([
      readPages((from, to) => supabase.from("profiles")
        .select("id,email,full_name,employee_id,department_id,designation,reporting_manager,status,last_login_at")
        .order("full_name").order("id").range(from, to)),
      readPages((from, to) => supabase.from("user_roles").select("user_id,role").order("user_id").order("role").range(from, to)),
      readPages((from, to) => supabase.from("process_owners").select("user_id,process_id").order("user_id").order("process_id").range(from, to)),
      readPages((from, to) => supabase.from("department_heads").select("user_id,department_id").order("user_id").order("department_id").range(from, to)),
      readPages((from, to) => supabase.from("coordinator_scopes").select("user_id,department_id").order("user_id").order("id").range(from, to)),
    ]);
    const r = roles;
    const o = owners;
    const h = heads;
    const s = scopes;
    return profiles.map((p) => ({
      id: p.id,
      email: p.email,
      fullName: p.full_name,
      employeeId: p.employee_id,
      departmentId: p.department_id,
      designation: p.designation,
      reportingManager: p.reporting_manager,
      status: p.status,
      lastLoginAt: p.last_login_at,
      roles: r.filter((x) => x.user_id === p.id).map((x) => x.role),
      processIds: o.filter((x) => x.user_id === p.id).map((x) => x.process_id),
      headDepartmentIds: h.filter((x) => x.user_id === p.id).map((x) => x.department_id),
      coordinatorOrgWide: s.some((x) => x.user_id === p.id && x.department_id === null),
      coordinatorDepartmentIds: s
        .filter((x) => x.user_id === p.id && x.department_id !== null)
        .map((x) => x.department_id as string),
    }));
  },
});

export const permissionsQuery = queryOptions({
  queryKey: ["admin", "permissions"],
  queryFn: async () => ok(await supabase.from("role_permissions").select("role,permission,allowed")),
});

export interface AuditRow {
  id: number;
  actor_name: string;
  employee_id: string | null;
  action: string;
  entity: string | null;
  previous_value: unknown;
  new_value: unknown;
  created_at: string;
}
export const AUDIT_PAGE = 50;
export const auditQuery = (page: number, search: string) =>
  queryOptions({
    queryKey: ["admin", "audit", page, search],
    queryFn: async (): Promise<{ rows: AuditRow[]; total: number }> => {
      let q = supabase
        .from("audit_logs")
        .select("id,actor_name,employee_id,action,entity,previous_value,new_value,created_at", { count: "exact" })
        .order("id", { ascending: false })
        .range(page * AUDIT_PAGE, page * AUDIT_PAGE + AUDIT_PAGE - 1);
      const term = search.replace(/[%,()]/g, " ").trim();
      if (term) q = q.or(`action.ilike.%${term}%,actor_name.ilike.%${term}%,entity.ilike.%${term}%`);
      const res = await q;
      if (res.error) throw new Error(res.error.message);
      return { rows: (res.data ?? []) as AuditRow[], total: res.count ?? 0 };
    },
  });
