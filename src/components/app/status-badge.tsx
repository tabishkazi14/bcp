import { STATUS_LABEL, STATUS_TONE, type BiaStatus } from "@/lib/access";

export function WorkflowBadge({ status }: { status: BiaStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-2 py-0.5 text-xs font-medium whitespace-nowrap">
      <span className="size-2 shrink-0 rounded-full" style={{ background: STATUS_TONE[status] }} />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "–";
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
