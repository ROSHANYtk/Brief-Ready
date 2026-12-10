import { buildRequirementDependencyGraph } from "./dsa/dependencyGraph.js";

const SIGNALS = {
  specificDeadline:
    /(\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b|\b(?:in|within)\s+\d+\s+(?:days?|weeks?|months?)\b|\b(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?\b|\bq[1-4]\s*\d{4}\b)/i,
  urgencyOnly:
    /\b(next week|next month|soon|asap|urgently|urgent|right away|immediately|quickly|as soon as possible|tight[- ]?ish|demo day)\b/i,
  budget: /(budget|cost|price|pricing|rate|retainer|invoice|\$|€|£|₹|\busd\b|\beur\b|\binr\b|per hour|fixed fee|upfront)/i,
  audience: /\b(audience|users?|customers?|clients?|visitors?|readers?|b2b|b2c|students?|enterprise|smb|founders?|teams?|developers?)\b/i,
};

const LEVELS = [
  { max: 30, level: "low", label: "Low risk" },
  { max: 55, level: "moderate", label: "Moderate risk" },
  { max: 78, level: "high", label: "High risk" },
  { max: 100, level: "critical", label: "Critical risk" },
];

export function riskLevelMeta(score) {
  return LEVELS.find((l) => score <= l.max) ?? LEVELS[LEVELS.length - 1];
}

const impactFor = (points) => (points >= 12 ? "high" : points >= 7 ? "medium" : "low");
const factor = (label, points, why) => ({ label, points, impact: impactFor(points), why });

/**
 * Deterministic Risk Radar & Project Readiness calculator.
 * Never invents values: every score, factor, and readiness metric derives strictly
 * from the client message text and the current requirement statuses/evidence.
 */
export function computeRisk(message = "", requirements = []) {
  const factors = [];
  let score = 10;

  const total = requirements.length;
  const missing = requirements.filter((r) => r.status === "missing").length;
  const unclear = requirements.filter((r) => r.status === "unclear").length;
  const needsReview = requirements.filter((r) => r.status === "needs_review").length;
  const confirmed = requirements.filter((r) => r.status === "confirmed").length;
  const unsupported = requirements.filter(
    (r) =>
      r.status !== "missing" &&
      (!(r.evidence || []).some((e) => e.verified) || r.verification?.supported === false),
  ).length;

  if (missing) {
    const pts = Math.min(36, missing * 8);
    score += pts;
    factors.push(
      factor(
        `${missing} essential detail${missing > 1 ? "s" : ""} missing`,
        pts,
        "Missing core requirements cause scope surprises and rework once design or engineering starts.",
      ),
    );
  }
  if (needsReview) {
    const pts = Math.min(24, needsReview * 6);
    score += pts;
    factors.push(
      factor(
        `${needsReview} requirement${needsReview > 1 ? "s" : ""} need${needsReview === 1 ? "s" : ""} human review`,
        pts,
        "Claims lack verified supporting evidence in the client message and must be confirmed by a human.",
      ),
    );
  }
  if (unclear) {
    const pts = Math.min(25, unclear * 5);
    score += pts;
    factors.push(
      factor(
        `${unclear} requirement${unclear > 1 ? "s" : ""} left vague`,
        pts,
        "Ambiguous expectations lead to misaligned estimates and revision loops.",
      ),
    );
  }
  if (!confirmed) {
    score += 8;
    factors.push(
      factor(
        "Nothing in the message is fully confirmed",
        8,
        "Starting without at least one verified, unambiguous requirement leaves the entire scope unanchored.",
      ),
    );
  }
  const hasSpecificDeadline = SIGNALS.specificDeadline.test(message);
  const hasUrgencyOnly = !hasSpecificDeadline && SIGNALS.urgencyOnly.test(message);
  const timelineStatus = hasSpecificDeadline
    ? "specific_deadline"
    : hasUrgencyOnly
      ? "urgency_without_deadline"
      : "none";

  if (timelineStatus === "none") {
    score += 14;
    factors.push(
      factor(
        "No deadline or timeline mentioned",
        14,
        "Without a target date or window, delivery milestones and staffing cannot be planned reliably.",
      ),
    );
  } else if (timelineStatus === "urgency_without_deadline") {
    score += 10;
    factors.push(
      factor(
        "Urgency mentioned without a specific deadline",
        10,
        "Terms like 'ASAP', 'urgently', or 'next week' signal urgency without a concrete target date.",
      ),
    );
  }
  if (!SIGNALS.budget.test(message)) {
    score += 12;
    factors.push(
      factor(
        "Budget never comes up",
        12,
        "Unstated budget constraints risk proposing solutions that exceed what the client can approve.",
      ),
    );
  }
  if (!SIGNALS.audience.test(message)) {
    score += 6;
    factors.push(
      factor(
        "Target audience is unclear",
        6,
        "Design, messaging, and UX decisions depend on who will actually use the product.",
      ),
    );
  }
  const words = message.trim().split(/\s+/).filter(Boolean).length;
  if (words < 60) {
    score += 12;
    factors.push(
      factor(
        "The request is barely a paragraph",
        12,
        "Short intake messages leave critical edge cases and constraints unspoken.",
      ),
    );
  }
  if (unsupported) {
    const pts = Math.min(9, unsupported * 3);
    score += pts;
    factors.push(
      factor(
        `${unsupported} claim${unsupported > 1 ? "s" : ""} without supporting evidence`,
        pts,
        "Requirements without verified quote support may reflect assumptions rather than client intent.",
      ),
    );
  }

  const baseScore = 10;
  const addedPoints = factors.reduce((sum, f) => sum + f.points, 0);
  score = Math.max(4, Math.min(100, Math.round(score)));
  const meta = riskLevelMeta(score);

  const graph = buildRequirementDependencyGraph(requirements);
  const confirmedBlockers = graph.blockers;
  const blockedDownstreamSet = new Set();
  for (const b of confirmedBlockers) {
    for (const id of b.blocksIds) blockedDownstreamSet.add(id);
  }

  const unresolved = missing + unclear + needsReview;
  const percent = total > 0 ? Math.round((confirmed / total) * 100) : 0;
  const readinessStatus =
    total === 0
      ? "Not analyzed"
      : needsReview > 0
        ? "Needs human review"
        : unresolved > 0
          ? "Needs clarification"
          : "Ready for kickoff";

  const explanation =
    total === 0
      ? "Analyze a client message to measure project readiness."
      : confirmedBlockers.length > 0
        ? `${confirmedBlockers.length} unresolved blocker${confirmedBlockers.length === 1 ? "" : "s"} directly block${confirmedBlockers.length === 1 ? "s" : ""} ${blockedDownstreamSet.size} downstream requirement${blockedDownstreamSet.size === 1 ? "" : "s"} and must be resolved before kickoff.`
        : needsReview > 0
          ? `${needsReview} item${needsReview === 1 ? "" : "s"} require human review (conflicts or unverified evidence) before kickoff.`
          : unresolved > 0
            ? `${unresolved} requirement${unresolved === 1 ? "" : "s"} remain unclear or missing; clarify before quoting.`
            : "All extracted requirements are verified and ready for kickoff.";

  return {
    score,
    level: meta.level,
    label: meta.label,
    factors: factors.sort((a, b) => b.points - a.points),
    breakdown: {
      baseScore,
      addedPoints,
      totalScore: score,
      timelineStatus,
      formula: "Base 10 + sum of active risk factors (clamped 4–100)",
    },
    readiness: {
      percent,
      confirmed,
      unresolved,
      total,
      status: readinessStatus,
      blockingCount: confirmedBlockers.length,
      blockedDownstreamCount: blockedDownstreamSet.size,
      explanation,
    },
  };
}
