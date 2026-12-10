import { useState } from "react";
import { Copy, Check } from "lucide-react";
import { toast } from "sonner";

export default function QuestionCard({ item, index = 0 }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(item.text);
      setCopied(true);
      toast.success("Question copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy to the clipboard");
    }
  }

  return (
    <article className="glass glass-hover group relative flex flex-col rounded-2xl p-4 animate-fade-up" style={{ animationDelay: `${index * 50}ms` }}>
      <div className="flex items-start justify-between gap-2">
        <span className="rounded-full border border-white/10 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-primary">
          {item.category}
        </span>
        <button
          type="button"
          onClick={copy}
          aria-label="Copy question"
          className="shrink-0 rounded-full p-1.5 text-white/25 opacity-0 transition-all hover:bg-white/5 hover:text-foreground group-hover:opacity-100"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      </div>

      <p className="mt-2.5 text-[13px] font-medium leading-snug">{item.text}</p>

      {item.why && (
        <p className="mt-2 border-l border-white/10 pl-2.5 text-[11.5px] leading-relaxed text-muted-foreground">
          {item.why}
        </p>
      )}
    </article>
  );
}
