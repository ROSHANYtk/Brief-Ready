import { useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, Lightbulb, Loader2, Plus, ShieldAlert, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import RequirementCard from "./RequirementCard";
import EvidenceMessage from "./EvidenceMessage";
import RiskRadar from "./RiskRadar";
import DependencyGraph from "./DependencyGraph";
import { computeRisk } from "@/lib/risk";
import { generateProjectBrief } from "@/lib/server-fns";
import { analyzeRequirementImpact, applyImpactReviewFlags } from "@/lib/dsa/impactAnalysis";
import { appendAuditEvent } from "@/lib/briefStore";

export default function FindingsView({ brief, updateBrief, saveBriefNow, briefId }) {
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [generating, setGenerating] = useState(false);
  const generatingRef = useRef(false);
  const [generationError, setGenerationError] = useState(null);
  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const [impactReport, setImpactReport] = useState(null);

  const requirements = brief.requirements ?? [];
  const suggestions = brief.optional_suggestions ?? [];
  const approvedEdgeKeys = brief.approved_dependency_edges ?? [];
  const risk = computeRisk(brief.client_message, requirements, { approvedEdgeKeys });

  const counts = {
    confirmed: requirements.filter((r) => r.status === "confirmed").length,
    unclear: requirements.filter((r) => r.status === "unclear").length,
    missing: requirements.filter((r) => r.status === "missing").length,
    needs_review: requirements.filter((r) => r.status === "needs_review").length,
  };

  const hasNeedsReview = counts.needs_review > 0;
  const canGenerate = requirements.length > 0 && (!hasNeedsReview || reviewConfirmed);
  const filteredRequirements =
    statusFilter === "all" ? requirements : requirements.filter((r) => r.status === statusFilter);

  function updateRequirement(id, patch) {
    const previousReq = requirements.find((r) => r.id === id) ?? null;
    let nextReq = null;
    const next = requirements.map((r) => {
      if (r.id !== id) return r;
      const updated = { ...r, ...patch };
      if (patch.status && patch.status !== "needs_review") {
        delete updated.contradictsIds;
      }
      nextReq = updated;
      return updated;
    });
    updateBrief({ requirements: next });

    if (previousReq && nextReq) {
      const impact = analyzeRequirementImpact({
        requirements: next,
        changedId: id,
        previousReq,
        nextReq,
        approvedEdgeKeys,
        deliverables: brief.deliverables ?? [],
        briefDoc: brief.brief ?? null,
      });
      setImpactReport(impact.hasImpact ? impact : null);

      appendAuditEvent({
        briefId,
        actorType: "human",
        eventType: "requirement_updated",
        targetType: "requirement",
        targetId: id,
        previousValue: { status: previousReq.status, title: previousReq.title, detail: previousReq.detail },
        newValue: { status: nextReq.status, title: nextReq.title, detail: nextReq.detail },
        evidenceRef: nextReq.evidence?.[0] ?? null,
        reason: `Updated "${nextReq.title}" (${previousReq.status} -> ${nextReq.status}).`,
      }).catch(() => {});
    }
  }

  function handleToggleApproveEdge(edgeKey) {
    const exists = approvedEdgeKeys.includes(edgeKey);
    const next = exists ? approvedEdgeKeys.filter((k) => k !== edgeKey) : [...approvedEdgeKeys, edgeKey];
    updateBrief({ approved_dependency_edges: next });
    appendAuditEvent({
      briefId,
      actorType: "human",
      eventType: "edge_approved",
      targetType: "dependency_edge",
      targetId: edgeKey,
      previousValue: { approved: exists },
      newValue: { approved: !exists },
      reason: exists ? `Unapproved inferred dependency ${edgeKey}.` : `Approved inferred dependency ${edgeKey} as confirmed blocker.`,
    }).catch(() => {});
  }

  function handleFlagImpactedForReview() {
    if (!impactReport?.allConfirmedImpacts?.length) return;
    const next = applyImpactReviewFlags(requirements, impactReport);
    updateBrief({ requirements: next });
    appendAuditEvent({
      briefId,
      actorType: "human",
      eventType: "impact_flagged",
      targetType: "requirement",
      targetId: impactReport.changedId,
      previousValue: { impactedIds: impactReport.allConfirmedImpacts.map((i) => i.id) },
      newValue: { status: "needs_review", count: impactReport.allConfirmedImpacts.length },
      reason: `Flagged ${impactReport.allConfirmedImpacts.length} downstream requirement(s) for human review after "${impactReport.changedTitle}" changed.`,
    }).catch(() => {});
    toast.success(`Flagged ${impactReport.allConfirmedImpacts.length} downstream requirement(s) as Needs Review`);
    setImpactReport(null);
  }

  function includeSuggestion(suggestion) {
    const nextReqs = [
      ...requirements,
      {
        id: `r${Date.now()}`,
        title: suggestion.title,
        detail: suggestion.detail,
        category: suggestion.category || "scope",
        status: "confirmed",
        why: suggestion.why || "Added by human reviewer from optional suggestions.",
        evidence: [],
        verification: {
          supported: true,
          support_level: "strong",
          note: "Approved by human reviewer from optional suggestions.",
        },
      },
    ];
    const nextSuggestions = suggestions.filter((s) => s.id !== suggestion.id);
    updateBrief({ requirements: nextReqs, optional_suggestions: nextSuggestions });
    toast.success("Added suggestion to reviewed requirements");
  }

  function dismissSuggestion(id) {
    updateBrief({ optional_suggestions: suggestions.filter((s) => s.id !== id) });
  }

  async function handleGenerate() {
    if (generatingRef.current || generating || !canGenerate) return;
    generatingRef.current = true;
    setGenerating(true);
    setGenerationError(null);
    try {
      const result = await generateProjectBrief({
        data: {
          message: brief.client_message,
          projectType: brief.project_type,
          humanReviewed: !hasNeedsReview || reviewConfirmed,
          requirements: requirements.map((r) => ({
            title: r.title,
            detail: r.detail,
            status: r.status,
            category: r.category,
          })),
        },
      });
      if (!result?.brief) {
        throw new Error("Brief generation returned an empty document. Please try again.");
      }
      const patch = {
        brief: result.brief,
        deliverables: result.deliverables ?? [],
        questions: result.questions ?? [],
        status: "review",
        approved_at: new Date().toISOString(),
      };
      const saved = saveBriefNow ? await saveBriefNow(patch) : await Promise.resolve(updateBrief(patch));
      if (saveBriefNow && !saved?.brief) {
        throw new Error("Generated brief could not be saved. Please try again.");
      }
      toast.success("Project brief generated");
      await navigate({ to: "/briefs/$briefId/brief", params: { briefId } });
    } catch (err) {
      const msg = err?.message || "Could not generate the brief";
      setGenerationError(msg);
      toast.error(msg);
    } finally {
      generatingRef.current = false;
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">Human review</p>
          <h1 className="mt-1 font-heading text-xl font-semibold tracking-[-0.02em]">
            {brief.summary || "Requirements"}
          </h1>
        </div>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating || !canGenerate}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-[13px] font-semibold text-primary-foreground transition-shadow disabled:cursor-not-allowed disabled:opacity-50 hover:shadow-[0_0_40px_-10px_hsl(var(--primary))]"
        >
          {generating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Generating…
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              Approve & generate brief
            </>
          )}
        </button>
      </div>

      {generationError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-danger/35 bg-danger/10 px-4 py-3 text-[12.5px] text-danger"
        >
          <span>{generationError}</span>
          <button
            type="button"
            onClick={() => setGenerationError(null)}
            className="text-danger/70 hover:text-danger"
            aria-label="Dismiss generation error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="glass-soft flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em]">
          {[
            { id: "all", label: `All (${requirements.length})`, cls: "text-foreground" },
            { id: "confirmed", label: `${counts.confirmed} Confirmed`, cls: "text-success" },
            { id: "unclear", label: `${counts.unclear} Unclear`, cls: "text-warn" },
            { id: "missing", label: `${counts.missing} Missing`, cls: "text-danger" },
            { id: "needs_review", label: `${counts.needs_review} Needs Review`, cls: "text-primary" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id)}
              aria-pressed={statusFilter === item.id}
              className={`rounded-full px-2.5 py-1 transition-colors ${item.cls} ${
                statusFilter === item.id
                  ? "bg-white/[0.12] ring-1 ring-white/20"
                  : "opacity-75 hover:bg-white/[0.06] hover:opacity-100"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {hasNeedsReview ? (
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-primary/25 bg-primary/[0.06] px-3 py-1.5 text-[12px] text-foreground/90">
            <input
              type="checkbox"
              checked={reviewConfirmed}
              onChange={(e) => setReviewConfirmed(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-white/20 bg-black/40 accent-primary"
            />
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span>Confirm human review of {counts.needs_review} flagged item{counts.needs_review === 1 ? "" : "s"}</span>
          </label>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[12px] text-success">
            <CheckCircle2 className="h-3.5 w-3.5" /> Ready for brief generation
          </span>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)]">
        <div className="space-y-4">
          {impactReport?.hasImpact && (
            <div className="rounded-2xl border border-warn/35 bg-warn/[0.06] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-warn">
                      Requirement impact intelligence
                    </p>
                    <p className="mt-1 text-[12.5px] font-medium text-foreground">
                      Change to “{impactReport.changedTitle}” — {impactReport.summary}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setImpactReport(null)}
                  className="text-white/40 hover:text-foreground"
                  aria-label="Dismiss impact report"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {impactReport.allConfirmedImpacts.length > 0 && (
                <div className="mt-3 space-y-1.5">
                  {impactReport.allConfirmedImpacts.map((hit) => (
                    <div
                      key={hit.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-[11.5px]"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-foreground">{hit.title}</span>
                        <span className="ml-2 font-mono text-[9.5px] uppercase text-white/45">
                          {hit.impactKind} (depth {hit.depth}) · {hit.severity} severity
                        </span>
                        <p className="text-[10.5px] text-muted-foreground">{hit.pathTitles.join(" → ")}</p>
                        {hit.pathEdges?.length > 0 && (
                          <p className="mt-0.5 font-mono text-[9.5px] text-white/45">
                            Trace:{" "}
                            {hit.pathEdges
                              .map((e) => `${e.fromTitle} → ${e.toTitle} [${e.basis === "explicit" ? "explicit" : e.approved ? "approved" : "inferred"}]`)
                              .join(" ; ")}
                          </p>
                        )}
                        {hit.reason && <p className="mt-0.5 text-[10.5px] text-white/55">{hit.reason}</p>}
                      </div>
                      {hit.requiresHumanReview && (
                        <span className="rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 font-mono text-[9px] uppercase text-primary">
                          Review needed
                        </span>
                      )}
                    </div>
                  ))}
                  {impactReport.affectedBriefSections?.length > 0 && (
                    <div className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-[11px] text-muted-foreground">
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-foreground/80">
                        Brief sections to review:
                      </span>{" "}
                      {impactReport.affectedBriefSections.map((s) => s.section).join(", ")}
                    </div>
                  )}
                  {impactReport.affectedDeliverables?.length > 0 && (
                    <div className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-[11px] text-muted-foreground">
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-foreground/80">
                        Checklist deliverables affected:
                      </span>{" "}
                      {impactReport.affectedDeliverables.map((d) => d.title).join(", ")}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleFlagImpactedForReview}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/15 px-3 py-1.5 text-[11.5px] font-medium text-primary hover:bg-primary/25"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Flag {impactReport.allConfirmedImpacts.length} affected requirement
                    {impactReport.allConfirmedImpacts.length === 1 ? "" : "s"} as Needs Review
                  </button>
                </div>
              )}

              {impactReport.advisoryImpacts.length > 0 && (
                <p className="mt-2.5 text-[11px] text-white/45">
                  Advisory (unapproved inferred edges): {impactReport.advisoryImpacts.map((a) => a.title).join(", ")}.
                  Approve edges in the Dependency Graph to treat them as confirmed blockers.
                </p>
              )}
            </div>
          )}

          <div className="grid gap-2 md:grid-cols-2">
            {filteredRequirements.map((req) => (
              <RequirementCard
                key={req.id}
                requirement={req}
                selected={selected === req.id}
                onSelect={setSelected}
                onUpdate={(patch) => updateRequirement(req.id, patch)}
              />
            ))}
          </div>

          {requirements.length > 0 && filteredRequirements.length === 0 && (
            <div className="glass rounded-2xl px-4 py-8 text-center">
              <p className="text-[13px] text-muted-foreground">No requirements match this filter.</p>
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                className="mt-3 rounded-full border border-white/15 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-foreground/80 hover:border-primary/40 hover:text-primary"
              >
                Show all ({requirements.length})
              </button>
            </div>
          )}

          {requirements.length === 0 && (
            <div className="glass rounded-2xl px-4 py-10 text-center">
              <p className="text-[13px] text-muted-foreground">No requirements extracted yet.</p>
            </div>
          )}

          {suggestions.length > 0 && (
            <section className="glass-soft rounded-2xl p-4">
              <div className="flex items-center gap-2">
                <Lightbulb className="h-3.5 w-3.5 text-primary" />
                <h2 className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">
                  Optional suggestions (not client requirements)
                </h2>
              </div>
              <p className="mt-1 text-[11.5px] text-white/35">
                Kept separate from missing requirements. Include only if you want them in scope.
              </p>
              <div className="mt-3 grid gap-2 md:grid-cols-2">
                {suggestions.map((suggestion) => (
                  <div
                    key={suggestion.id}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3"
                  >
                    <p className="text-[13px] font-medium text-foreground/90">{suggestion.title}</p>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">{suggestion.detail}</p>
                    {suggestion.why && (
                      <p className="mt-1.5 text-[11px] text-white/35">{suggestion.why}</p>
                    )}
                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => includeSuggestion(suggestion)}
                        className="inline-flex items-center gap-1 rounded-full border border-primary/35 bg-primary/10 px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-primary transition-colors hover:bg-primary/20"
                      >
                        <Plus className="h-2.5 w-2.5" /> Include
                      </button>
                      <button
                        type="button"
                        onClick={() => dismissSuggestion(suggestion.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-white/40 transition-colors hover:text-foreground"
                      >
                        <X className="h-2.5 w-2.5" /> Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="space-y-3">
          <RiskRadar risk={risk} />
          <DependencyGraph
            requirements={requirements}
            selectedId={selected}
            onSelect={setSelected}
            approvedEdgeKeys={approvedEdgeKeys}
            onToggleApproveEdge={handleToggleApproveEdge}
          />
          {brief.client_message && (
            <EvidenceMessage
              message={brief.client_message}
              requirements={requirements}
              selectedId={selected}
              onClear={() => setSelected(null)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
