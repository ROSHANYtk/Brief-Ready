import StatTile from "./StatTile";
import { riskTone } from "@/components/workspace/RiskBadge";

const LEVEL_BUCKETS = [
  { id: "low", label: "Low", color: "#34d399" },
  { id: "moderate", label: "Moderate", color: "#fbbf24" },
  { id: "high", label: "High", color: "#fb923c" },
  { id: "critical", label: "Critical", color: "#f43f5e" },
];

export default function DashboardStats({ stats }) {
  const avgColor = stats.total ? riskTone(stats.avg) : undefined;

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Briefs" value={stats.total} hint="In this workspace" index={0} />
        <StatTile
          label="Avg risk"
          value={stats.total ? stats.avg : "—"}
          hint={stats.total ? "Out of 100" : "No briefs yet"}
          color={stats.total ? avgColor : undefined}
          index={1}
        />
        <StatTile
          label="Open questions"
          value={stats.questions}
          hint="Unasked across all briefs"
          index={2}
        />
        <StatTile
          label="Missing details"
          value={stats.missing}
          hint={`${stats.confirmed} confirmed`}
          index={3}
        />
      </div>

      {stats.total > 0 && (
        <div className="glass rounded-2xl p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Risk distribution</p>
          <div className="mt-3 space-y-2">
            {LEVEL_BUCKETS.map((bucket) => {
              const count = stats.levels[bucket.id] ?? 0;
              const share = stats.total ? Math.round((count / stats.total) * 100) : 0;
              return (
                <div key={bucket.id} className="flex items-center gap-3">
                  <span className="w-16 text-[11.5px] text-foreground/70">{bucket.label}</span>
                  <div className="flex-1 overflow-hidden rounded-full bg-white/[0.06] h-1.5">
                    <div
                      className="h-full rounded-full transition-[width] duration-500"
                      style={{ width: `${share}%`, backgroundColor: bucket.color }}
                    />
                  </div>
                  <span className="w-6 text-right font-mono text-[10px] tabular-nums text-white/30">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
