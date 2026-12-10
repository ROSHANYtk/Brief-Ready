import { computeRisk, riskLevelMeta } from "./risk.js";

export const BRIEF_STATUS = {
  approved: { label: "Approved", cls: "border-success/30 bg-success/10 text-success", dot: "bg-success" },
  review: { label: "In review", cls: "border-warn/30 bg-warn/10 text-warn", dot: "bg-warn" },
  draft: { label: "Draft", cls: "border-white/15 bg-white/[0.05] text-white/55", dot: "bg-white/40" },
};

export function briefStatus(brief) {
  if (brief.status === "approved") return "approved";
  if (brief.brief || brief.status === "review" || (brief.requirements ?? []).length) return "review";
  return "draft";
}

/** Risk is recomputed so edits to requirement statuses are reflected everywhere. */
export function withRisk(brief) {
  return { ...brief, risk: computeRisk(brief.client_message, brief.requirements) };
}

export function summarize(briefs) {
  const rows = briefs.map(withRisk);
  const total = rows.length;
  const counts = { approved: 0, review: 0, draft: 0 };
  const levels = { low: 0, moderate: 0, high: 0, critical: 0 };
  let scoreSum = 0;
  let questions = 0;
  let missing = 0;
  let confirmed = 0;
  let needsReview = 0;
  const signs = new Map();

  rows.forEach((row) => {
    counts[briefStatus(row)] += 1;
    levels[riskLevelMeta(row.risk.score).level] += 1;
    scoreSum += row.risk.score;
    questions += (row.questions ?? []).filter((q) => !q.asked).length;
    (row.requirements ?? []).forEach((r) => {
      if (r.status === "missing") missing += 1;
      if (r.status === "confirmed") confirmed += 1;
      if (r.status === "needs_review") needsReview += 1;
    });
    row.risk.factors.forEach((f) => {
      const current = signs.get(f.label) ?? { label: f.label, count: 0, points: 0 };
      signs.set(f.label, { label: f.label, count: current.count + 1, points: current.points + f.points });
    });
  });

  return {
    rows,
    total,
    avg: total ? Math.round(scoreSum / total) : 0,
    counts,
    levels,
    questions,
    missing,
    confirmed,
    needsReview,
    signs: [...signs.values()].sort((a, b) => b.count - a.count || b.points - a.points),
  };
}

export function shortDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}