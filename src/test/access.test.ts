import { describe, expect, it } from "vitest";

import { readPages } from "@/lib/db";

import { availableActions, isReviewOverdue, dashboardDepartments, landingPath, type Access, type AssessmentScope } from "@/lib/access";

const base: Access = {
  userId: "u",
  profile: null,
  active: true,
  roles: [],
  permissions: [],
  headDepartments: [],
  coordinatorOrgWide: false,
  coordinatorDepartments: [],
  ownedProcessIds: [],
};
const owner: Access = { ...base, userId: "owner", roles: ["process_owner"], permissions: ["view", "create", "edit", "submit"], ownedProcessIds: ["p1"] };
const coordinator: Access = {
  ...base,
  userId: "coord",
  roles: ["bcms_coordinator"],
  permissions: ["view", "review", "return", "approve"],
  coordinatorOrgWide: true,
};
const financeHead: Access = {
  ...base,
  userId: "head",
  roles: ["department_head"],
  permissions: ["view", "return", "final_approve", "history"],
  headDepartments: ["Finance"],
};
const bia = (patch: Partial<AssessmentScope>): AssessmentScope => ({
  status: "draft",
  processId: "p1",
  department: "Finance",
  createdBy: "owner",
  submittedBy: null,
  ...patch,
});

describe("workflow actions offered per role", () => {
  it("lets a Process Owner edit and submit but never approve", () => {
    expect(availableActions(owner, bia({}))).toEqual(["edit", "submit", "comment"]);
    const later = availableActions(owner, bia({ status: "pending_head_approval", submittedBy: "owner" }));
    expect(later).not.toContain("bcms_approve");
    expect(later).not.toContain("head_approve");
  });

  it("lets a BCMS Coordinator approve at the BCMS stage but not give final approval", () => {
    expect(availableActions(coordinator, bia({ status: "submitted", submittedBy: "owner" }))).toContain("bcms_approve");
    expect(availableActions(coordinator, bia({ status: "pending_head_approval", submittedBy: "owner" }))).not.toContain(
      "head_approve",
    );
  });

  it("lets a Department Head approve only their own department, and only after BCMS approval", () => {
    const pending = bia({ status: "pending_head_approval", submittedBy: "owner" });
    expect(availableActions(financeHead, pending)).toContain("head_approve");
    expect(availableActions(financeHead, { ...pending, department: "Operations" })).toEqual([]);
    expect(availableActions(financeHead, bia({ status: "submitted", submittedBy: "owner" }))).not.toContain("head_approve");
  });

  it("never offers approval of a BIA the user submitted themselves", () => {
    const both: Access = { ...coordinator, userId: "owner", roles: ["process_owner", "bcms_coordinator"], ownedProcessIds: ["p1"] };
    expect(availableActions(both, bia({ status: "submitted", submittedBy: "owner" }))).not.toContain("bcms_approve");
  });

  it("locks a final-approved BIA for the Process Owner", () => {
    expect(availableActions(owner, bia({ status: "final_approved", submittedBy: "owner" }))).toEqual([]);
    expect(availableActions(owner, bia({ status: "returned_to_owner", submittedBy: "owner" }))).toContain("submit");
  });

  it("gives an inactive user nothing", () => {
    expect(availableActions({ ...owner, active: false }, bia({}))).toEqual([]);
  });
});

describe("landing and dashboard scope", () => {
  it("sends an administrator without a business role to the Admin Console", () => {
    expect(landingPath({ ...base, roles: ["system_admin"] })).toBe("/admin");
    expect(landingPath(owner)).toBe("/workspace");
  });

  it("limits a Department Head's annual review to their departments", () => {
    expect(dashboardDepartments(financeHead)).toEqual(["Finance"]);
    expect(dashboardDepartments(coordinator)).toBe("all");
  });
});

describe("per-BIA due dates", () => {
  it("marks a pending review overdue only after that assessment's own due date", () => {
    expect(isReviewOverdue("submitted", "2026-12-24", "2026-12-24")).toBe(false);
    expect(isReviewOverdue("submitted", "2026-12-24", "2026-12-25")).toBe(true);
    expect(isReviewOverdue("pending_head_approval", "2026-12-24", "2026-12-25")).toBe(true);
    expect(isReviewOverdue("submitted", null, "2026-12-25")).toBe(false);
    expect(isReviewOverdue("final_approved", "2026-12-24", "2026-12-25")).toBe(false);
  });
});

describe("complete data reads", () => {
  it("keeps reading when the API returns a shorter response than requested", async () => {
    const rows = [1, 2, 3, 4, 5];
    const result = await readPages(async (from) => ({ data: rows.slice(from, from + 2), error: null }));
    expect(result).toEqual(rows);
  });
  it("fails rather than reporting a partial list after an API error", async () => {
    await expect(readPages(async (from) => from === 0 ? { data: [1], error: null } : { data: null, error: { message: "read failed" } })).rejects.toThrow("read failed");
  });
});
