import { useState } from "react";
import { Check, Copy, MessageSquarePlus, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { MAX_CLARIFICATION_QUESTIONS } from "@/lib/briefVerification";

const PRIORITY = {
  high: { label: "High", cls: "border-danger/30 bg-danger/10 text-danger" },
  medium: { label: "Medium", cls: "border-warn/30 bg-warn/10 text-warn" },
  low: { label: "Low", cls: "border-white/15 bg-white/[0.04] text-muted-foreground" },
};

const RANK = { high: 0, medium: 1, low: 2 };

export default function QuestionList({ items = [], onChange, resolutions = [], onRecordAnswer }) {
  const [draft, setDraft] = useState("");
  const [answeringId, setAnsweringId] = useState(null);
  const [answerDraft, setAnswerDraft] = useState("");
  const [savingAnswer, setSavingAnswer] = useState(false);
  const ordered = [...items]
    .sort((a, b) => (RANK[a.priority] ?? 1) - (RANK[b.priority] ?? 1))
    .slice(0, MAX_CLARIFICATION_QUESTIONS);
  const atLimit = ordered.length >= MAX_CLARIFICATION_QUESTIONS;

  async function copyAll() {
    const text = ordered
      .map((item, index) => `${index + 1}. ${item.question}${item.why ? `\n   (${item.why})` : ""}`)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Questions copied");
    } catch {
      toast.error("Could not copy to the clipboard");
    }
  }

  function add() {
    const value = draft.trim();
    if (!value || atLimit) return;
    onChange([...ordered, { id: `q${Date.now()}`, question: value, why: "", priority: "medium", asked: false }]);
    setDraft("");
  }

  return (
    <section className="glass-soft rounded-2xl p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Priority clarification questions ({ordered.length}/{MAX_CLARIFICATION_QUESTIONS})
          </h3>
          <p className="mt-1 text-[11px] text-white/25">Top {MAX_CLARIFICATION_QUESTIONS} highest-impact questions before kickoff.</p>
        </div>
        <button
          type="button"
          onClick={copyAll}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1.5 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
        >
          <Copy className="h-3 w-3" /> Copy all
        </button>
      </div>

      <ol className="mt-3 space-y-2">
        {ordered.map((item, index) => {
          const meta = PRIORITY[item.priority] ?? PRIORITY.medium;
          return (
            <li
              key={item.id}
              className={cn(
                "group flex gap-3 rounded-xl border border-white/[0.06] px-3 py-2.5 transition-colors hover:border-white/15",
                item.asked && "opacity-45",
              )}
            >
              <span className="mt-[2px] font-mono text-[10px] tabular-nums text-white/25">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn("text-[12.5px] leading-relaxed text-foreground/90", item.asked && "line-through")}>
                  {item.question}
                </p>
                {item.why && <p className="mt-1 text-[11px] leading-relaxed text-white/30">{item.why}</p>}
                <div className="mt-2 flex items-center gap-2">
                  <span className={cn("rounded-full border px-2 py-[3px] font-mono text-[9px] uppercase tracking-[0.1em]", meta.cls)}>
                    {meta.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => onChange(items.map((i) => (i.id === item.id ? { ...i, asked: !i.asked } : i)))}
                    className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-white/25 transition-colors hover:text-primary"
                  >
                    <Check className="h-2.5 w-2.5" /> {item.asked ? "Asked" : "Mark asked"}
                  </button>
                  {onRecordAnswer && (
                    <button
                      type="button"
                      onClick={() => {
                        setAnsweringId(answeringId === item.id ? null : item.id);
                        setAnswerDraft("");
                      }}
                      className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-primary/75 transition-colors hover:text-primary"
                    >
                      <MessageSquarePlus className="h-2.5 w-2.5" /> Record answer
                    </button>
                  )}
                </div>

                {answeringId === item.id && onRecordAnswer && (
                  <div className="mt-2.5 space-y-2 rounded-xl border border-white/10 bg-black/30 p-2.5">
                    <textarea
                      value={answerDraft}
                      onChange={(e) => setAnswerDraft(e.target.value)}
                      rows={2}
                      placeholder="Paste exact client answer (e.g. Fixed budget is $15,000 and launch date is 2026-06-15)…"
                      className="w-full resize-y rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11.5px] text-foreground placeholder:text-white/25 focus:border-primary/50 focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={savingAnswer || answerDraft.trim().length < 2}
                        onClick={async () => {
                          setSavingAnswer(true);
                          try {
                            await onRecordAnswer(item, answerDraft.trim());
                            setAnsweringId(null);
                            setAnswerDraft("");
                          } finally {
                            setSavingAnswer(false);
                          }
                        }}
                        className="rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground disabled:opacity-40"
                      >
                        {savingAnswer ? "Reassessing…" : "Save & reassess"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAnsweringId(null)}
                        className="text-[11px] text-white/40 hover:text-foreground"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {resolutions
                  .filter((res) => res.question_id === item.id)
                  .map((res) => {
                    const outcomes = (res.reassessment ?? []).map((r) => r.outcome).filter(Boolean);
                    const hasContradiction = outcomes.includes("contradictory");
                    const hasConfirmed = outcomes.includes("confirmed");
                    const boxStyle = hasContradiction
                      ? "border-danger/30 bg-danger/[0.05]"
                      : hasConfirmed
                        ? "border-success/20 bg-success/[0.04]"
                        : "border-warn/25 bg-warn/[0.04]";
                    const labelStyle = hasContradiction
                      ? "text-danger"
                      : hasConfirmed
                        ? "text-success"
                        : "text-warn";
                    return (
                      <div key={res.id} className={`mt-2 rounded-xl border px-2.5 py-2 text-[11px] ${boxStyle}`}>
                        <p className={`font-mono text-[9px] uppercase tracking-[0.1em] ${labelStyle}`}>
                          Client answer recorded
                        </p>
                        <p className="mt-0.5 text-foreground/85">“{res.client_answer}”</p>
                        {res.reassessment?.length > 0 && (
                          <ul className="mt-1.5 space-y-1 text-[10.5px] text-muted-foreground">
                            {res.reassessment.map((r, idx) => {
                              const outcome = r.outcome ?? r.newStatus ?? "needs_review";
                              const outcomeClass =
                                outcome === "confirmed"
                                  ? "border-success/35 bg-success/10 text-success"
                                  : outcome === "contradictory"
                                    ? "border-danger/35 bg-danger/10 text-danger"
                                    : "border-warn/35 bg-warn/10 text-warn";
                              return (
                                <li key={idx} className="flex flex-wrap items-center gap-1.5">
                                  <span className={`rounded-full border px-1.5 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em] ${outcomeClass}`}>
                                    {outcome.replace(/_/g, " ")}
                                  </span>
                                  <span className="font-medium text-foreground/85">{r.title}:</span>
                                  <span className="font-mono uppercase">{r.previousStatus} → {r.newStatus}</span>
                                  <span>({r.note})</span>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    );
                  })}
              </div>
              <button
                type="button"
                onClick={() => onChange(items.filter((i) => i.id !== item.id))}
                className="mt-0.5 shrink-0 text-white/25 transition-all hover:text-danger focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                aria-label="Remove question"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </li>
          );
        })}
      </ol>

      {!atLimit && (
        <div className="mt-3 flex items-center gap-2 px-1">
          <Plus className="h-3 w-3 shrink-0 text-white/20" />
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
            onBlur={add}
            placeholder="Add your own question"
            className="min-w-0 flex-1 bg-transparent text-[11.5px] text-muted-foreground placeholder:text-white/20 focus:outline-none"
          />
        </div>
      )}
    </section>
  );
}