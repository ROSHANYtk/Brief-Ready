import { useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function DeliverableList({ items = [], onChange }) {
  const [draft, setDraft] = useState("");
  const done = items.filter((item) => item.done).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;

  function add() {
    const value = draft.trim();
    if (!value) return;
    onChange([...items, { id: `d${Date.now()}`, title: value, note: "", done: false }]);
    setDraft("");
  }

  return (
    <section className="glass-soft rounded-2xl p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Deliverables</h3>
        <span className="font-mono text-[10px] tabular-nums text-white/30">
          {done}/{items.length}
        </span>
      </div>

      <div className="mt-2 h-[3px] w-full overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-500"
          style={{ width: `${pct}%`, boxShadow: "0 0 12px hsl(var(--primary))" }}
        />
      </div>

      <ul className="mt-3 space-y-1">
        {items.map((item) => (
          <li key={item.id} className="group flex items-start gap-2.5 rounded-lg px-1 py-1 hover:bg-white/[0.03]">
            <button
              type="button"
              onClick={() => onChange(items.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)))}
              className={cn(
                "mt-[1px] flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors",
                item.done ? "border-primary bg-primary text-primary-foreground" : "border-white/20 hover:border-primary/60",
              )}
              aria-label={item.done ? "Mark not done" : "Mark done"}
            >
              {item.done && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
            </button>
            <div className="min-w-0 flex-1">
              <p className={cn("text-[12.5px] leading-relaxed", item.done ? "text-white/35 line-through" : "text-foreground/85")}>
                {item.title}
              </p>
              {item.note && <p className="mt-0.5 text-[11px] leading-relaxed text-white/30">{item.note}</p>}
            </div>
            <button
              type="button"
              onClick={() => onChange(items.filter((i) => i.id !== item.id))}
              className="mt-0.5 shrink-0 text-white/30 transition-all hover:text-danger focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
              aria-label="Remove deliverable"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-2 flex items-center gap-2 px-1">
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
          placeholder="Add a deliverable"
          className="min-w-0 flex-1 bg-transparent text-[11.5px] text-muted-foreground placeholder:text-white/20 focus:outline-none"
        />
      </div>
    </section>
  );
}