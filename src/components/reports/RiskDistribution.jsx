const BUCKETS = [
  { id: "low", label: "Low", color: "#34d399" },
  { id: "moderate", label: "Moderate", color: "#fbbf24" },
  { id: "high", label: "High", color: "#fb923c" },
  { id: "critical", label: "Critical", color: "#f43f5e" },
];

export default function RiskDistribution({ levels, total }) {
  return (
    <section className="glass rounded-3xl p-5">
      <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">Where the risk sits</p>
      <div className="mt-4 space-y-3">
        {BUCKETS.map((bucket) => {
          const count = levels[bucket.id] ?? 0;
          const share = total ? Math.round((count / total) * 100) : 0;
          return (
            <div key={bucket.id}>
              <div className="flex items-baseline justify-between">
                <span className="text-[12px] text-foreground/80">{bucket.label}</span>
                <span className="font-mono text-[10.5px] tabular-nums text-white/30">
                  {count} · {share}%
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full transition-[width] duration-500"
                  style={{ width: `${share}%`, backgroundColor: bucket.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}