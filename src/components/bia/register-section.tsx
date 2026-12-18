import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CRITICALITIES,
  IMPACT_KEYS,
  IMPACT_LABEL,
  STATUSES,
  type BiaRecord,
  type Criticality,
} from "@/lib/bia-data";

import { CritBadge, EmptyNote, ImpactCell, Panel, StatusBadge, formatDate } from "./shared";

export interface RegisterFilters {
  owner: string | undefined;
  crit: string | undefined;
  status: string | undefined;
  q: string | undefined;
}

export function filterRegister(records: BiaRecord[], f: RegisterFilters): BiaRecord[] {
  const q = f.q?.trim().toLowerCase();
  return records.filter(
    (r) =>
      (!f.owner || r.owner === f.owner) &&
      (!f.crit || r.criticality === f.crit) &&
      (!f.status || r.reviewStatus === f.status) &&
      (!q ||
        r.name.toLowerCase().includes(q) ||
        r.processId.toLowerCase().includes(q) ||
        r.owner.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q)),
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | undefined;
  options: readonly string[];
  onChange: (v: string | undefined) => void;
}) {
  return (
    <Select value={value ?? "all"} onValueChange={(v) => onChange(v === "all" ? undefined : v)}>
      <SelectTrigger aria-label={label} className="w-full sm:w-44">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All {label.toLowerCase()}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function RegisterSection({
  records,
  filtered,
  previousCriticality,
  filters,
  onFilter,
}: {
  records: BiaRecord[];
  filtered: BiaRecord[];
  previousCriticality: Map<string, Criticality>;
  filters: RegisterFilters;
  onFilter: (patch: Partial<RegisterFilters>) => void;
}) {
  const owners = [...new Set(records.map((r) => r.owner))].sort();
  return (
    <Panel
      title="BIA process register"
      description={`Showing ${filtered.length} of ${records.length} processes. Financial year and department are set at the top of the page.`}
    >
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap print:hidden">
        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search processes"
            placeholder="Search process, ID or owner"
            className="pl-8"
            value={filters.q ?? ""}
            onChange={(e) => onFilter({ q: e.target.value || undefined })}
          />
        </div>
        <FilterSelect label="Process owners" value={filters.owner} options={owners} onChange={(owner) => onFilter({ owner })} />
        <FilterSelect label="Classifications" value={filters.crit} options={CRITICALITIES} onChange={(crit) => onFilter({ crit })} />
        <FilterSelect label="Review statuses" value={filters.status} options={STATUSES} onChange={(status) => onFilter({ status })} />
      </div>

      {filtered.length === 0 ? (
        <EmptyNote>No processes match these filters.</EmptyNote>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs text-muted-foreground uppercase">
              <tr>
                <th className="px-3 py-2 font-medium">Department</th>
                <th className="px-3 py-2 font-medium">Business process name</th>
                <th className="px-3 py-2 font-medium">Process owner</th>
                {IMPACT_KEYS.map((k) => (
                  <th key={k} className="px-3 py-2 font-medium">
                    {IMPACT_LABEL[k]} impact
                  </th>
                ))}
                <th className="px-3 py-2 font-medium">Final classification</th>
                <th className="px-3 py-2 font-medium">Previous year</th>
                <th className="px-3 py-2 font-medium">Current year</th>
                <th className="px-3 py-2 font-medium">Review status</th>
                <th className="px-3 py-2 font-medium">Last review</th>
                <th className="px-3 py-2 font-medium">Next review due</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const prev = previousCriticality.get(r.processId);
                return (
                  <tr key={r.processId} className="border-t">
                    <td className="px-3 py-2 whitespace-nowrap">{r.department}</td>
                    <td className="min-w-56 px-3 py-2 font-medium">
                      {r.name}
                      <span className="block text-xs font-normal text-muted-foreground">{r.processId}</span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">{r.owner}</td>
                    {IMPACT_KEYS.map((k) => (
                      <td key={k} className="px-3 py-2">
                        <ImpactCell rating={r.impacts[k]} />
                      </td>
                    ))}
                    <td className="px-3 py-2">
                      <CritBadge value={r.criticality} />
                    </td>
                    <td className="px-3 py-2">
                      {prev ? <CritBadge value={prev} /> : <span className="text-xs text-muted-foreground">Not registered</span>}
                    </td>
                    <td className="px-3 py-2">
                      <CritBadge value={r.criticality} />
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge value={r.reviewStatus} />
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap tabular-nums">{formatDate(r.lastReviewDate)}</td>
                    <td className="px-3 py-2 whitespace-nowrap tabular-nums">{formatDate(r.nextReviewDue)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
