import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import AppShell from "@/components/shell/AppShell";
import RiskOverview from "@/components/reports/RiskOverview";
import RiskDistribution from "@/components/reports/RiskDistribution";
import WarningSigns from "@/components/reports/WarningSigns";
import BriefRow from "@/components/dashboard/BriefRow";
import { listBriefs } from "@/lib/briefStore";
import { requireAdmin } from "@/lib/roles";
import { summarize } from "@/lib/briefInsights";

export const Route = createFileRoute("/_authed/risk-reports")({
  head: () => ({
    meta: [
      { title: "Risk reports — BriefReady" },
      { name: "description", content: "Aggregated risk scores and recurring warning signs across your client briefs." },
    ],
  }),
  beforeLoad: requireAdmin,
  component: RiskReportsPage,
});

function RiskReportsPage() {
  const [briefs, setBriefs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    listBriefs()
      .then((rows) => alive && setBriefs(rows))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const stats = useMemo(() => summarize(briefs), [briefs]);
  const ranked = useMemo(() => [...stats.rows].sort((a, b) => b.risk.score - a.risk.score), [stats.rows]);

  return (
    <AppShell
      eyebrow="Risk"
      title="Risk reports"
      description="Where the risk in your pipeline actually comes from, aggregated across every brief you have analyzed."
    >
      {loading ? (
        <div className="space-y-3">
          <div className="glass h-[196px] animate-pulse rounded-3xl opacity-60" />
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="glass h-[180px] animate-pulse rounded-3xl opacity-60" />
            <div className="glass h-[180px] animate-pulse rounded-3xl opacity-60" />
          </div>
        </div>
      ) : stats.total === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/[0.14] bg-white/[0.02] px-6 py-16 text-center backdrop-blur-xl">
          <p className="font-heading text-lg font-medium">No risk to report yet</p>
          <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
            Analyze a client message first. Every brief contributes its score and warning signs to this report.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2.5 text-[12.5px] transition-colors hover:border-primary/40 hover:text-primary"
          >
            Analyze a client message
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          <RiskOverview stats={stats} />

          <div className="grid gap-3 lg:grid-cols-2">
            <RiskDistribution levels={stats.levels} total={stats.total} />
            <WarningSigns signs={stats.signs} />
          </div>

          <div className="pt-5">
            <div className="flex items-end justify-between">
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-primary">Ranked</p>
                <h2 className="mt-1.5 font-heading text-lg font-medium">Briefs by risk</h2>
              </div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/25">{ranked.length} briefs</p>
            </div>
            <div className="mt-3 space-y-2">
              {ranked.map((brief, index) => (
                <BriefRow key={brief.id} brief={brief} index={index} />
              ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}