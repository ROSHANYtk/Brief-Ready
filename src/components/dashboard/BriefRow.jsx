import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { projectTypeLabel } from "@/lib/projectTypes";
import { BRIEF_STATUS, briefStatus, shortDate } from "@/lib/briefInsights";
import { riskTone } from "@/components/workspace/RiskBadge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { saveBrief } from "@/lib/briefStore";

const STATUS_OPTIONS = [
  { value: "draft", label: "Draft" },
  { value: "review", label: "In review" },
  { value: "approved", label: "Approved" },
];

export default function BriefRow({ brief, onUpdate, index = 0 }) {
  const [open, setOpen] = useState(false);
  const [currentStatus, setCurrentStatus] = useState(briefStatus(brief));
  const meta = BRIEF_STATUS[currentStatus] ?? BRIEF_STATUS.draft;
  const score = brief.risk?.score ?? 0;
  const color = riskTone(score);
  const requirements = brief.requirements ?? [];

  const handleStatusChange = async (newStatus) => {
    if (newStatus === "approved" && requirements.some((r) => r.status === "needs_review")) {
      setOpen(false);
      return;
    }
    setCurrentStatus(newStatus);
    setOpen(false);

    try {
      const updated = await saveBrief({
        ...brief,
        status: newStatus,
        ...(newStatus === "approved" ? { approved_at: new Date().toISOString() } : {}),
      });
      if (onUpdate) onUpdate(updated);
    } catch (error) {
      console.error("Failed to update brief status:", error);
      // Revert on error
      setCurrentStatus(briefStatus(brief));
    }
  };

  return (
    <Link
      to="/briefs/$briefId"
      params={{ briefId: brief.id }}
      className="glass glass-hover group flex w-full min-w-0 max-w-full flex-wrap items-center gap-x-4 gap-y-2 overflow-hidden rounded-2xl p-4 animate-fade-up"
      style={{ animationDelay: `${index * 50}ms` }}
    >
      <div className="min-w-0 max-w-full flex-1 basis-48 sm:basis-56">
        <div className="flex items-baseline gap-2">
          <span className="font-heading text-[13.5px] font-medium">{projectTypeLabel(brief.project_type)}</span>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-white/25">
            {requirements.length} reqs
          </span>
        </div>
        <p className="mt-0.5 truncate text-[12px] text-muted-foreground">{brief.summary || brief.client_message}</p>
      </div>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.12em] transition-all duration-200 hover:scale-105",
            meta.cls,
          )}
        >
          <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
          {meta.label}
        </PopoverTrigger>
        <PopoverContent
          className="w-40 p-1"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
            }
          }}
        >
          <div className="flex flex-col gap-0.5">
            {STATUS_OPTIONS.map((option) => {
              const optionMeta = BRIEF_STATUS[option.value];
              const isSelected = currentStatus === option.value;
              return (
                <button
                  key={option.value}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleStatusChange(option.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleStatusChange(option.value);
                    }
                  }}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors",
                    "hover:bg-white/5 focus:bg-white/5 focus:outline-none",
                    isSelected && "bg-white/10",
                  )}
                >
                  <span className={cn("h-2 w-2 rounded-full", optionMeta.dot)} />
                  <span className="flex-1 font-mono text-[10px] uppercase tracking-[0.1em]">{option.label}</span>
                  {isSelected && <Check className="h-3 w-3 text-white/60" />}
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>

      <div className="flex shrink-0 items-center gap-2">
        <span className="font-mono text-[11px] tabular-nums" style={{ color }}>
          {score}
        </span>
        <div className="h-1 w-20 overflow-hidden rounded-full bg-white/[0.08]">
          <div
            className="h-full rounded-full transition-[width] duration-500"
            style={{ width: `${score}%`, backgroundColor: color }}
          />
        </div>
      </div>

      <span className="shrink-0 font-mono text-[10px] text-white/25">{shortDate(brief.updated_date ?? brief.created_date)}</span>
      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-white/20 transition-colors group-hover:text-primary" />
    </Link>
  );
}
