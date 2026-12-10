import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { projectTypeLabel } from "@/lib/projectTypes";
import { BRIEF_STATUS, briefStatus, shortDate } from "@/lib/briefInsights";
import { riskTone } from "@/components/workspace/RiskBadge";

export default function BriefRow({ brief }) {
  const status = briefStatus(brief);
  const meta = BRIEF_STATUS[status];
  const score = brief.risk?.score ?? 0;
  const color = riskTone(score);
  const requirements = brief.requirements ?? [];

  return (
    <Link
      to="/briefs/$briefId"
      params={{ briefId: brief.id }}
      className="glass glass-hover group flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl p-4"
    >
      <div className="min-w-0 flex-1 basis-56">
        <div className="flex items-baseline gap-2">
          <span className="font-heading text-[13.5px] font-medium">{projectTypeLabel(brief.project_type)}</span>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-white/25">
            {requirements.length} reqs
          </span>
        </div>
        <p className="mt-0.5 truncate text-[12px] text-muted-foreground">{brief.summary || brief.client_message}</p>
      </div>

      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.12em]",
          meta.cls,
        )}
      >
        <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
        {meta.label}
      </span>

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