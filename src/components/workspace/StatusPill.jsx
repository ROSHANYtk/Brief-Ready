import { cn } from "@/lib/utils";

const STATUS_STYLES = {
  confirmed: "border-success/30 bg-success/10 text-success",
  unclear: "border-warn/30 bg-warn/10 text-warn",
  missing: "border-danger/30 bg-danger/10 text-danger",
  needs_review: "border-primary/35 bg-primary/10 text-primary",
};

const DOT_STYLES = {
  confirmed: "bg-success",
  unclear: "bg-warn",
  missing: "bg-danger",
  needs_review: "bg-primary",
};

const STATUS_LABELS = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
  needs_review: "Needs Review",
};

export default function StatusPill({ status }) {
  const statusKey = STATUS_STYLES[status] ? status : "unclear";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em]",
        STATUS_STYLES[statusKey],
      )}
    >
      <span className={cn("h-1 w-1 rounded-full", DOT_STYLES[statusKey])} />
      {STATUS_LABELS[statusKey]}
    </span>
  );
}
