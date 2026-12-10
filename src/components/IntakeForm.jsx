import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, CircleDashed, HelpCircle, Loader2, Lock, RotateCcw, ShieldAlert, Sparkles } from "lucide-react";
import { analyzeClientBrief } from "@/lib/server-fns";
import { saveBrief } from "@/lib/briefStore";
import { SAMPLE_BRIEFS } from "@/lib/samples";
import ProjectTypePicker from "@/components/ProjectTypePicker";
import { isRetryableAIMessage } from "@/lib/aiErrors";

const STAGES = ["Reading the message", "Extracting requirements", "Verifying every quote", "Scoring the risk"];

const STATUS_LEGEND = [
  { icon: CheckCircle2, label: "Confirmed", tone: "text-success", copy: "Stated outright, verified quote supports it." },
  { icon: HelpCircle, label: "Unclear", tone: "text-warn", copy: "Mentioned, but vague or needs detail." },
  { icon: CircleDashed, label: "Missing", tone: "text-danger", copy: "Essential for scope, never mentioned." },
  { icon: ShieldAlert, label: "Needs Review", tone: "text-primary", copy: "Evidence failed or ambiguous — human check needed." },
];

export default function IntakeForm() {
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const [projectType, setProjectType] = useState("website");
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState("");
  const [retryable, setRetryable] = useState(false);
  const [providerFailed, setProviderFailed] = useState(false);
  const [lastProvider, setLastProvider] = useState("gemini");
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (!loading) {
      setStage(0);
      return;
    }
    const id = setInterval(() => setStage((s) => (s + 1) % STAGES.length), 1500);
    return () => clearInterval(id);
  }, [loading]);

  function applySample(sample) {
    setMessage(sample.message);
    setProjectType(sample.projectType);
    setError("");
    setRetryable(false);
    setProviderFailed(false);
  }

  async function runAnalysis(provider = "gemini") {
    if (inFlightRef.current) return;
    const trimmed = message.trim();
    if (trimmed.length < 40) {
      setError("Paste a little more — at least a couple of sentences so the evidence can be checked.");
      setRetryable(false);
      setProviderFailed(false);
      return;
    }
    inFlightRef.current = true;
    setLastProvider(provider);
    setError("");
    setRetryable(false);
    setProviderFailed(false);
    setLoading(true);
    try {
      const result = await analyzeClientBrief({ data: { message: trimmed, projectType, provider } });
      const saved = await saveBrief({
        project_type: projectType,
        client_message: trimmed,
        summary: result.summary,
        requirements: result.requirements,
        optional_suggestions: result.optional_suggestions ?? [],
        risk: result.risk,
        status: "draft",
      });
      navigate({ to: "/briefs/$briefId", params: { briefId: saved.id } });
    } catch (err) {
      const msg = err?.message || "The analysis did not come back. Try again in a moment.";
      setError(msg);
      setRetryable(isRetryableAIMessage(msg));
      setProviderFailed(true);
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }

  async function onSubmit(event) {
    event.preventDefault();
    await runAnalysis("gemini");
  }

  return (
    <section id="intake" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20 pb-24 sm:pt-24">
      <div className="grid gap-4 lg:grid-cols-[1.45fr_0.75fr]">
        <form
          onSubmit={onSubmit}
          className="glass glass-sheen relative overflow-hidden rounded-3xl"
        >
          {loading && (
            <div className="pointer-events-none absolute inset-x-0 top-0 h-32 animate-scan bg-gradient-to-b from-transparent via-primary/15 to-transparent" />
          )}

          <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5 sm:px-6">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Client message</span>
            </div>
            <span className="font-mono text-[11px] tabular-nums text-white/25">{message.length}</span>
          </div>

          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            disabled={loading}
            spellCheck={false}
            placeholder="We're launching our first product and need a landing page before demo day. Premium but warm. We have a logo, no copy. Budget is flexible…"
            className="min-h-[240px] w-full resize-y bg-transparent px-5 py-5 font-mono text-[13px] leading-[1.75] text-foreground/90 placeholder:text-white/25 focus:outline-none disabled:opacity-60 sm:min-h-[280px] sm:px-6"
          />

          <div className="border-t border-white/[0.06] px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Project type</p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-white/20">Samples</span>
                {SAMPLE_BRIEFS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => applySample(sample)}
                    disabled={loading}
                    className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-40"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-3">
              <ProjectTypePicker value={projectType} onChange={setProjectType} />
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-white/[0.06] bg-white/[0.015] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="min-h-[20px]">
              {error ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <p className="text-[12.5px] text-danger">{error}</p>
                  {retryable && !loading && (
                    <button
                      type="button"
                      onClick={() => runAnalysis(lastProvider)}
                      className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary/20"
                    >
                      <RotateCcw className="h-3 w-3" /> Retry
                    </button>
                  )}
                  {providerFailed && lastProvider === "gemini" && !loading && (
                    <button
                      type="button"
                      onClick={() => runAnalysis("openai")}
                      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-white/30 hover:text-foreground"
                    >
                      Try OpenAI fallback
                    </button>
                  )}
                </div>
              ) : (
                <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
                  <Lock className="h-3 w-3" /> Private to your account. Only the message is sent for analysis.
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={loading}
              className="group relative inline-flex items-center justify-center gap-2.5 overflow-hidden rounded-full bg-primary px-6 py-3 font-heading text-[14.5px] font-semibold text-primary-foreground transition-all duration-200 hover:shadow-[0_0_45px_-8px_hsl(var(--primary))] active:scale-[0.985] disabled:cursor-wait disabled:opacity-90"
            >
              <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {STAGES[stage]}
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Verify this brief
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </>
              )}
            </button>
          </div>
        </form>

        <aside className="flex flex-col gap-4">
          <div className="glass rounded-3xl p-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-primary">What comes back</p>
            <div className="mt-5 space-y-4">
              {STATUS_LEGEND.map(({ icon: Icon, label, tone, copy }) => (
                <div key={label} className="flex gap-3">
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone}`} strokeWidth={1.8} />
                  <div>
                    <p className="text-[13px] font-medium">{label}</p>
                    <p className="text-[12px] leading-relaxed text-muted-foreground">{copy}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="my-5 h-px bg-white/[0.07]" />
            <ul className="space-y-2 font-mono text-[11.5px] uppercase tracking-[0.1em] text-muted-foreground">
              <li className="flex justify-between"><span>Risk radar</span><span className="text-white/30">rules-based</span></li>
              <li className="flex justify-between"><span>Scope brief</span><span className="text-white/30">editable</span></li>
              <li className="flex justify-between"><span>Deliverables</span><span className="text-white/30">checklist</span></li>
              <li className="flex justify-between"><span>Questions</span><span className="text-white/30">prioritised</span></li>
            </ul>
          </div>

          <div className="glass-tint rounded-3xl p-5">
            <p className="text-[12.5px] leading-relaxed text-foreground/80">
              <span className="font-medium text-primary">Founders launch faster.</span> Every unclear detail gets turned into a
              question you can send before the kickoff call.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}