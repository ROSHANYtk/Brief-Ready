import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { listBriefs } from "@/lib/briefStore";
import { projectTypeLabel } from "@/lib/projectTypes";
import { computeRisk } from "@/lib/risk";
import { riskTone } from "@/components/workspace/RiskBadge";

export default function RecentBriefs() {
  const [briefs, setBriefs] = useState([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const rows = await listBriefs();
        if (alive) setBriefs(rows.slice(0, 4));
      } catch {
        /* nothing saved yet */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (!briefs.length) return null;

  return (
    <section className="mx-auto max-w-6xl px-5 pb-24">
      <div className="flex items-center justify-between">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">Recently analyzed</p>
        <span className="font-mono text-[10.5px] text-white/25">{briefs.length} saved</span>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {briefs.map((brief) => {
          const risk = computeRisk(brief.client_message, brief.requirements);
          return (
            <Link
              key={brief.id}
              to="/briefs/$briefId"
              params={{ briefId: brief.id }}
              className="glass glass-hover group flex flex-col justify-between rounded-2xl p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-heading text-[13.5px] font-medium">{projectTypeLabel(brief.project_type)}</p>
                <ArrowUpRight className="h-3.5 w-3.5 text-white/20 transition-colors group-hover:text-primary" />
              </div>
              <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-muted-foreground">
                {brief.summary || "Client request"}
              </p>
              <div className="mt-3 flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.12em]">
                <span style={{ color: riskTone(risk.score) }}>{risk.score} risk</span>
                <span className="text-white/15">/</span>
                <span className="text-white/30">{(brief.requirements ?? []).length} reqs</span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}