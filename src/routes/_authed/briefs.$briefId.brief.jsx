import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Copy, ShieldCheck } from "lucide-react";
import { useBrief } from "@/lib/briefContext";
import { toast } from "sonner";
import BriefEditor from "@/components/workspace/BriefEditor";
import DeliverableList from "@/components/workspace/DeliverableList";
import QuestionList from "@/components/workspace/QuestionList";
import ScopeDriftPanel from "@/components/workspace/ScopeDriftPanel";
import { formatBrief } from "@/lib/briefMarkdown";
import { exportFormatMeta, readPrefs } from "@/lib/prefs";
import { appendAuditEvent, listClarificationResolutions, recordClarificationAnswer } from "@/lib/briefStore";

export const Route = createFileRoute("/_authed/briefs/$briefId/brief")({
  ssr: false,
  component: BriefPage,
});

function BriefPage() {
  const { brief, updateBrief, saveBriefNow } = useBrief();
  const [format, setFormat] = useState("markdown");
  const [resolutions, setResolutions] = useState([]);
  const formatMeta = exportFormatMeta(format);

  useEffect(() => {
    setFormat(readPrefs().exportFormat);
  }, []);

  useEffect(() => {
    if (!brief?.id) return;
    let alive = true;
    listClarificationResolutions(brief.id)
      .then((rows) => {
        if (alive && Array.isArray(rows)) setResolutions(rows);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [brief?.id]);

  const doc = brief.brief;

  if (!doc) {
    return (
      <div className="glass mx-auto max-w-md rounded-3xl p-8 text-center">
        <h1 className="font-heading text-xl font-semibold">No brief yet</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
          Review the findings first, then approve them to generate the scope document.
        </p>
        <Link
          to="/briefs/$briefId"
          params={{ briefId: brief.id }}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-[13px] font-semibold text-primary-foreground transition-shadow hover:shadow-[0_0_40px_-10px_hsl(var(--primary))]"
        >
          Back to findings
        </Link>
      </div>
    );
  }

  async function copyBrief() {
    try {
      await navigator.clipboard.writeText(formatBrief(brief, format));
      toast.success(`Brief copied as ${formatMeta.label.toLowerCase()}`);
    } catch {
      toast.error("Could not copy to the clipboard");
    }
  }

  const hasUnresolvedReview = (brief.requirements ?? []).some((r) => r.status === "needs_review");

  async function toggleApproval() {
    if (brief.status !== "approved" && hasUnresolvedReview) {
      toast.error("Resolve all Needs Review items in Findings before marking the brief as approved.");
      return;
    }
    const nextStatus = brief.status === "approved" ? "review" : "approved";
    await (saveBriefNow ?? updateBrief)({
      status: nextStatus,
      approved_at: new Date().toISOString(),
    });
    appendAuditEvent({
      briefId: brief.id,
      actorType: "human",
      eventType: nextStatus === "approved" ? "brief_approved" : "brief_reopened",
      targetType: "brief",
      targetId: brief.id,
      previousValue: { status: brief.status },
      newValue: { status: nextStatus },
      reason: nextStatus === "approved" ? "Brief approved by human reviewer." : "Brief moved back to review.",
    }).catch(() => {});
    toast.success(nextStatus === "approved" ? "Brief marked as approved" : "Brief moved back to review");
  }

  async function handleRecordAnswer(question, clientAnswer) {
    try {
      const res = await recordClarificationAnswer({
        briefId: brief.id,
        questionId: question.id,
        questionText: question.question,
        clientAnswer,
        questionCategory: question.category ?? null,
        targetIds: question.targetIds ?? question.covers ?? [],
      });
      if (res?.brief) {
        updateBrief({
          requirements: res.brief.requirements,
          questions: res.brief.questions,
          risk: res.brief.risk,
        });
      }
      if (res?.resolution) {
        setResolutions((prev) => [res.resolution, ...prev]);
      }
      toast.success(res?.assessment?.summary || "Clarification answer recorded");
      const impactCount = res?.assessment?.impactReports?.length ?? 0;
      if (impactCount > 0) {
        toast.info(
          `Downstream impact detected on ${impactCount} requirement${impactCount === 1 ? "" : "s"}. Review Findings for affected dependencies.`
        );
      }
    } catch (err) {
      toast.error(err?.message || "Could not record clarification answer");
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
            {brief.status === "approved" ? "Approved scope" : "Draft scope · In review"}
          </p>
          <h1 className="mt-1.5 font-heading text-2xl font-semibold tracking-[-0.03em]">Project brief</h1>
          <p className="mt-1 text-[12px] text-muted-foreground">Edit anything inline. Changes save as you type.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleApproval}
            title={
              brief.status !== "approved" && hasUnresolvedReview
                ? "Resolve all Needs Review items in Findings first"
                : undefined
            }
            className={
              brief.status === "approved"
                ? "inline-flex items-center gap-2 rounded-full bg-success px-4 py-2.5 text-[12.5px] font-semibold text-black transition-opacity hover:opacity-90"
                : "inline-flex items-center gap-2 rounded-full border border-success/35 bg-success/10 px-4 py-2.5 text-[12.5px] font-medium text-success transition-colors hover:bg-success/20"
            }
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {brief.status === "approved" ? "Approved" : "Mark as approved"}
          </button>
          <button
            type="button"
            onClick={copyBrief}
            className="group inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2.5 text-[12.5px] transition-all hover:border-primary/40 hover:text-primary"
          >
            <Copy className="h-3.5 w-3.5" /> Copy as {formatMeta.label.toLowerCase()}
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <BriefEditor doc={doc} onChange={(next) => updateBrief({ brief: next })} />

        <div className="space-y-3">
          <DeliverableList items={brief.deliverables ?? []} onChange={(items) => updateBrief({ deliverables: items })} />
          <QuestionList
            items={brief.questions ?? []}
            onChange={(items) => updateBrief({ questions: items })}
            resolutions={resolutions}
            onRecordAnswer={handleRecordAnswer}
          />

          <div className="glass-soft flex items-start gap-2.5 rounded-2xl p-4">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              Every confirmed requirement in this brief traces back to a verbatim quote from the client message.
            </p>
          </div>
        </div>
      </div>

      <ScopeDriftPanel
        baselineRequirements={brief.requirements ?? []}
        briefId={brief.id}
        approvedEdgeKeys={brief.approved_dependency_edges ?? []}
        onBriefUpdated={(updated) => {
          if (updated) {
            updateBrief({
              client_message: updated.client_message,
              requirements: updated.requirements,
              risk: updated.risk,
              approved_dependency_edges: updated.approved_dependency_edges ?? [],
              status: updated.status,
            });
          }
        }}
      />
    </div>
  );
}