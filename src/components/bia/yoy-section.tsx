import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  CRITICALITIES,
  IMPACT_KEYS,
  IMPACT_LABEL,
  fyLabel,
  impactLevel,
  type BiaRecord,
  type Fy,
} from "@/lib/bia-data";
import {
  CRIT_RANK,
  compareYears,
  previousFy,
  recordsFor,
  yearTrend,
  type Movement,
} from "@/lib/bia-metrics";

import {
  CRIT_COLOR,
  CritBadge,
  EmptyNote,
  IMPACT_COLOR,
  Legend,
  Panel,
  StatTile,
  axisTick,
  tooltipStyle,
  type Drill,
} from "./shared";

function MovementList({ items, empty }: { items: Movement[]; empty: string }) {
  if (items.length === 0) return <EmptyNote>{empty}</EmptyNote>;
  return (
    <ul className="divide-y text-sm">
      {items.map((m) => (
        <li key={m.current.processId} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <span className="min-w-0">
            <span className="font-medium">{m.current.name}</span>
            <span className="block text-xs text-muted-foreground">
              {m.current.processId} · {m.current.department}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
            <CritBadge value={m.previous.criticality} />→<CritBadge value={m.current.criticality} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function YoySection({
  all,
  fy,
  department,
  onDrill,
}: {
  all: BiaRecord[];
  fy: Fy;
  department: string | undefined;
  onDrill: Drill;
}) {
  const trend = yearTrend(all, department);
  const prev = previousFy(fy);
  const current = recordsFor(all, fy, department);
  const previous = prev ? recordsFor(all, prev, department) : [];
  const cmp = prev ? compareYears(current, previous) : null;
  const critLegend = CRITICALITIES.map((c) => ({ label: c, color: CRIT_COLOR[c] }));
  const impactTrend = trend.map((t) => {
    const row: Record<string, string | number> = { label: t.label };
    for (const k of IMPACT_KEYS) row[k] = Number(t.impacts[k].toFixed(2));
    return row;
  });

  const transitions = (cmp?.transitions ?? [])
    .map((t) => ({
      name: `${t.from} → ${t.to}`,
      count: t.movements.length,
      up: CRIT_RANK[t.to] > CRIT_RANK[t.from],
      list: t.movements.map((m) => m.current),
    }))
    .sort((a, b) => Number(b.up) - Number(a.up) || b.count - a.count);

  const afterNew = previous.length + (cmp?.added.length ?? 0);
  const waterfall =
    cmp && prev
      ? [
          { name: fyLabel(prev), range: [0, previous.length], value: previous.length, fill: "var(--primary)" },
          { name: "New", range: [previous.length, afterNew], value: cmp.added.length, fill: "var(--chart-5)" },
          {
            name: "Discontinued",
            range: [afterNew - cmp.removed.length, afterNew],
            value: cmp.removed.length,
            fill: "var(--status-pending)",
          },
          { name: fyLabel(fy), range: [0, current.length], value: current.length, fill: "var(--primary)" },
        ]
      : [];
  const floor = Math.max(0, Math.min(previous.length, current.length) - 8);

  const newCritical = cmp?.added.filter((r) => r.criticality === "Critical") ?? [];
  const necToCrit = cmp?.upgraded.filter((m) => m.previous.criticality === "Necessary" && m.current.criticality === "Critical") ?? [];
  const critToNec = cmp?.downgraded.filter((m) => m.previous.criticality === "Critical" && m.current.criticality === "Necessary") ?? [];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Total business processes" description="Registered processes in each financial year.">
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} padding={{ left: 24, right: 24 }} />
                <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} domain={["dataMin - 4", "dataMax + 4"]} />
                <Tooltip {...tooltipStyle} cursor={{ stroke: "var(--border)" }} />
                <Line isAnimationActive={false} type="monotone" dataKey="total" name="Processes" stroke="var(--primary)" strokeWidth={2.5} dot={{ r: 4, fill: "var(--primary)" }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Classification by financial year" description="Critical, vital and necessary processes side by side." action={<Legend items={critLegend} />}>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
                <Tooltip {...tooltipStyle} />
                {CRITICALITIES.map((c) => (
                  <Bar isAnimationActive={false} key={c} dataKey={c} fill={CRIT_COLOR[c]} radius={[3, 3, 0, 0]} maxBarSize={36} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Classification mix by year" description="Share of each classification in the register." action={<Legend items={critLegend} />}>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend} layout="vertical" stackOffset="expand" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                <XAxis type="number" tick={axisTick} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${Math.round(v * 100)}%`} />
                <YAxis type="category" dataKey="label" width={90} tick={axisTick} tickLine={false} axisLine={false} />
                <Tooltip {...tooltipStyle} />
                {CRITICALITIES.map((c) => (
                  <Bar isAnimationActive={false} key={c} dataKey={c} stackId="a" fill={CRIT_COLOR[c]} maxBarSize={30} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel
          title="Impact rating trend"
          description="Average rating per parameter, 1 (Low) to 4 (Severe)."
          action={<Legend items={IMPACT_KEYS.map((k) => ({ label: IMPACT_LABEL[k], color: IMPACT_COLOR[k] }))} />}
        >
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={impactTrend} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} padding={{ left: 24, right: 24 }} />
                <YAxis tick={axisTick} tickLine={false} axisLine={false} domain={["dataMin - 0.2", "dataMax + 0.2"]} tickFormatter={(v: number) => v.toFixed(1)} />
                <Tooltip {...tooltipStyle} cursor={{ stroke: "var(--border)" }} />
                {IMPACT_KEYS.map((k) => (
                  <Line isAnimationActive={false} key={k} type="monotone" dataKey={k} name={IMPACT_LABEL[k]} stroke={IMPACT_COLOR[k]} strokeWidth={2} dot={{ r: 3 }} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      {!cmp || !prev ? (
        <Panel title="Movement since the previous year">
          <EmptyNote>
            {fyLabel(fy)} is the earliest year on record, so there is no previous year to compare
            against. Choose a later financial year to see movements.
          </EmptyNote>
        </Panel>
      ) : (
        <>
          <div>
            <h3 className="font-display text-xl font-semibold">
              {fyLabel(fy)} compared with {fyLabel(prev)}
            </h3>
            <p className="text-sm text-muted-foreground">
              Processes are matched between years on their unique process ID.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <StatTile label="Upgraded" value={cmp.upgraded.length} color="var(--move-up)" onClick={() => onDrill("Upgraded in criticality", cmp.upgraded.map((m) => m.current))} />
            <StatTile label="Downgraded" value={cmp.downgraded.length} color="var(--move-down)" onClick={() => onDrill("Downgraded in criticality", cmp.downgraded.map((m) => m.current))} />
            <StatTile label="Newly identified" value={cmp.added.length} onClick={() => onDrill("Newly identified processes", cmp.added)} />
            <StatTile
              label="Discontinued"
              value={cmp.removed.length}
              onClick={() => onDrill("Discontinued or removed processes", cmp.removed, `As last recorded in ${fyLabel(prev)}`)}
            />
            <StatTile label="Unchanged" value={cmp.unchanged.length} hint="Same classification" onClick={() => onDrill("Classification unchanged", cmp.unchanged.map((m) => m.current))} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel
              title="Movement between classifications"
              description="Processes that changed class. Select a bar to list them."
              action={<Legend items={[{ label: "Upgrade", color: "var(--move-up)" }, { label: "Downgrade", color: "var(--move-down)" }]} />}
            >
              {transitions.length === 0 ? (
                <EmptyNote>No process changed classification.</EmptyNote>
              ) : (
                <div style={{ height: transitions.length * 40 + 40 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={transitions} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                      <CartesianGrid horizontal={false} stroke="var(--border)" />
                      <XAxis type="number" allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
                      <YAxis type="category" dataKey="name" width={150} tick={axisTick} tickLine={false} axisLine={false} />
                      <Tooltip {...tooltipStyle} />
                      <Bar isAnimationActive={false}
                        dataKey="count"
                        name="Processes"
                        radius={[0, 4, 4, 0]}
                        maxBarSize={22}
                        className="cursor-pointer"
                        onClick={(_, i) => {
                          const t = transitions[i];
                          if (t) onDrill(t.name, t.list);
                        }}
                      >
                        {transitions.map((t) => (
                          <Cell key={t.name} fill={t.up ? "var(--move-up)" : "var(--move-down)"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Panel>

            <Panel title="Change in the register" description="From last year's total to this year's: new and discontinued processes.">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={waterfall} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="name" tick={axisTick} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} domain={[floor, "dataMax + 2"]} allowDataOverflow />
                    <Tooltip
                      {...tooltipStyle}
                      formatter={(_value, _name, item: { payload?: { value?: number } }) => [
                        item.payload?.value ?? 0,
                        "Processes",
                      ]}
                    />
                    <Bar isAnimationActive={false} dataKey="range" radius={[3, 3, 0, 0]} maxBarSize={64}>
                      {waterfall.map((w) => (
                        <Cell key={w.name} fill={w.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Panel title="New critical processes" description="Registered this year and classified critical.">
              {newCritical.length === 0 ? (
                <EmptyNote>None this year.</EmptyNote>
              ) : (
                <ul className="divide-y text-sm">
                  {newCritical.map((r) => (
                    <li key={r.processId} className="py-2">
                      <span className="font-medium">{r.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {r.processId} · {r.department}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel title="Necessary to Critical" description="Upgraded two classes since last year.">
              <MovementList items={necToCrit} empty="None this year." />
            </Panel>
            <Panel title="Critical to Necessary" description="Downgraded two classes since last year.">
              <MovementList items={critToNec} empty="None this year." />
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="All upgrades" description="Moved to a higher classification.">
              <MovementList items={cmp.upgraded} empty="No upgrades this year." />
            </Panel>
            <Panel title="All downgrades" description="Moved to a lower classification.">
              <MovementList items={cmp.downgraded} empty="No downgrades this year." />
            </Panel>
          </div>

          <Panel
            title="Significant changes in impact ratings"
            description="Processes whose ratings moved by two or more points in total. Changed parameters are shown as previous → current."
          >
            {cmp.impactChanged.length === 0 ? (
              <EmptyNote>No significant rating changes.</EmptyNote>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted-foreground uppercase">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Business process</th>
                      <th className="py-2 pr-3 font-medium">Department</th>
                      <th className="py-2 pr-3 font-medium">Rating changes</th>
                      <th className="py-2 font-medium">Classification</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cmp.impactChanged.map((m) => (
                      <tr key={m.current.processId} className="border-t align-top">
                        <td className="py-2 pr-3 font-medium">
                          {m.current.name}
                          <span className="block text-xs font-normal text-muted-foreground">{m.current.processId}</span>
                        </td>
                        <td className="py-2 pr-3 whitespace-nowrap">{m.current.department}</td>
                        <td className="py-2 pr-3">
                          <ul className="space-y-0.5 text-xs">
                            {m.changed.map((k) => (
                              <li key={k}>
                                <span className="font-medium">{IMPACT_LABEL[k]}:</span>{" "}
                                {impactLevel(m.previous.impacts[k])} → {impactLevel(m.current.impacts[k])}
                              </li>
                            ))}
                          </ul>
                        </td>
                        <td className="py-2">
                          <span className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
                            <CritBadge value={m.previous.criticality} />→<CritBadge value={m.current.criticality} />
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
