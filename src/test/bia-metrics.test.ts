import { describe, expect, it } from "vitest";

import { BIA_RECORDS, classify, type BiaRecord } from "@/lib/bia-data";
import { compareYears, isOverdue, recordsFor, summarise } from "@/lib/bia-metrics";

function rec(over: Partial<BiaRecord> & { processId: string }): BiaRecord {
  return {
    fy: "2026-27",
    department: "Finance",
    name: "Process",
    owner: "Owner",
    impacts: { financial: 1, reputational: 1, regulatory: 1, operational: 1, customer: 1 },
    criticality: "Necessary",
    reviewStatus: "Completed",
    lastReviewDate: null,
    nextReviewDue: "2027-01-01",
    ...over,
  };
}

describe("year-on-year comparison", () => {
  it("matches processes on their ID, not their name", () => {
    const prev = [rec({ processId: "A-1", name: "Payroll", fy: "2025-26", criticality: "Vital" })];
    const cur = [rec({ processId: "A-1", name: "Payroll & Benefits", criticality: "Critical" })];
    const cmp = compareYears(cur, prev);
    expect(cmp.added).toHaveLength(0);
    expect(cmp.removed).toHaveLength(0);
    expect(cmp.upgraded).toHaveLength(1);
  });

  it("treats a same-named process with a different ID as new and the old one as removed", () => {
    const prev = [rec({ processId: "A-1", name: "Payroll", fy: "2025-26" })];
    const cur = [rec({ processId: "A-2", name: "Payroll" })];
    const cmp = compareYears(cur, prev);
    expect(cmp.added.map((r) => r.processId)).toEqual(["A-2"]);
    expect(cmp.removed.map((r) => r.processId)).toEqual(["A-1"]);
  });

  it("separates upgrades, downgrades and unchanged classifications", () => {
    const prev = [
      rec({ processId: "U", criticality: "Necessary" }),
      rec({ processId: "D", criticality: "Critical" }),
      rec({ processId: "S", criticality: "Vital" }),
    ];
    const cur = [
      rec({ processId: "U", criticality: "Critical" }),
      rec({ processId: "D", criticality: "Necessary" }),
      rec({ processId: "S", criticality: "Vital" }),
    ];
    const cmp = compareYears(cur, prev);
    expect(cmp.upgraded.map((m) => m.current.processId)).toEqual(["U"]);
    expect(cmp.downgraded.map((m) => m.current.processId)).toEqual(["D"]);
    expect(cmp.unchanged.map((m) => m.current.processId)).toEqual(["S"]);
  });

  it("keeps a renamed sample process as the same process across years", () => {
    const cmp = compareYears(
      recordsFor(BIA_RECORDS, "2026-27"),
      recordsFor(BIA_RECORDS, "2025-26"),
    );
    expect(cmp.added.some((r) => r.processId === "FIN-002")).toBe(false);
    expect(cmp.upgraded.some((m) => m.current.processId === "FIN-002")).toBe(true);
  });
});

describe("summary figures", () => {
  it("counts classifications and review statuses that add up to the total", () => {
    const s = summarise(recordsFor(BIA_RECORDS, "2026-27"));
    expect(s.critical + s.vital + s.necessary).toBe(s.total);
    expect(s.completed + s.inProgress + s.pending).toBe(s.total);
  });

  it("flags a review as overdue only when it is not completed and past its due date", () => {
    const asOf = "2026-12-18";
    expect(isOverdue(rec({ processId: "X", reviewStatus: "Pending", nextReviewDue: "2026-11-01" }), asOf)).toBe(true);
    expect(isOverdue(rec({ processId: "X", reviewStatus: "Completed", nextReviewDue: "2026-11-01" }), asOf)).toBe(false);
    expect(isOverdue(rec({ processId: "X", reviewStatus: "Pending", nextReviewDue: "2027-02-01" }), asOf)).toBe(false);
  });
});

describe("sample classification rule", () => {
  it("classifies by the impact ratings", () => {
    const base = { financial: 1, reputational: 1, regulatory: 1, operational: 1, customer: 1 };
    expect(classify(base)).toBe("Necessary");
    expect(classify({ ...base, financial: 3 })).toBe("Vital");
    expect(classify({ ...base, financial: 4 })).toBe("Critical");
    expect(classify({ ...base, financial: 3, regulatory: 3, customer: 3 })).toBe("Critical");
  });
});
