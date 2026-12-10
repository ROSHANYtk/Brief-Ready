import { cn } from "@/lib/utils";
import { riskLevelMeta } from "@/lib/risk";

const TONE = {
  low: "#34d399",
  moderate: "#fbbf24",
  high: "#fb923c",
  critical: "#f43f5e",
};

export function riskTone(score) {
  return TONE[riskLevelMeta(score).level] ?? TONE.moderate;
}

export default function RiskBadge({ risk, className, accentColor }) {
  if (!risk) return null;
  const color = accentColor ?? riskTone(risk.score);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em]",
        className,
      )}
      style={{ color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color, boxShadow: `0 0 8px ${color}` }} />
      {risk.label}
      <span className="text-white/30">{risk.score}</span>
    </span>
  );
}