import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { CheckCircle2, Lightbulb, Loader2, Plus, ShieldAlert, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import RequirementCard from "./RequirementCard";
import EvidenceMessage from "./EvidenceMessage";
import RiskRadar from "./RiskRadar";
import DependencyGraph from "./DependencyGraph";
import { computeRisk } from "@/lib/risk";
import { generateProjectBrief } from "@/lib/server-fns";

export default function FindingsView({ brief, updateBrief, saveBriefNow, briefId }) {
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [generating, setGenerating] = useState(false);
  const [reviewConfirmed, setReviewConfirmed] = useState(false);

  const requirements = brief.requirements ?? [];
  const suggestions = brief.optional_suggestions ?? [];
  const risk = computeRisk(brief.client_message, requirements);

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
    const next = requirements.map((r) => {
      if (r.id !== id) return r;
      const updated = { ...r, ...patch };
      if (patch.status && patch.status !== "needs_review") {
        delete updated.contradictsIds;
      }
      return updated;
    });
    updateBrief({ requirements: next });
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
    if (generating || !canGenerate) return;
    setGenerating(true);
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
      const persist = saveBriefNow ?? ((patch) => Promise.resolve(updateBrief(patch)));
      await persist({
        brief: result.brief,
        deliverables: result.deliverables,
        questions: result.questions,
        status: "review",
        approved_at: new Date().toISOString(),
      });
      toast.success("Project brief generated");
      navigate({ to: "/briefs/$briefId/brief", params: { briefId } });
    } catch (err) {
      toast.error(err?.message || "Could not generate the brief");
    } finally {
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
          <DependencyGraph requirements={requirements} selectedId={selected} onSelect={setSelected} />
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
