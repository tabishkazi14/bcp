import type { ReactNode } from "react";

import type { BiaRecord, Criticality, ImpactKey, ReviewStatus } from "@/lib/bia-data";
import { impactLevel } from "@/lib/bia-data";
import { cn } from "@/lib/utils";

export const CRIT_COLOR: Record<Criticality, string> = {
  Critical: "var(--crit-critical)",
  Vital: "var(--crit-vital)",
  Necessary: "var(--crit-necessary)",
};

export const STATUS_COLOR: Record<ReviewStatus, string> = {
  Completed: "var(--status-completed)",
  "In Progress": "var(--status-progress)",
  Pending: "var(--status-pending)",
};

export const IMPACT_COLOR: Record<ImpactKey, string> = {
  financial: "var(--chart-1)",
  reputational: "var(--chart-2)",
  regulatory: "var(--chart-3)",
  operational: "var(--chart-4)",
  customer: "var(--chart-5)",
};

export const HEAT_COLOR = ["var(--heat-1)", "var(--heat-2)", "var(--heat-3)", "var(--heat-4)"];

export type Drill = (title: string, records: BiaRecord[], note?: string) => void;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${Number(d)} ${MONTHS[Number(m) - 1] ?? ""} ${y}`;
}

export const tooltipStyle = {
  contentStyle: {
    background: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    fontSize: 12,
    color: "var(--popover-foreground)",
    boxShadow: "0 8px 24px -12px color-mix(in oklab, var(--foreground) 35%, transparent)",
  },
  itemStyle: { color: "var(--popover-foreground)" },
  cursor: { fill: "color-mix(in oklab, var(--foreground) 6%, transparent)" },
} as const;

export const axisTick = { fontSize: 12, fill: "var(--muted-foreground)" } as const;

function Dot({ color }: { color: string }) {
  return <span className="size-2 shrink-0 rounded-full" style={{ background: color }} />;
}

export function CritBadge({ value }: { value: Criticality }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border bg-card px-2 py-0.5 text-xs font-medium">
      <Dot color={CRIT_COLOR[value]} />
      {value}
    </span>
  );
}

export function StatusBadge({ value }: { value: ReviewStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border bg-card px-2 py-0.5 text-xs font-medium">
      <Dot color={STATUS_COLOR[value]} />
      {value}
    </span>
  );
}

export function ImpactCell({ rating }: { rating: number }) {
  return (
    <span
      className={cn(
        "inline-block min-w-[4.5rem] rounded px-2 py-0.5 text-center text-xs font-medium",
        rating >= 3 ? "text-primary-foreground" : "text-foreground",
      )}
      style={{ background: HEAT_COLOR[rating - 1] }}
    >
      {impactLevel(rating)}
    </span>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((i) => (
        <li key={i.label} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export function Panel({
  title,
  description,
  action,
  className,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("print-avoid-break rounded-lg border bg-card p-5 shadow-xs", className)}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-48 flex-1">
          <h3 className="font-display text-lg leading-tight font-semibold">{title}</h3>
          {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {action ? <div>{action}</div> : null}
      </header>
      {children}
    </section>
  );
}

export function StatTile({
  label,
  value,
  hint,
  color,
  onClick,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  color?: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <span className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {color ? <Dot color={color} /> : null}
        {label}
      </span>
      <span className="mt-2 block font-display text-3xl leading-none font-semibold tabular-nums">
        {value}
      </span>
      {hint ? <span className="mt-2 block text-xs text-muted-foreground">{hint}</span> : null}
    </>
  );
  const cls = "print-avoid-break block w-full rounded-lg border bg-card p-4 text-left shadow-xs";
  if (!onClick) return <div className={cls}>{body}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        cls,
        "cursor-pointer transition-colors hover:border-ring hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
      )}
    >
      {body}
    </button>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="rounded-md bg-muted px-3 py-6 text-center text-sm text-muted-foreground">{children}</p>;
}
