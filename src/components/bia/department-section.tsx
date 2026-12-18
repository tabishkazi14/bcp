import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { BiaRecord } from "@/lib/bia-data";
import { departmentSummaries } from "@/lib/bia-metrics";

import { Legend, Panel, axisTick, tooltipStyle, type Drill } from "./shared";

export function DepartmentSection({ records, onDrill }: { records: BiaRecord[]; onDrill: Drill }) {
  const depts = departmentSummaries(records);
  return (
    <div className="space-y-4">
      <Panel
        title="Department comparison"
        description="Registered processes, completed reviews and completion rate."
        action={
          <Legend
            items={[
              { label: "Processes", color: "var(--primary)" },
              { label: "Reviews completed", color: "var(--status-completed)" },
              { label: "Completion %", color: "var(--status-progress)" },
            ]}
          />
        }
      >
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={depts} margin={{ top: 8, right: 0, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="department" tick={{ ...axisTick, fontSize: 11 }} tickLine={false} axisLine={false} interval={0} />
              <YAxis yAxisId="n" allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
              <YAxis yAxisId="p" orientation="right" domain={[0, 100]} tick={axisTick} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v}%`} />
              <Tooltip {...tooltipStyle} />
              <Bar isAnimationActive={false} yAxisId="n" dataKey="total" name="Processes" fill="var(--primary)" radius={[3, 3, 0, 0]} maxBarSize={28} />
              <Bar isAnimationActive={false} yAxisId="n" dataKey="completed" name="Reviews completed" fill="var(--status-completed)" radius={[3, 3, 0, 0]} maxBarSize={28} />
              <Line isAnimationActive={false} yAxisId="p" type="monotone" dataKey="completionPct" name="Completion %" stroke="var(--status-progress)" strokeWidth={2} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <Panel title="Department detail" description="Select a department to list all of its processes.">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground uppercase">
              <tr>
                <th className="py-2 pr-3 font-medium">Department</th>
                <th className="py-2 pr-3 text-right font-medium">Processes</th>
                <th className="py-2 pr-3 text-right font-medium">Critical</th>
                <th className="py-2 pr-3 text-right font-medium">Vital</th>
                <th className="py-2 pr-3 text-right font-medium">Necessary</th>
                <th className="py-2 pr-3 text-right font-medium">Completed</th>
                <th className="py-2 pr-3 text-right font-medium">In progress</th>
                <th className="py-2 pr-3 text-right font-medium">Pending</th>
                <th className="py-2 text-right font-medium">Completion</th>
              </tr>
            </thead>
            <tbody>
              {depts.map((d) => (
                <tr
                  key={d.department}
                  className="cursor-pointer border-t hover:bg-accent/40"
                  onClick={() => onDrill(`${d.department} — all processes`, d.records)}
                >
                  <td className="py-2 pr-3 font-medium">{d.department}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{d.total}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{d.critical}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{d.vital}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{d.necessary}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{d.completed}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{d.inProgress}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{d.pending}</td>
                  <td className="py-2 text-right font-semibold tabular-nums">{d.completionPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
