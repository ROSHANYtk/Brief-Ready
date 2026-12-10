import { useState } from "react";
import { Copy, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { projectTypeLabel } from "@/lib/projectTypes";

export default function TemplateCard({ template, onEdit, onDelete }) {
  const [confirming, setConfirming] = useState(false);
  const prompts = template.prompts ?? [];

  async function copyQuestions() {
    try {
      await navigator.clipboard.writeText(prompts.map((prompt, index) => `${index + 1}. ${prompt}`).join("\n"));
      toast.success("Intake questions copied");
    } catch {
      toast.error("Could not copy to the clipboard");
    }
  }

  return (
    <article className="glass glass-hover group flex flex-col rounded-2xl p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-heading text-[14.5px] font-medium">{template.name}</p>
          <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.12em] text-primary">
            {projectTypeLabel(template.project_type)}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-white/10 px-2 py-0.5 font-mono text-[9.5px] text-white/30">
          {prompts.length}
        </span>
      </div>

      {template.note && <p className="mt-3 text-[12px] leading-relaxed text-muted-foreground">{template.note}</p>}

      <ol className="mt-3 space-y-1.5">
        {prompts.slice(0, 4).map((prompt, index) => (
          <li key={index} className="flex gap-2 text-[12px] leading-relaxed text-foreground/70">
            <span className="font-mono text-[10px] text-white/25">{String(index + 1).padStart(2, "0")}</span>
            <span className="min-w-0">{prompt}</span>
          </li>
        ))}
        {prompts.length > 4 && (
          <li className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/25">
            + {prompts.length - 4} more
          </li>
        )}
        {prompts.length === 0 && (
          <li className="text-[12px] italic text-muted-foreground">No questions yet.</li>
        )}
      </ol>

      <div className="mt-4 flex items-center gap-1.5 border-t border-white/[0.06] pt-3">
        <button
          type="button"
          onClick={copyQuestions}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1.5 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
        >
          <Copy className="h-3 w-3" /> Copy
        </button>
        <button
          type="button"
          onClick={() => onEdit(template)}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1.5 text-[11px] text-muted-foreground transition-colors hover:border-white/25 hover:text-foreground"
        >
          <Pencil className="h-3 w-3" /> Edit
        </button>
        <button
          type="button"
          onClick={() => (confirming ? onDelete(template.id) : setConfirming(true))}
          onMouseLeave={() => setConfirming(false)}
          className={
            confirming
              ? "ml-auto inline-flex items-center gap-1.5 rounded-full border border-danger/40 bg-danger/10 px-2.5 py-1.5 text-[11px] text-danger"
              : "ml-auto inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1.5 text-[11px] text-muted-foreground transition-colors hover:border-danger/40 hover:text-danger"
          }
        >
          <Trash2 className="h-3 w-3" /> {confirming ? "Confirm" : "Delete"}
        </button>
      </div>
    </article>
  );
}