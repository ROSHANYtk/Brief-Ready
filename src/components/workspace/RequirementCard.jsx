import { useState } from "react";
import { Check, Pencil, ShieldAlert, ShieldCheck, X } from "lucide-react";
import StatusPill from "./StatusPill";
import { cn } from "@/lib/utils";

const CATEGORY = {
  scope: "Scope",
  timeline: "Timeline",
  budget: "Budget",
  audience: "Audience",
  technical: "Technical",
  content: "Content",
  design: "Design",
  success: "Success",
};

const STATUSES = [
  { value: "confirmed", label: "Confirmed", activeCls: "border border-success/40 bg-success/15 text-success" },
  { value: "unclear", label: "Unclear", activeCls: "border border-warn/40 bg-warn/15 text-warn" },
  { value: "missing", label: "Missing", activeCls: "border border-danger/40 bg-danger/15 text-danger" },
  { value: "needs_review", label: "Needs Review", activeCls: "border border-primary/40 bg-primary/15 text-primary" },
];

export default function RequirementCard({ requirement, selected, onSelect, onUpdate }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ title: requirement.title, detail: requirement.detail });

  function startEdit() {
    setDraft({ title: requirement.title, detail: requirement.detail });
    setEditing(true);
  }

  function commit() {
    onUpdate({ title: draft.title.trim() || requirement.title, detail: draft.detail.trim() });
    setEditing(false);
  }

  const verification = requirement.verification;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={() => onSelect(selected ? null : requirement.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(selected ? null : requirement.id);
        }
      }}
      className={cn(
        "group relative cursor-pointer rounded-2xl border p-4 transition-all duration-200",
        selected
          ? "border-primary/45 bg-primary/[0.055] shadow-[0_0_50px_-30px_hsl(var(--primary))]"
          : "border-white/[0.1] bg-white/[0.035] backdrop-blur-xl hover:border-white/25 hover:bg-white/[0.055]",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <StatusPill status={requirement.status} />
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/25">
            {CATEGORY[requirement.category] ?? requirement.category}
          </span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            editing ? setEditing(false) : startEdit();
          }}
          className="rounded-full p-1.5 text-white/35 transition-all hover:bg-white/5 hover:text-foreground focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
          aria-label="Edit requirement"
        >
          {editing ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
        </button>
      </div>

      {editing ? (
        <div className="mt-3 space-y-2" onClick={(e) => e.stopPropagation()}>
          <input
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            className="w-full rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-[13.5px] font-medium focus:border-primary/50 focus:outline-none"
          />
          <textarea
            value={draft.detail}
            onChange={(e) => setDraft({ ...draft, detail: e.target.value })}
            rows={3}
            className="w-full resize-none rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-[12.5px] leading-relaxed focus:border-primary/50 focus:outline-none"
          />
          <button
            type="button"
            onClick={commit}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[11.5px] font-semibold text-primary-foreground"
          >
            <Check className="h-3 w-3" /> Save
          </button>
        </div>
      ) : (
        <>
          <h3 className="mt-2.5 text-[14.5px] font-medium leading-snug tracking-[-0.01em]">{requirement.title}</h3>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">{requirement.detail}</p>

          {requirement.evidence?.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {requirement.evidence.map((item, index) => (
                <li key={index} className="flex gap-2">
                  <span
                    className={cn(
                      "mt-[3px] h-1.5 w-1.5 shrink-0 rounded-full",
                      item.verified ? "bg-success" : "bg-danger",
                    )}
                  />
                  <p
                    className={cn(
                      "font-mono text-[11px] leading-relaxed",
                      item.verified ? "text-foreground/60" : "text-danger/80 line-through",
                    )}
                  >
                    “{item.quote}”
                  </p>
                </li>
              ))}
            </ul>
          )}

          {verification?.note && (
            <div
              className={cn(
                "mt-2.5 flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5",
                requirement.status === "needs_review" || !verification.supported
                  ? "border-primary/25 bg-primary/[0.06]"
                  : "border-white/[0.06] bg-white/[0.02]",
              )}
            >
              {verification.supported ? (
                <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-success" />
              ) : (
                <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
              )}
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground/80">
                  {requirement.status === "needs_review" ? "Needs Review: " : verification.supported ? "Verified: " : "Unverified: "}
                </span>
                {verification.note}
              </p>
            </div>
          )}

          {requirement.why && (
            <p className="mt-3 border-l border-white/10 pl-2.5 text-[11.5px] leading-relaxed text-white/35">
              {requirement.why}
            </p>
          )}
        </>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1" onClick={(e) => e.stopPropagation()}>
        {STATUSES.map(({ value, label, activeCls }) => (
          <button
            key={value}
            type="button"
            onClick={() => onUpdate({ status: value })}
            className={cn(
              "rounded-full px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.1em] transition-colors",
              requirement.status === value
                ? activeCls
                : "text-white/25 hover:bg-white/5 hover:text-foreground/70",
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
