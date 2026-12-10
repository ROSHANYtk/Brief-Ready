import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import AppShell from "@/components/shell/AppShell";
import DashboardStats from "@/components/dashboard/DashboardStats";
import BriefRow from "@/components/dashboard/BriefRow";
import { listBriefs } from "@/lib/briefStore";
import { briefStatus, summarize } from "@/lib/briefInsights";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — BriefReady" },
      { name: "description", content: "Every client brief in your workspace with its status and current risk score." },
    ],
  }),
  component: DashboardPage,
});

const FILTERS = [
  { id: "all", label: "All" },
  { id: "review", label: "In review" },
  { id: "approved", label: "Approved" },
];

export function DashboardPage() {
  const [briefs, setBriefs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const rows = await listBriefs();
        if (alive) setBriefs(rows);
      } catch {
        /* an empty dashboard is the right fallback */
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const stats = useMemo(() => summarize(briefs), [briefs]);
  const rows = filter === "all" ? stats.rows : stats.rows.filter((brief) => briefStatus(brief) === filter);
  const counts = { all: stats.total, review: stats.counts.review, approved: stats.counts.approved };

  return (
    <AppShell
      eyebrow="Workspace"
      title="Dashboard"
      description="Everything you have analyzed, with where each brief stands and what still needs a decision."
      actions={
        <Link
          to="/analyze"
          className="group inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-[13px] font-semibold text-primary-foreground transition-shadow duration-200 hover:shadow-[0_0_40px_-10px_hsl(var(--primary))]"
        >
          <Plus className="h-3.5 w-3.5" />
          New brief
        </Link>
      }
    >
      <DashboardStats stats={stats} />

      <div className="mt-8 flex items-center justify-between gap-3">
        <div className="glass-soft flex gap-1 rounded-full p-1">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={cn(
                "rounded-full px-3 py-1.5 text-[12px] transition-colors",
                filter === item.id ? "bg-white/[0.1] text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
              <span className="ml-1.5 font-mono text-[10px] text-white/30">{counts[item.id]}</span>
            </button>
          ))}
        </div>
        <p className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-white/25 sm:block">
          {loading ? "loading" : `${rows.length} shown`}
        </p>
      </div>

      <div className="mt-3 space-y-2">
        {loading
          ? [0, 1, 2].map((key) => <div key={key} className="glass h-[76px] animate-pulse rounded-2xl opacity-60" />)
          : rows.map((brief) => <BriefRow key={brief.id} brief={brief} />)}

        {!loading && stats.total === 0 && (
          <div className="rounded-3xl border border-dashed border-white/[0.14] bg-white/[0.02] px-6 py-14 text-center backdrop-blur-xl">
            <p className="font-heading text-lg font-medium">No briefs yet</p>
            <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
              Paste a client message on the home page and every brief you analyze shows up here.
            </p>
            <Link
              to="/analyze"
              className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2.5 text-[12.5px] transition-colors hover:border-primary/40 hover:text-primary"
            >
              Analyze a client message
            </Link>
          </div>
        )}

        {!loading && stats.total > 0 && rows.length === 0 && (
          <p className="glass rounded-2xl px-4 py-8 text-center text-[12.5px] text-muted-foreground">
            Nothing in this state right now.
          </p>
        )}
      </div>
    </AppShell>
  );
}