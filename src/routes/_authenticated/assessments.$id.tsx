import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { ArrowLeft, FileDown, Lock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Attachments } from "@/components/app/attachments";
import { AccessDenied, RouteError } from "@/components/app/access-denied";
import { asCriticality } from "@/components/app/assessment-table";
import { WorkflowBadge, formatDateTime } from "@/components/app/status-badge";
import { CritBadge, Panel } from "@/components/bia/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { STATUS_LABEL, availableActions, can, type WorkflowAction } from "@/lib/access";
import { IMPACT_KEYS, IMPACT_LABEL, IMPACT_LEVELS, classify, impactLevel, type ImpactKey } from "@/lib/bia-data";
import { assessmentQuery, errorText, rpc, type Assessment, type HistoryEntry } from "@/lib/db";

export const Route = createFileRoute("/_authenticated/assessments/$id")({
  loader: async ({ context, params }) => {
    if (!/^[0-9a-f-]{36}$/i.test(params.id)) throw notFound();
    const data = await context.queryClient.ensureQueryData(assessmentQuery(params.id));
    if (!data.assessment) throw notFound();
    return { biaCode: data.assessment.biaCode };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.biaCode ?? "BIA assessment"} · BIA Annual Review` },
      { name: "description", content: "BIA assessment, review comments and approval history." },
      { property: "og:title", content: "BIA assessment · BIA Annual Review" },
      { property: "og:description", content: "BIA assessment, review comments and approval history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  errorComponent: ({ error }: ErrorComponentProps) => <RouteError message={errorText(error)} />,
  notFoundComponent: () => (
    <AccessDenied message="This BIA assessment does not exist, or it belongs to a department or process you are not assigned to." />
  ),
  component: AssessmentPage,
});

function AssessmentPage() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(assessmentQuery(id));
  if (!data.assessment) {
    return <AccessDenied message="This BIA assessment is no longer available to you." />;
  }
  // Remount the form whenever the saved record changes so it never shows stale values.
  return <AssessmentView key={data.assessment.updatedAt} assessment={data.assessment} history={data.history} />;
}

type Impacts = Assessment["impacts"];

function AssessmentView({ assessment: a, history }: { assessment: Assessment; history: HistoryEntry[] }) {
  const { access } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const [impacts, setImpacts] = useState<Impacts>(a.impacts);
  const [justification, setJustification] = useState(a.justification);
  const [comments, setComments] = useState(a.comments);
  const [reviewDueDate, setReviewDueDate] = useState(a.reviewDueDate ?? "");
  const [note, setNote] = useState("");

  const actions = availableActions(access, {
    status: a.status,
    processId: a.processId,
    department: a.department,
    createdBy: a.createdBy,
    submittedBy: a.submittedBy,
  });
  const has = (x: WorkflowAction) => actions.includes(x);
  const editing = has("edit");

  const complete = IMPACT_KEYS.every((k) => impacts[k] !== null);
  const preview = complete
    ? classify({
        financial: impacts.financial ?? 1,
        reputational: impacts.reputational ?? 1,
        regulatory: impacts.regulatory ?? 1,
        operational: impacts.operational ?? 1,
        customer: impacts.customer ?? 1,
      })
    : null;
  const criticality = editing ? preview : asCriticality(a.criticality);

  const save = async () => {
    await rpc("save_assessment", {
      _process_id: a.processId,
      _fy: a.fy,
      _financial: impacts.financial,
      _reputational: impacts.reputational,
      _regulatory: impacts.regulatory,
      _operational: impacts.operational,
      _customer: impacts.customer,
      _justification: justification,
      _comments: comments,
    });
    await rpc("set_bia_review_due_date", { _id: a.id, _date: reviewDueDate || null });
  };

  const run = useMutation({
    mutationFn: async (step: { work: () => Promise<unknown>; done: string }) => {
      await step.work();
      return step.done;
    },
    onSuccess: async (done) => {
      toast.success(done);
      setNote("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["assessment", a.id] }),
        queryClient.invalidateQueries({ queryKey: ["assessments"] }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      ]);
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const busy = run.isPending;
  const decide = (fn: string, decision: string, done: string) =>
    run.mutate({ work: () => rpc(fn, { _id: a.id, _decision: decision, _comment: note }), done });

  const print = () => {
    void rpc("log_event", { _action: "report_download", _detail: `${a.biaCode} (PDF)` }).catch(() => undefined);
    window.print();
  };

  const needsNote = has("bcms_approve") || has("bcms_return") || has("head_approve") || has("open_revision") || has("comment");

  return (
    <main className="mx-auto max-w-[1100px] space-y-6 px-4 py-6 sm:px-6">
      <Link to="/workspace" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline print:hidden">
        <ArrowLeft className="size-4" />
        Back to my workspace
      </Link>

      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">{a.biaCode}</p>
          <h1 className="mt-1 font-display text-3xl leading-tight font-semibold">{a.processName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {a.processCode} · {a.department} · FY {a.fy.replace("-", "–")} · Created by {a.createdByName || "–"}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <WorkflowBadge status={a.status} />
            {criticality ? <CritBadge value={criticality} /> : null}
            {a.status === "final_approved" ? (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Lock className="size-3.5" />
                Locked – approved by {a.finalApprovedByName} on {formatDateTime(a.finalApprovedAt)}
              </span>
            ) : null}
          </div>
        </div>
        {can(access, "download") ? (
          <Button variant="secondary" onClick={print} className="print:hidden">
            <FileDown />
            Download PDF
          </Button>
        ) : null}
      </header>

      <Panel
        title="Impact assessment"
        description={
          editing
            ? "Rate all five parameters. The classification is worked out from your ratings."
            : "Ratings submitted by the Process Owner."
        }
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {IMPACT_KEYS.map((k: ImpactKey) => (
            <div key={k} className="space-y-1.5">
              <Label htmlFor={`impact-${k}`}>{IMPACT_LABEL[k]} Impact</Label>
              {editing ? (
                <Select
                  value={impacts[k] === null ? "" : String(impacts[k])}
                  onValueChange={(v) => setImpacts((prev) => ({ ...prev, [k]: Number(v) }))}
                >
                  <SelectTrigger id={`impact-${k}`} className="bg-card">
                    <SelectValue placeholder="Select rating" />
                  </SelectTrigger>
                  <SelectContent>
                    {IMPACT_LEVELS.map((level, i) => (
                      <SelectItem key={level} value={String(i + 1)}>
                        {level}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p id={`impact-${k}`} className="rounded-md border bg-muted px-3 py-2 text-sm font-medium">
                  {impacts[k] === null ? "Not rated" : impactLevel(impacts[k])}
                </p>
              )}
            </div>
          ))}
        </div>
        <div className="mt-5 max-w-xs space-y-1.5">
          <Label htmlFor="review-due-date">Review due date</Label>
          {editing ? <Input id="review-due-date" type="date" value={reviewDueDate} onChange={(e) => setReviewDueDate(e.target.value)} /> : (
            <p className="text-sm">{a.reviewDueDate ?? "No due date set"}</p>
          )}
          <p className="text-xs text-muted-foreground">The reviewers see an overdue reminder after this date.</p>
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="justification">Supporting justification</Label>
            {editing ? (
              <Textarea id="justification" rows={5} value={justification} onChange={(e) => setJustification(e.target.value)} />
            ) : (
              <p id="justification" className="min-h-20 rounded-md border bg-muted px-3 py-2 text-sm whitespace-pre-wrap">
                {a.justification || "None provided."}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="assessment-comments">Assessment comments</Label>
            {editing ? (
              <Textarea id="assessment-comments" rows={5} value={comments} onChange={(e) => setComments(e.target.value)} />
            ) : (
              <p id="assessment-comments" className="min-h-20 rounded-md border bg-muted px-3 py-2 text-sm whitespace-pre-wrap">
                {a.comments || "None provided."}
              </p>
            )}
          </div>
        </div>
      </Panel>

      {actions.length > 0 ? (
        <Panel title="Your actions" description={`Current stage: ${STATUS_LABEL[a.status]}`} className="print:hidden">
          {needsNote || has("submit") ? (
            <div className="mb-4 space-y-1.5">
              <Label htmlFor="action-note">
                {has("submit") && a.status !== "draft"
                  ? "Response to observations"
                  : "Comments and observations"}
              </Label>
              <Textarea
                id="action-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Required when returning, rejecting or opening a revision."
              />
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {has("edit") ? (
              <Button variant="secondary" disabled={busy} onClick={() => run.mutate({ work: save, done: "Draft saved." })}>
                Save draft
              </Button>
            ) : null}
            {has("submit") ? (
              <Button
                disabled={busy}
                onClick={() =>
                  run.mutate({
                    work: async () => {
                      if (editing) await save();
                      await rpc("submit_assessment", { _id: a.id, _comment: note });
                    },
                    done: "Submitted for BCMS review.",
                  })
                }
              >
                {a.status === "draft" ? "Submit for BCMS review" : "Resubmit for BCMS review"}
              </Button>
            ) : null}
            {has("start_review") ? (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => run.mutate({ work: () => rpc("start_review", { _id: a.id }), done: "Review started." })}
              >
                Start review
              </Button>
            ) : null}
            {has("bcms_approve") ? (
              <Button disabled={busy} onClick={() => decide("bcms_decide", "approve", "Approved and forwarded to the Department Head.")}>
                Approve and forward to Department Head
              </Button>
            ) : null}
            {has("bcms_return") ? (
              <Button variant="outline" disabled={busy} onClick={() => decide("bcms_decide", "return", "Returned to the Process Owner.")}>
                Return to Process Owner
              </Button>
            ) : null}
            {has("head_approve") ? (
              <Button disabled={busy} onClick={() => decide("head_decide", "approve", "Final approval recorded. The BIA is now locked.")}>
                Give final approval
              </Button>
            ) : null}
            {has("head_return") ? (
              <Button variant="outline" disabled={busy} onClick={() => decide("head_decide", "return", "Returned for correction.")}>
                Return for correction
              </Button>
            ) : null}
            {has("head_reject") ? (
              <Button variant="destructive" disabled={busy} onClick={() => decide("head_decide", "reject", "BIA rejected.")}>
                Reject
              </Button>
            ) : null}
            {has("open_revision") ? (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() =>
                  run.mutate({
                    work: () => rpc("request_revision", { _id: a.id, _comment: note }),
                    done: "Revision opened for the Process Owner.",
                  })
                }
              >
                Open an authorised revision
              </Button>
            ) : null}
            {has("comment") ? (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => run.mutate({ work: () => rpc("add_comment", { _id: a.id, _comment: note }), done: "Comment added." })}
              >
                Add comment only
              </Button>
            ) : null}
          </div>
        </Panel>
      ) : null}

      <Attachments assessmentId={a.id} editable={editing} />

      <Panel title="Approval history" description="Every step is recorded and cannot be changed.">
        <ol className="space-y-4 border-l pl-5">
          {history.map((h) => (
            <li key={h.id} className="relative">
              <span className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full bg-primary" />
              <p className="text-sm font-medium">{h.action}</p>
              <p className="text-xs text-muted-foreground">
                {h.actor_name || "System"}
                {h.actor_role ? ` · ${h.actor_role}` : ""} · {formatDateTime(h.created_at)}
                {h.to_status && h.to_status !== h.from_status ? ` · ${STATUS_LABEL[h.to_status]}` : ""}
              </p>
              {h.assessment_snapshot ? (
                <details className="mt-2 rounded-md border p-3 text-sm">
                  <summary className="cursor-pointer font-medium">Retained approved assessment values</summary>
                  <dl className="mt-2 space-y-1">
                    {IMPACT_KEYS.map((key) => {
                      const rating = h.assessment_snapshot?.[`${key}_impact`];
                      return <div key={key}>{IMPACT_LABEL[key]}: {typeof rating === "number" ? impactLevel(rating) : "–"}</div>;
                    })}
                    <div>Justification: {String(h.assessment_snapshot["justification"] ?? "")}</div>
                    <div>Approved by: {String(h.assessment_snapshot["final_approved_by_name"] ?? "")}</div>
                  </dl>
                </details>
              ) : null}
              {h.comment ? (
                <p className="mt-1 rounded-md bg-muted px-3 py-2 text-sm whitespace-pre-wrap">{h.comment}</p>
              ) : null}
            </li>
          ))}
        </ol>
      </Panel>
    </main>
  );
}
