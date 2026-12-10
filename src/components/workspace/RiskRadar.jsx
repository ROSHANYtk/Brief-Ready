import { ShieldAlert } from "lucide-react";
import { riskLevelMeta } from "@/lib/risk";
import { riskTone } from "./RiskBadge";
import { cn } from "@/lib/utils";

const IMPACT_CLS = {
  high: "border-danger/30 bg-danger/10 text-danger",
  medium: "border-warn/30 bg-warn/10 text-warn",
  low: "border-white/15 bg-white/[0.04] text-muted-foreground",
};

export default function RiskRadar({ risk }) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const color = riskTone(risk.score);
  const offset = circumference * (1 - risk.score / 100);
  const readiness = risk.readiness;

  return (
    <section className="glass rounded-3xl p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-3.5 w-3.5 text-primary" strokeWidth={1.8} />
          <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">Risk radar</span>
        </div>
        <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-white/30">Rules-based</span>
      </div>

      <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="relative h-[112px] w-[112px] shrink-0 self-center sm:self-start">
          <svg viewBox="0 0 112 112" className="h-full w-full -rotate-90">
            <circle cx="56" cy="56" r={radius} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="7" />
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.22,1,0.36,1), stroke 400ms" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-heading text-[26px] font-semibold leading-none tabular-nums" style={{ color }}>
              {risk.score}
            </span>
            <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-white/30">/ 100</span>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium" style={{ color }}>
            {riskLevelMeta(risk.score).label}
          </p>
          <ul className="mt-2.5 space-y-2.5">
            {risk.factors.slice(0, 5).map((factor) => (
              <li key={factor.label} className="space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium leading-snug text-foreground/85">{factor.label}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {factor.impact && (
                      <span
                        className={cn(
                          "rounded-full border px-1.5 py-[1px] font-mono text-[8.5px] uppercase tracking-[0.1em]",
                          IMPACT_CLS[factor.impact] ?? IMPACT_CLS.low,
                        )}
                      >
                        {factor.impact}
                      </span>
                    )}
                    <span className="font-mono text-[10px] tabular-nums text-white/30">+{factor.points}</span>
                  </div>
                </div>
                {factor.why && <p className="text-[11px] leading-relaxed text-muted-foreground">{factor.why}</p>}
              </li>
            ))}
            {risk.factors.length === 0 && (
              <li className="text-[11.5px] text-muted-foreground">Nothing flagged. Unusually tidy request.</li>
            )}
          </ul>
        </div>
      </div>

      {risk.breakdown && (
        <p className="mt-3 border-t border-white/[0.06] pt-2.5 font-mono text-[10px] text-white/40">
          Score calculation: Base {risk.breakdown.baseScore} + {risk.breakdown.addedPoints} pts ({risk.factors.length}{" "}
          factor{risk.factors.length === 1 ? "" : "s"}) = {risk.score}/100
        </p>
      )}

      {readiness && (
        <div className="mt-3 border-t border-white/[0.06] pt-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              Project readiness
            </span>
            <span className="font-mono text-[10.5px] text-foreground/80">
              {readiness.percent}% · {readiness.status}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-success transition-[width] duration-500"
              style={{ width: `${readiness.percent}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-white/35">
            {readiness.confirmed} confirmed / {readiness.unresolved} unresolved out of {readiness.total} requirements
          </p>
          {readiness.explanation && (
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{readiness.explanation}</p>
          )}
        </div>
      )}
    </section>
  );
}
