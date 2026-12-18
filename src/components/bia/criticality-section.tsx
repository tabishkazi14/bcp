import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { CRITICALITIES, type BiaRecord } from "@/lib/bia-data";
import { byCriticality, departmentSummaries, pct } from "@/lib/bia-metrics";

import { CRIT_COLOR, Legend, Panel, axisTick, tooltipStyle, type Drill } from "./shared";

export function CriticalitySection({ records, onDrill }: { records: BiaRecord[]; onDrill: Drill }) {
  const total = records.length;
  const data = CRITICALITIES.map((c) => {
    const list = byCriticality(records, c);
    return { name: c, count: list.length, share: pct(list.length, total), list };
  });
  const depts = departmentSummaries(records).map((d) => ({
    department: d.department,
    Critical: d.critical,
    Vital: d.vital,
    Necessary: d.necessary,
  }));
  const legend = CRITICALITIES.map((c) => ({ label: c, color: CRIT_COLOR[c] }));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Share by classification" description="Percentage of registered processes in each class.">
        <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="relative h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie isAnimationActive={false}
                  data={data}
                  dataKey="count"
                  nameKey="name"
                  innerRadius="62%"
                  outerRadius="92%"
                  paddingAngle={2}
                  stroke="none"
                  onClick={(_, i) => {
                    const d = data[i];
                    if (d) onDrill(`${d.name} processes`, d.list);
                  }}
                  className="cursor-pointer"
                >
                  {data.map((d) => (
                    <Cell key={d.name} fill={CRIT_COLOR[d.name]} />
                  ))}
                </Pie>
                <Tooltip {...tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-3xl font-semibold tabular-nums">{total}</span>
              <span className="text-xs text-muted-foreground">processes</span>
            </div>
          </div>
          <ul className="space-y-3 text-sm">
            {data.map((d) => (
              <li key={d.name} className="flex items-center gap-3">
                <span className="size-3 rounded-sm" style={{ background: CRIT_COLOR[d.name] }} />
                <span className="w-20">{d.name}</span>
                <span className="font-semibold tabular-nums">{d.share}%</span>
                <span className="text-muted-foreground tabular-nums">({d.count})</span>
              </li>
            ))}
          </ul>
        </div>
      </Panel>

      <Panel title="Processes per classification" description="Select a bar to list the processes.">
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="name" tick={axisTick} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip {...tooltipStyle} />
              <Bar isAnimationActive={false}
                dataKey="count"
                name="Processes"
                radius={[4, 4, 0, 0]}
                maxBarSize={72}
                className="cursor-pointer"
                onClick={(_, i) => {
                  const d = data[i];
                  if (d) onDrill(`${d.name} processes`, d.list);
                }}
              >
                {data.map((d) => (
                  <Cell key={d.name} fill={CRIT_COLOR[d.name]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <Panel
        className="lg:col-span-2"
        title="Classification by department"
        description="How critical, vital and necessary processes are spread across departments."
        action={<Legend items={legend} />}
      >
        <div style={{ height: Math.max(180, depts.length * 44 + 40) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={depts} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid horizontal={false} stroke="var(--border)" />
              <XAxis type="number" allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
              <YAxis
                type="category"
                dataKey="department"
                width={150}
                tick={axisTick}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip {...tooltipStyle} />
              {CRITICALITIES.map((c) => (
                <Bar isAnimationActive={false} key={c} dataKey={c} stackId="a" fill={CRIT_COLOR[c]} maxBarSize={26} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>
    </div>
  );
}
