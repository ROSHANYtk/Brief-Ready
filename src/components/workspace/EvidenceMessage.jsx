import { useEffect, useMemo, useRef } from "react";
import { Quote } from "lucide-react";
import { buildSegments } from "@/lib/evidence";
import { cn } from "@/lib/utils";

export default function EvidenceMessage({ message, requirements, selectedId, onClear }) {
  const segments = useMemo(() => buildSegments(message, requirements, selectedId), [message, requirements, selectedId]);
  const selectedRef = useRef(null);
  const verified = (requirements ?? []).reduce(
    (sum, r) => sum + (r.evidence ?? []).filter((e) => e.verified).length,
    0,
  );
  const selectedReq = selectedId ? (requirements ?? []).find((r) => r.id === selectedId) : null;
  const hasSelectedHighlight = segments.some((s) => s.selected);

  useEffect(() => {
    if (selectedId && selectedRef.current) {
      selectedRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [selectedId]);

  let attachedSelectedRef = false;

  return (
    <section className="glass overflow-hidden rounded-3xl">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
        <div className="flex items-center gap-2">
          <Quote className="h-3.5 w-3.5 text-primary" />
          <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">Source message</span>
        </div>
        <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/25">{verified} quotes verified</span>
      </div>

      <div className="max-h-[52vh] overflow-y-auto px-4 py-4">
        <p className="whitespace-pre-wrap font-mono text-[12.5px] leading-[1.95] text-foreground/80">
          {segments.map((segment, index) => {
            if (!segment.highlight) {
              return <span key={index}>{segment.text}</span>;
            }
            const attachRef = segment.selected && !attachedSelectedRef;
            if (attachRef) attachedSelectedRef = true;
            return (
              <span
                key={index}
                ref={attachRef ? selectedRef : undefined}
                className={cn(
                  "rounded-[3px] px-0.5 transition-colors duration-300",
                  segment.selected
                    ? "bg-primary/25 text-foreground shadow-[inset_0_-2px_0_hsl(var(--primary))]"
                    : "text-foreground underline decoration-primary/40 decoration-2 underline-offset-[3px]",
                )}
              >
                {segment.text}
              </span>
            );
          })}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] px-4 py-2.5">
        {selectedId ? (
          <>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">
              {hasSelectedHighlight
                ? `Tracing: ${selectedReq?.title ?? "selected requirement"}`
                : "No verified quote in source message for this item"}
            </span>
            <button
              type="button"
              onClick={onClear}
              className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-primary/80 transition-colors hover:text-primary"
            >
              Clear highlight ×
            </button>
          </>
        ) : (
          <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/25">
            Tap a requirement to trace it in the text
          </p>
        )}
      </div>
    </section>
  );
}
