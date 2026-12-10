import { useState } from "react";
import { Check, Copy, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { MAX_CLARIFICATION_QUESTIONS } from "@/lib/briefVerification";

const PRIORITY = {
  high: { label: "High", cls: "border-danger/30 bg-danger/10 text-danger" },
  medium: { label: "Medium", cls: "border-warn/30 bg-warn/10 text-warn" },
  low: { label: "Low", cls: "border-white/15 bg-white/[0.04] text-muted-foreground" },
};

const RANK = { high: 0, medium: 1, low: 2 };

export default function QuestionList({ items = [], onChange }) {
  const [draft, setDraft] = useState("");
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
                </div>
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