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

import { AS_OF, STATUSES, type BiaRecord } from "@/lib/bia-data";
import { byStatus, departmentSummaries, isOverdue, pct, summarise } from "@/lib/bia-metrics";

import {
  Legend,
  Panel,
  STATUS_COLOR,
  StatTile,
  axisTick,
  formatDate,
  tooltipStyle,
  type Drill,
} from "./shared";

export function ReviewSection({ records, onDrill }: { records: BiaRecord[]; onDrill: Drill }) {
  const s = summarise(records);
  const overdue = records.filter((r) => isOverdue(r, AS_OF));
  const donut = STATUSES.map((st) => {
    const list = byStatus(records, st);
    return { name: st, count: list.length, share: pct(list.length, s.total), list };
  });
  const depts = departmentSummaries(records);
  const chart = depts.map((d) => ({
    department: d.department,
    Completed: d.completed,
    "In Progress": d.inProgress,
    Pending: d.pending,
  }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile label="Due for review" value={s.total} onClick={() => onDrill("Processes due for review", records)} />
        {donut.map((d) => (
          <StatTile
            key={d.name}
            label={d.name}
            value={d.count}
            hint={`${d.share}% of processes`}
            color={STATUS_COLOR[d.name]}
            onClick={() => onDrill(`Review ${d.name.toLowerCase()}`, d.list)}
          />
        ))}
        <StatTile
          label="Overdue"
          value={overdue.length}
          hint={`Due before ${formatDate(AS_OF)}`}
          color="var(--destructive)"
          onClick={() => onDrill("Overdue reviews", overdue)}
        />
      </div>

      <Panel title="Overall annual review completion" description={`${s.completed} of ${s.total} reviews completed.`}>
        <div className="flex items-center gap-4">
          <div
            role="progressbar"
            aria-label="Overall review completion"
            aria-valuenow={s.completionPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="flex h-4 flex-1 overflow-hidden rounded-full bg-muted"
          >
            {donut.map((d) => (
              <div
                key={d.name}
                title={`${d.name}: ${d.count}`}
                style={{ width: `${pct(d.count, s.total)}%`, background: STATUS_COLOR[d.name] }}
              />
            ))}
          </div>
          <span className="font-display text-3xl font-semibold tabular-nums">{s.completionPct}%</span>
        </div>
        <div className="mt-3">
          <Legend items={STATUSES.map((st) => ({ label: st, color: STATUS_COLOR[st] }))} />
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Panel title="Review status share" description="Completed, in progress and pending reviews.">
          <div className="relative h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie isAnimationActive={false}
                  data={donut}
                  dataKey="count"
                  nameKey="name"
                  innerRadius="62%"
                  outerRadius="92%"
                  paddingAngle={2}
                  stroke="none"
                  className="cursor-pointer"
                  onClick={(_, i) => {
                    const d = donut[i];
                    if (d) onDrill(`Review ${d.name.toLowerCase()}`, d.list);
                  }}
                >
                  {donut.map((d) => (
                    <Cell key={d.name} fill={STATUS_COLOR[d.name]} />
                  ))}
                </Pie>
                <Tooltip {...tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-3xl font-semibold tabular-nums">{s.completionPct}%</span>
              <span className="text-xs text-muted-foreground">completed</span>
            </div>
          </div>
          <ul className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            {donut.map((d) => (
              <li key={d.name}>
                <span className="block font-semibold tabular-nums">{d.share}%</span>
                <span className="text-muted-foreground">{d.name}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Review status by department" description="Number of processes in each review status.">
          <div style={{ height: Math.max(200, chart.length * 40 + 40) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid horizontal={false} stroke="var(--border)" />
                <XAxis type="number" allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="department" width={150} tick={axisTick} tickLine={false} axisLine={false} />
                <Tooltip {...tooltipStyle} />
                {STATUSES.map((st) => (
                  <Bar isAnimationActive={false} key={st} dataKey={st} stackId="a" fill={STATUS_COLOR[st]} maxBarSize={24} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <Panel title="Department review status" description="Select a department to see its outstanding processes.">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground uppercase">
              <tr>
                <th className="py-2 pr-3 font-medium">Department</th>
                <th className="py-2 pr-3 text-right font-medium">Due</th>
                <th className="py-2 pr-3 text-right font-medium">Completed</th>
                <th className="py-2 pr-3 text-right font-medium">In progress</th>
                <th className="py-2 pr-3 text-right font-medium">Pending</th>
                <th className="py-2 font-medium">Completion</th>
              </tr>
            </thead>
            <tbody>
              {depts.map((d) => (
                <tr
                  key={d.department}
                  className="cursor-pointer border-t hover:bg-accent/40"
                  onClick={() =>
                    onDrill(
                      `${d.department} — reviews not completed`,
                      d.records.filter((r) => r.reviewStatus !== "Completed"),
                    )
                  }
                >
                  <td className="py-2 pr-3 font-medium">{d.department}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{d.total}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{d.completed}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{d.inProgress}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{d.pending}</td>
                  <td className="py-2">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-28 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-status-completed"
                          style={{ width: `${d.completionPct}%` }}
                        />
                      </div>
                      <span className="w-10 tabular-nums">{d.completionPct}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
