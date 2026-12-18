import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { BiaRecord } from "@/lib/bia-data";

import { CritBadge, EmptyNote, StatusBadge, formatDate } from "./shared";

export interface DrillState {
  title: string;
  records: BiaRecord[];
  note?: string;
}

export function ProcessDialog({
  state,
  onClose,
}: {
  state: DrillState | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={state !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">{state?.title}</DialogTitle>
          <DialogDescription>
            {state?.note ??
              `${state?.records.length ?? 0} process${state?.records.length === 1 ? "" : "es"}`}
          </DialogDescription>
        </DialogHeader>
        {state && state.records.length > 0 ? (
          <div className="max-h-[60vh] overflow-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground uppercase">
                <tr>
                  <th className="px-3 py-2 font-medium">ID</th>
                  <th className="px-3 py-2 font-medium">Business process</th>
                  <th className="px-3 py-2 font-medium">Department</th>
                  <th className="px-3 py-2 font-medium">Owner</th>
                  <th className="px-3 py-2 font-medium">Criticality</th>
                  <th className="px-3 py-2 font-medium">Review</th>
                  <th className="px-3 py-2 font-medium">Next due</th>
                </tr>
              </thead>
              <tbody>
                {state.records.map((r) => (
                  <tr key={`${r.processId}-${r.fy}`} className="border-t">
                    <td className="px-3 py-2 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                      {r.processId}
                    </td>
                    <td className="px-3 py-2 font-medium">{r.name}</td>
                    <td className="px-3 py-2">{r.department}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{r.owner}</td>
                    <td className="px-3 py-2">
                      <CritBadge value={r.criticality} />
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge value={r.reviewStatus} />
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                      {formatDate(r.nextReviewDue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyNote>No processes in this group.</EmptyNote>
        )}
      </DialogContent>
    </Dialog>
  );
}
