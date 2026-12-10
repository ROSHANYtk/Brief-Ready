import { riskTone } from "@/components/workspace/RiskBadge";
import { riskLevelMeta } from "@/lib/risk";

export default function RiskOverview({ stats }) {
  const color = stats.total ? riskTone(stats.avg) : undefined;
  const meta = stats.total ? riskLevelMeta(stats.avg) : null;

  return (
    <section className="glass rounded-3xl p-5 sm:p-6">
      <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-primary">Overview</p>

      <div className="mt-4 flex flex-wrap items-center gap-8">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Average score</p>
          <p
            className="mt-1 font-heading text-[48px] font-semibold leading-none tabular-nums tracking-[-0.03em]"
            style={color ? { color } : undefined}
          >
            {stats.total ? stats.avg : "—"}
          </p>
          {meta && (
            <p className="mt-1 text-[12.5px]" style={{ color }}>
              {meta.label}
            </p>
          )}
        </div>

        <div className="flex gap-6">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Briefs</p>
            <p className="mt-1 font-heading text-[22px] font-semibold">{stats.total}</p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Missing</p>
            <p className="mt-1 font-heading text-[22px] font-semibold text-danger">{stats.missing}</p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Confirmed</p>
            <p className="mt-1 font-heading text-[22px] font-semibold text-success">{stats.confirmed}</p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Questions</p>
            <p className="mt-1 font-heading text-[22px] font-semibold">{stats.questions}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
