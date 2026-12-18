// Sample BIA register. Every figure on the dashboard is computed from these
// records; nothing is hard-coded in the charts. Replace `BIA_RECORDS` with the
// BIA application's export to show real data.

export const FYS = ["2024-25", "2025-26", "2026-27"] as const;
export type Fy = (typeof FYS)[number];
export const LATEST_FY: Fy = "2026-27";

export const CRITICALITIES = ["Critical", "Vital", "Necessary"] as const;
export type Criticality = (typeof CRITICALITIES)[number];

export const STATUSES = ["Completed", "In Progress", "Pending"] as const;
export type ReviewStatus = (typeof STATUSES)[number];

export const IMPACT_KEYS = [
  "financial",
  "reputational",
  "regulatory",
  "operational",
  "customer",
] as const;
export type ImpactKey = (typeof IMPACT_KEYS)[number];

export const IMPACT_LABEL: Record<ImpactKey, string> = {
  financial: "Financial",
  reputational: "Reputational",
  regulatory: "Regulatory",
  operational: "Operational",
  customer: "Customer",
};

/** Impact ratings run 1–4. */
export const IMPACT_LEVELS = ["Low", "Moderate", "High", "Severe"] as const;
export function impactLevel(rating: number): string {
  return IMPACT_LEVELS[rating - 1] ?? "–";
}

export type Impacts = Record<ImpactKey, number>;

export interface BiaRecord {
  /** Unique, stable ID. Year-on-year matching uses this, never the name. */
  processId: string;
  fy: Fy;
  department: string;
  name: string;
  owner: string;
  impacts: Impacts;
  criticality: Criticality;
  reviewStatus: ReviewStatus;
  lastReviewDate: string | null;
  nextReviewDue: string;
}

/** Reporting date for the sample data set (used for overdue checks). */
export const AS_OF = "2026-12-18";

export function fyLabel(fy: Fy): string {
  return `FY ${fy.replace("-", "–")}`;
}

/**
 * Classification rule used for the sample data:
 * Critical – any Severe rating, or High or above on three or more parameters.
 * Vital – at least one High rating. Necessary – everything else.
 */
export function classify(impacts: Impacts): Criticality {
  const values = IMPACT_KEYS.map((k) => impacts[k]);
  const max = Math.max(...values);
  const high = values.filter((v) => v >= 3).length;
  if (max >= 4 || high >= 3) return "Critical";
  if (max >= 3) return "Vital";
  return "Necessary";
}

interface Seed {
  id: string;
  dept: string;
  name: string;
  owner: string;
  /** Ratings per FY, "|" separated, in IMPACT_KEYS order. "=" carries forward, "-" not registered. */
  imp: string;
  /** Review status in the latest FY. */
  status: "C" | "I" | "P";
  /** Name used from the latest FY onwards (same process ID). */
  renamed?: string;
}

const FIN = "Finance";
const IT = "Information Technology";
const OPS = "Operations";
const HR = "Human Resources";
const CS = "Customer Service";
const CL = "Compliance & Legal";
const PR = "Procurement";
const SM = "Sales & Marketing";

const SEEDS: Seed[] = [
  { id: "FIN-001", dept: FIN, name: "Payment Processing & Settlements", owner: "Priya Raman", imp: "44343|=|=", status: "C" },
  { id: "FIN-002", dept: FIN, name: "Payroll Processing", renamed: "Payroll & Benefits Disbursement", owner: "Daniel Okoro", imp: "32322|=|33332", status: "C" },
  { id: "FIN-003", dept: FIN, name: "Accounts Payable", owner: "Daniel Okoro", imp: "32232|=|=", status: "C" },
  { id: "FIN-004", dept: FIN, name: "Accounts Receivable & Collections", owner: "Daniel Okoro", imp: "32223|=|=", status: "I" },
  { id: "FIN-005", dept: FIN, name: "Financial Reporting & Close", owner: "Priya Raman", imp: "33421|=|=", status: "C" },
  { id: "FIN-006", dept: FIN, name: "Budgeting & Forecasting", owner: "Priya Raman", imp: "22121|=|=", status: "P" },
  { id: "FIN-007", dept: FIN, name: "Tax Filing & Compliance", owner: "Priya Raman", imp: "32411|33411|=", status: "C" },
  { id: "FIN-008", dept: FIN, name: "Fixed Asset Accounting", owner: "Daniel Okoro", imp: "21211|=|-", status: "C" },

  { id: "IT-001", dept: IT, name: "Core Application Hosting", owner: "Marcus Lindqvist", imp: "34344|=|=", status: "C" },
  { id: "IT-002", dept: IT, name: "Network & Connectivity Services", owner: "Marcus Lindqvist", imp: "33243|=|=", status: "C" },
  { id: "IT-003", dept: IT, name: "Cyber Security Monitoring", owner: "Aisha Farouk", imp: "34432|=|=", status: "I" },
  { id: "IT-004", dept: IT, name: "Data Backup & Recovery", owner: "Marcus Lindqvist", imp: "23342|=|33442", status: "C" },
  { id: "IT-005", dept: IT, name: "Service Desk", owner: "Aisha Farouk", imp: "12132|=|=", status: "C" },
  { id: "IT-006", dept: IT, name: "End-User Device Management", owner: "Aisha Farouk", imp: "11121|=|=", status: "P" },
  { id: "IT-007", dept: IT, name: "Identity & Access Management", owner: "Aisha Farouk", imp: "22332|=|24432", status: "I" },
  { id: "IT-008", dept: IT, name: "Cloud Platform Operations", owner: "Marcus Lindqvist", imp: "-|33343|=", status: "C" },

  { id: "OPS-001", dept: OPS, name: "Order Fulfilment", owner: "Elena Petrova", imp: "33143|=|=", status: "C" },
  { id: "OPS-002", dept: OPS, name: "Supply Chain & Logistics", owner: "Elena Petrova", imp: "32242|=|=", status: "C" },
  { id: "OPS-003", dept: OPS, name: "Inventory Management", owner: "Rohan Mehta", imp: "22132|=|=", status: "C" },
  { id: "OPS-004", dept: OPS, name: "Quality Assurance", owner: "Rohan Mehta", imp: "23331|=|23321", status: "I" },
  { id: "OPS-005", dept: OPS, name: "Facilities Management", owner: "Rohan Mehta", imp: "11121|=|12241", status: "P" },
  { id: "OPS-006", dept: OPS, name: "Vendor Onboarding", owner: "Rohan Mehta", imp: "21221|=|=", status: "C" },
  { id: "OPS-007", dept: OPS, name: "Production Planning", owner: "Elena Petrova", imp: "32132|=|=", status: "I" },
  { id: "OPS-008", dept: OPS, name: "Business Travel Desk", owner: "Rohan Mehta", imp: "11111|=|-", status: "C" },
  { id: "OPS-009", dept: OPS, name: "Third-Party Warehouse Operations", owner: "Elena Petrova", imp: "-|-|32242", status: "P" },

  { id: "HR-001", dept: HR, name: "Recruitment & Onboarding", owner: "Sofia Alvarez", imp: "12121|=|=", status: "C" },
  { id: "HR-002", dept: HR, name: "Employee Records Management", owner: "Sofia Alvarez", imp: "12321|=|=", status: "C" },
  { id: "HR-003", dept: HR, name: "Learning & Development", owner: "Sofia Alvarez", imp: "11111|=|=", status: "P" },
  { id: "HR-004", dept: HR, name: "Employee Relations", owner: "Sofia Alvarez", imp: "13221|=|=", status: "I" },
  { id: "HR-005", dept: HR, name: "Workforce Health & Safety", owner: "Sofia Alvarez", imp: "23431|=|=", status: "P" },
  { id: "HR-006", dept: HR, name: "Performance Management", owner: "Sofia Alvarez", imp: "11111|12111|=", status: "C" },
  { id: "HR-007", dept: HR, name: "Contract Staffing Administration", owner: "Sofia Alvarez", imp: "-|-|21221", status: "P" },

  { id: "CS-001", dept: CS, name: "Contact Centre Operations", owner: "James Whitfield", imp: "23234|=|=", status: "C" },
  { id: "CS-002", dept: CS, name: "Complaints Handling", owner: "Mei Tanaka", imp: "13324|=|=", status: "C" },
  { id: "CS-003", dept: CS, name: "Customer Onboarding", owner: "Mei Tanaka", imp: "22323|22223|=", status: "C" },
  { id: "CS-004", dept: CS, name: "Digital Self-Service Channels", owner: "James Whitfield", imp: "22133|=|24144", status: "I" },
  { id: "CS-005", dept: CS, name: "Customer Feedback & Surveys", owner: "Mei Tanaka", imp: "12112|=|=", status: "C" },
  { id: "CS-006", dept: CS, name: "Returns & Refunds", owner: "James Whitfield", imp: "22123|=|=", status: "P" },
  { id: "CS-007", dept: CS, name: "Loyalty Programme Support", owner: "Mei Tanaka", imp: "12113|=|12112", status: "C" },

  { id: "CL-001", dept: CL, name: "Regulatory Reporting", owner: "Hannah Becker", imp: "33421|=|=", status: "C" },
  { id: "CL-002", dept: CL, name: "Contract Management", owner: "Hannah Becker", imp: "22321|=|=", status: "C" },
  { id: "CL-003", dept: CL, name: "Data Privacy Management", owner: "Hannah Becker", imp: "24422|=|=", status: "I" },
  { id: "CL-004", dept: CL, name: "Internal Audit Coordination", owner: "Hannah Becker", imp: "12311|=|=", status: "C" },
  { id: "CL-005", dept: CL, name: "Policy Management", owner: "Hannah Becker", imp: "12211|=|=", status: "C" },
  { id: "CL-006", dept: CL, name: "Litigation Support", owner: "Hannah Becker", imp: "33311|=|22211", status: "P" },
  { id: "CL-007", dept: CL, name: "Sanctions & Third-Party Screening", owner: "Hannah Becker", imp: "-|23421|=", status: "C" },
  { id: "CL-008", dept: CL, name: "Whistleblower Case Handling", owner: "Hannah Becker", imp: "-|-|13311", status: "I" },

  { id: "PR-001", dept: PR, name: "Strategic Sourcing", owner: "Omar Haddad", imp: "22121|=|=", status: "C" },
  { id: "PR-002", dept: PR, name: "Purchase Order Processing", owner: "Omar Haddad", imp: "21231|=|=", status: "I" },
  { id: "PR-003", dept: PR, name: "Supplier Risk Management", owner: "Omar Haddad", imp: "22321|=|23331", status: "P" },
  { id: "PR-004", dept: PR, name: "Contract Renewals", owner: "Omar Haddad", imp: "21211|=|=", status: "P" },
  { id: "PR-005", dept: PR, name: "Supplier Payments Coordination", owner: "Omar Haddad", imp: "31222|=|=", status: "C" },
  { id: "PR-006", dept: PR, name: "Catalogue Management", owner: "Omar Haddad", imp: "11111|-|-", status: "C" },

  { id: "SM-001", dept: SM, name: "Sales Order Management", owner: "Chloe Martin", imp: "32133|=|=", status: "C" },
  { id: "SM-002", dept: SM, name: "Pricing & Quotations", owner: "Chloe Martin", imp: "32122|=|=", status: "C" },
  { id: "SM-003", dept: SM, name: "Key Account Management", owner: "Vikram Shah", imp: "23123|=|=", status: "I" },
  { id: "SM-004", dept: SM, name: "Campaign Management", owner: "Vikram Shah", imp: "12112|=|=", status: "C" },
  { id: "SM-005", dept: SM, name: "Website & E-commerce Operations", owner: "Chloe Martin", imp: "33134|=|=", status: "P" },
  { id: "SM-006", dept: SM, name: "Market Research", owner: "Vikram Shah", imp: "11111|=|=", status: "P" },
  { id: "SM-007", dept: SM, name: "Partner Channel Management", owner: "Vikram Shah", imp: "-|21222|21232", status: "C" },
  { id: "SM-008", dept: SM, name: "Social Media Response Desk", owner: "Vikram Shah", imp: "-|-|14113", status: "I" },
];

function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

/** A date inside the FY starting in April `startYear`; offset 0 = April … 11 = March. */
function fyDate(startYear: number, monthOffset: number, day: number): string {
  const month = ((3 + monthOffset) % 12) + 1;
  const year = monthOffset >= 9 ? startYear + 1 : startYear;
  return `${year}-${pad(month)}-${pad(day)}`;
}

function addYear(iso: string): string {
  return `${Number(iso.slice(0, 4)) + 1}${iso.slice(4)}`;
}

function parseImpacts(code: string): Impacts {
  const d = code.split("").map(Number);
  return {
    financial: d[0] ?? 1,
    reputational: d[1] ?? 1,
    regulatory: d[2] ?? 1,
    operational: d[3] ?? 1,
    customer: d[4] ?? 1,
  };
}

const STATUS_BY_CODE: Record<Seed["status"], ReviewStatus> = {
  C: "Completed",
  I: "In Progress",
  P: "Pending",
};

function buildRecords(): BiaRecord[] {
  const out: BiaRecord[] = [];
  SEEDS.forEach((seed, i) => {
    const parts = seed.imp.split("|");
    const day = 3 + ((i * 7) % 24);
    let code: string | null = null;
    let previousReview: string | null = null;
    FYS.forEach((fy, y) => {
      const part = parts[y] ?? "=";
      if (part === "-") {
        code = null;
        previousReview = null;
        return;
      }
      if (part !== "=") code = part;
      if (!code) return;
      const startYear = 2024 + y;
      const isLatest = fy === LATEST_FY;
      const impacts = parseImpacts(code);
      const status: ReviewStatus = isLatest ? STATUS_BY_CODE[seed.status] : "Completed";
      let lastReviewDate: string | null;
      let nextReviewDue: string;
      if (status === "Completed") {
        lastReviewDate = fyDate(startYear, isLatest ? (i * 5) % 8 : (i * 5) % 12, day);
        nextReviewDue = addYear(lastReviewDate);
      } else {
        lastReviewDate = previousReview;
        nextReviewDue = previousReview
          ? addYear(previousReview)
          : fyDate(startYear, (i * 5) % 12, day);
      }
      out.push({
        processId: seed.id,
        fy,
        department: seed.dept,
        name: isLatest && seed.renamed ? seed.renamed : seed.name,
        owner: seed.owner,
        impacts,
        criticality: classify(impacts),
        reviewStatus: status,
        lastReviewDate,
        nextReviewDue,
      });
      previousReview = lastReviewDate;
    });
  });
  return out;
}

export const BIA_RECORDS: BiaRecord[] = buildRecords();

export const DEPARTMENTS: string[] = [FIN, IT, OPS, HR, CS, CL, PR, SM];
