import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { IMPACT_KEYS, IMPACT_LABEL, IMPACT_LEVELS, type BiaRecord } from "@/lib/bia-data";
import {
  averageImpact,
  departmentSummaries,
  highImpactCount,
  impactStats,
  multiHighImpact,
} from "@/lib/bia-metrics";
import { cn } from "@/lib/utils";

import {
  CritBadge,
  EmptyNote,
  HEAT_COLOR,
  IMPACT_COLOR,
  ImpactCell,
  Legend,
  Panel,
  axisTick,
  tooltipStyle,
  type Drill,
} from "./shared";

export function ImpactSection({ records, onDrill }: { records: BiaRecord[]; onDrill: Drill }) {
  const stats = impactStats(records);
  const depts = departmentSummaries(records);
  const drivers = stats
    .map((s) => ({ name: s.label, key: s.key, count: s.criticalDrivers.length, list: s.criticalDrivers }))
    .sort((a, b) => b.count - a.count);
  const top = drivers[0];
  const multi = multiHighImpact(records);
  const deptHigh = depts.map((d) => {
    const row: Record<string, string | number> = { department: d.department };
    for (const k of IMPACT_KEYS) row[k] = d.records.filter((r) => r.impacts[k] >= 3).length;
    return row;
  });

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {stats.map((s) => {
          const data = IMPACT_LEVELS.map((level, i) => ({ level, count: s.levels[i] ?? 0 }));
          return (
            <Panel
              key={s.key}
              title={`${s.label} impact`}
              description={`Average rating ${s.average.toFixed(1)} of 4`}
            >
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data} margin={{ top: 4, right: 0, left: -28, bottom: 0 }}>
                    <XAxis dataKey="level" tick={{ ...axisTick, fontSize: 10 }} tickLine={false} axisLine={false} interval={0} />
                    <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
                    <Tooltip {...tooltipStyle} />
                    <Bar isAnimationActive={false} dataKey="count" name="Processes" radius={[3, 3, 0, 0]}>
                      {data.map((d, i) => (
                        <Cell key={d.level} fill={HEAT_COLOR[i]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <button
                type="button"
                className="mt-2 cursor-pointer text-xs font-medium text-primary underline-offset-2 hover:underline"
                onClick={() => onDrill(`High or severe ${s.label.toLowerCase()} impact`, s.highOrAbove)}
              >
                {s.highOrAbove.length} rated High or Severe
              </button>
            </Panel>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Impact heatmap by department"
          description="Average rating per parameter, from 1 (Low) to 4 (Severe)."
        >
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-1 text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th className="text-left font-medium">Department</th>
                  {IMPACT_KEYS.map((k) => (
                    <th key={k} className="px-1 font-medium">
                      {IMPACT_LABEL[k]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {depts.map((d) => (
                  <tr key={d.department}>
                    <th className="pr-2 text-left text-xs font-medium whitespace-nowrap">{d.department}</th>
                    {IMPACT_KEYS.map((k) => {
                      const avg = averageImpact(d.records, k);
                      const mix = Math.round(((avg - 1) / 3) * 100);
                      return (
                        <td
                          key={k}
                          title={`${d.department} · ${IMPACT_LABEL[k]}: ${avg.toFixed(2)}`}
                          className={cn(
                            "rounded px-2 py-2 text-center text-xs font-semibold tabular-nums",
                            mix >= 50 ? "text-primary-foreground" : "text-foreground",
                          )}
                          style={{
                            background: `color-mix(in oklab, var(--heat-4) ${mix}%, var(--heat-1))`,
                          }}
                        >
                          {avg.toFixed(1)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            Low
            <span
              className="h-2 w-32 rounded-full"
              style={{ background: "linear-gradient(90deg, var(--heat-1), var(--heat-4))" }}
            />
            Severe
          </div>
        </Panel>

        <Panel
          title="What drives criticality"
          description={
            top && top.count > 0
              ? `${top.name} impact is rated High or Severe on ${top.count} critical processes — more than any other parameter.`
              : "Critical processes rated High or Severe on each parameter."
          }
        >
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={drivers} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid horizontal={false} stroke="var(--border)" />
                <XAxis type="number" allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" width={96} tick={axisTick} tickLine={false} axisLine={false} />
                <Tooltip {...tooltipStyle} />
                <Bar isAnimationActive={false}
                  dataKey="count"
                  name="Critical processes"
                  radius={[0, 4, 4, 0]}
                  maxBarSize={26}
                  className="cursor-pointer"
                  onClick={(_, i) => {
                    const d = drivers[i];
                    if (d) onDrill(`Critical processes with high ${d.name.toLowerCase()} impact`, d.list);
                  }}
                >
                  {drivers.map((d) => (
                    <Cell key={d.key} fill={IMPACT_COLOR[d.key]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <Panel
        title="High-impact ratings by department"
        description="Number of processes rated High or Severe on each parameter."
        action={<Legend items={IMPACT_KEYS.map((k) => ({ label: IMPACT_LABEL[k], color: IMPACT_COLOR[k] }))} />}
      >
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={deptHigh} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="department" tick={{ ...axisTick, fontSize: 11 }} tickLine={false} axisLine={false} interval={0} />
              <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip {...tooltipStyle} />
              {IMPACT_KEYS.map((k) => (
                <Bar isAnimationActive={false} key={k} dataKey={k} name={IMPACT_LABEL[k]} fill={IMPACT_COLOR[k]} radius={[2, 2, 0, 0]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <Panel
        title="High impact across multiple parameters"
        description="Processes rated High or Severe on three or more of the five parameters."
      >
        {multi.length === 0 ? (
          <EmptyNote>No process is rated High or Severe on three or more parameters.</EmptyNote>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground uppercase">
                <tr>
                  <th className="py-2 pr-3 font-medium">Business process</th>
                  <th className="py-2 pr-3 font-medium">Department</th>
                  {IMPACT_KEYS.map((k) => (
                    <th key={k} className="py-2 pr-3 font-medium">
                      {IMPACT_LABEL[k]}
                    </th>
                  ))}
                  <th className="py-2 pr-3 font-medium">High+</th>
                  <th className="py-2 font-medium">Criticality</th>
                </tr>
              </thead>
              <tbody>
                {multi.map((r) => (
                  <tr key={r.processId} className="border-t">
                    <td className="py-2 pr-3 font-medium">{r.name}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{r.department}</td>
                    {IMPACT_KEYS.map((k) => (
                      <td key={k} className="py-2 pr-3">
                        <ImpactCell rating={r.impacts[k]} />
                      </td>
                    ))}
                    <td className="py-2 pr-3 tabular-nums">{highImpactCount(r)} of 5</td>
                    <td className="py-2">
                      <CritBadge value={r.criticality} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
