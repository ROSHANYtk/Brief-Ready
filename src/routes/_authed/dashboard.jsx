import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import AppShell from "@/components/shell/AppShell";
import DashboardStats from "@/components/dashboard/DashboardStats";
import { DashboardInsights } from "@/components/dashboard/DashboardInsights";
import { ActivityFeed } from "@/components/dashboard/ActivityFeed";
import BriefRow from "@/components/dashboard/BriefRow";
import SpecularButton from "@/components/ui/SpecularButton";
import { listBriefs } from "@/lib/briefStore";
import { briefStatus, summarize } from "@/lib/briefInsights";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — BriefReady" },
      { name: "description", content: "Every client brief in your workspace with its status and current risk score." },
      // Open Graph
      { property: "og:title", content: "Dashboard — BriefReady" },
      { property: "og:description", content: "Manage all your client briefs with verified requirements and risk scores in one dashboard." },
      { property: "og:type", content: "website" },
      // Twitter Card
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Dashboard — BriefReady" },
      { name: "twitter:description", content: "Manage all your client briefs with verified requirements and risk scores." },
    ],
  }),
  component: DashboardPage,
});

const FILTERS = [
  { id: "all", label: "All" },
  { id: "review", label: "In review" },
  { id: "approved", label: "Approved" },
];

function DashboardPage() {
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

  const handleBriefUpdate = (updatedBrief) => {
    setBriefs((prev) => prev.map((b) => (b.id === updatedBrief.id ? updatedBrief : b)));
  };

  return (
    <AppShell
      eyebrow="Workspace"
      title="Dashboard"
      description="Everything you have analyzed, with where each brief stands and what still needs a decision."
      actions={
        <Link to="/">
          <SpecularButton
            size="lg"
            radius={24}
            tint="#ff6b35"
            tintOpacity={0.08}
            textColor="#ffffff"
            lineColor="#ff9166"
            baseColor="#d94d1a"
            intensity={1.2}
            idleIntensity={0.4}
            className="font-heading text-[13px] font-semibold"
          >
            <Plus className="h-3.5 w-3.5" />
            New brief
          </SpecularButton>
        </Link>
      }
    >
      <DashboardInsights briefs={briefs} />

      <div className="mt-8">
        <DashboardStats stats={stats} />
      </div>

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

      <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Activity Feed - Takes 1 column */}
        <div className="min-w-0 lg:col-span-1">
          <ActivityFeed briefs={briefs} limit={8} />
        </div>

        {/* Brief List - Takes 2 columns */}
        <div className="min-w-0 space-y-2 lg:col-span-2">
          {loading
            ? [0, 1, 2].map((key) => <div key={key} className="glass h-[76px] animate-pulse rounded-2xl opacity-60" />)
            : rows.map((brief, index) => <BriefRow key={brief.id} brief={brief} index={index} onUpdate={handleBriefUpdate} />)}

          {!loading && stats.total === 0 && (
            <div className="rounded-3xl border border-dashed border-white/[0.14] bg-white/[0.02] px-6 py-14 text-center backdrop-blur-xl">
              <p className="font-heading text-lg font-medium">No briefs yet</p>
              <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
                Paste a client message on the home page and every brief you analyze shows up here.
              </p>
              <Link
                to="/"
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
      </div>
    </AppShell>
  );
}