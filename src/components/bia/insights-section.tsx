import { AlertTriangle, CircleCheck, Info, TriangleAlert } from "lucide-react";

import type { Insight } from "@/lib/bia-metrics";
import { cn } from "@/lib/utils";

import type { Drill } from "./shared";

const TONE: Record<Insight["severity"], { label: string; className: string }> = {
  high: { label: "Action needed", className: "text-destructive" },
  medium: { label: "Attention", className: "text-crit-vital" },
  info: { label: "For information", className: "text-crit-necessary" },
};

export function InsightsSection({ insights, onDrill }: { insights: Insight[]; onDrill: Drill }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {insights.map((i) => {
        const clear = i.records.length === 0;
        const Icon = clear ? CircleCheck : i.severity === "high" ? AlertTriangle : i.severity === "medium" ? TriangleAlert : Info;
        return (
          <article key={i.id} className="print-avoid-break flex flex-col rounded-lg border bg-card p-5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase",
                  clear ? "text-status-completed" : TONE[i.severity].className,
                )}
              >
                <Icon className="size-4" />
                {clear ? "Clear" : TONE[i.severity].label}
              </span>
              <span className="font-display text-3xl leading-none font-semibold tabular-nums">{i.records.length}</span>
            </div>
            <h3 className="mt-3 font-display text-lg leading-tight font-semibold">{i.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{i.detail}</p>
            {!clear ? (
              <>
                <ul className="mt-3 space-y-1 text-sm">
                  {i.records.slice(0, 3).map((r) => (
                    <li key={r.processId} className="truncate">
                      {r.name} <span className="text-muted-foreground">· {r.department}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="mt-auto cursor-pointer pt-3 text-left text-sm font-medium text-primary underline-offset-2 hover:underline print:hidden"
                  onClick={() => onDrill(i.title, i.records)}
                >
                  View all {i.records.length}
                </button>
              </>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
