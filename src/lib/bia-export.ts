import {
  IMPACT_KEYS,
  IMPACT_LABEL,
  fyLabel,
  impactLevel,
  type BiaRecord,
  type Fy,
} from "./bia-data";
import { departmentSummaries } from "./bia-metrics";

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Builds an .xlsx workbook (register + department summary) in the browser. */
export async function exportRegisterToExcel(
  records: BiaRecord[],
  previousCriticality: Map<string, string>,
  fy: Fy,
) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const bold = (value: string) => ({ value, fontWeight: "bold" as const });

  const registerHeader = [
    "Process ID",
    "Department",
    "Business Process Name",
    "Process Owner",
    ...IMPACT_KEYS.map((k) => `${IMPACT_LABEL[k]} Impact`),
    "Final Criticality Classification",
    "Previous Year Criticality",
    "Current Year Criticality",
    "Review Status",
    "Last Review Date",
    "Next Review Due Date",
  ].map(bold);
  const registerRows = records.map((r) =>
    [
      r.processId,
      r.department,
      r.name,
      r.owner,
      ...IMPACT_KEYS.map((k) => impactLevel(r.impacts[k])),
      r.criticality,
      previousCriticality.get(r.processId) ?? "Not registered",
      r.criticality,
      r.reviewStatus,
      r.lastReviewDate ?? "",
      r.nextReviewDue,
    ].map((value) => ({ value })),
  );

  const deptHeader = [
    "Department",
    "Total Processes",
    "Critical",
    "Vital",
    "Necessary",
    "Reviews Completed",
    "Reviews In Progress",
    "Reviews Pending",
    "Completion %",
  ].map(bold);
  const deptRows = departmentSummaries(records).map((d) =>
    [
      d.department,
      d.total,
      d.critical,
      d.vital,
      d.necessary,
      d.completed,
      d.inProgress,
      d.pending,
      d.completionPct,
    ].map((value) => ({ value })),
  );

  const blob = await writeXlsxFile([
    {
      sheet: "Process Register",
      data: [registerHeader, ...registerRows],
      columns: registerHeader.map((_, i) => ({ width: i === 2 ? 36 : 22 })),
    },
    {
      sheet: "Department Summary",
      data: [deptHeader, ...deptRows],
      columns: deptHeader.map((_, i) => ({ width: i === 0 ? 28 : 18 })),
    },
  ]).toBlob();
  downloadBlob(blob, `BIA-register-${fyLabel(fy).replace(/\s|–/g, "-")}.xlsx`);
}
