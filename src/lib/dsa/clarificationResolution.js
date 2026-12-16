import { analyzeRequirementImpact } from "./impactAnalysis.js";

/**
 * Clarification Resolution Intelligence
 *
 * Associates client answers with relevant requirements, preserves the original
 * question and client response, evaluates deterministic evidence sufficiency
 * and contradiction against confirmed requirements, distinguishes all 5 outcomes
 * (confirmed, still_unclear, contradictory, insufficient_evidence, needs_review),
 * and connects clarification decisions with Requirement Impact Intelligence.
 */

const UNDECIDED_PATTERNS =
  /\b(haven'?t decided|not decided|undecided|not sure|unsure|don'?t know|do not know|tbd|to be decided|no idea|later|still deciding)\b/i;

const VAGUE_PATTERNS =
  /\b(soon|asap|urgently|next week|eventually|flexible|modern|premium|professional|fast|user-friendly|amazing|nice|good|reasonable)\b/i;

const CONCRETE_EVIDENCE_PATTERNS =
  /(\d|[$€£₹]\s*\d|\b\d{4}-\d{2}-\d{2}\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b|\b\d+\s+(weeks?|months?|days?|pages?|roles?|users?)\b|\b(stripe|shopify|razorpay|oauth|sso|postgres|mysql|react|ios|android|figma|csv|pdf)\b)/i;

export function findAffectedRequirementsForQuestion(question, requirements = []) {
  const reqs = Array.isArray(requirements) ? requirements : [];
  const explicitIds = new Set([
    ...(Array.isArray(question?.targetIds) ? question.targetIds : []),
    ...(Array.isArray(question?.covers) ? question.covers : []),
  ]);

  if (explicitIds.size > 0) {
    const matched = reqs.filter((r) => explicitIds.has(r.id));
    if (matched.length > 0) return matched;
  }

  // Category/keyword fallback for legacy questions without explicit targetIds
  const qText = `${question?.question ?? ""} ${question?.why ?? ""}`.toLowerCase();
  const cat = question?.category;
  if (cat) {
    const byCat = reqs.filter((r) => r.category === cat && r.status !== "confirmed");
    if (byCat.length > 0) return byCat;
  }

  const keywords = [
    ["budget", /budget|cost|price|spend|ceiling/],
    ["timeline", /timeline|deadline|launch|date|week|month/],
    ["audience", /audience|user|role|customer|persona/],
    ["content", /content|copy|image|photo|brand|asset/],
    ["design", /design|brand|ui|ux|style|layout/],
    ["technical", /tech|payment|booking|api|auth|login|hosting|database/],
    ["scope", /scope|page|feature|deliverable/],
  ];

  const matchedCats = keywords.filter(([, re]) => re.test(qText)).map(([c]) => c);
  if (matchedCats.length > 0) {
    const byMatched = reqs.filter((r) => matchedCats.includes(r.category) && r.status !== "confirmed");
    if (byMatched.length > 0) return byMatched;
  }

  return reqs.filter((r) => r.status !== "confirmed").slice(0, 1);
}

function extractNumbers(text) {
  return (String(text ?? "").match(/[$€£₹]?\d[\d,.]*[kKmM]?/g) ?? []).map((n) => n.toLowerCase().replace(/,/g, ""));
}

function detectAnswerContradiction(answer, targetReq, allRequirements = []) {
  const ansNums = extractNumbers(answer);
  const confirmedPool = allRequirements.filter(
    (r) => r.status === "confirmed" && (r.id === targetReq?.id || r.category === targetReq?.category),
  );

  for (const conf of confirmedPool) {
    const confText = `${conf.title ?? ""} ${conf.detail ?? ""} ${(conf.evidence ?? []).map((e) => e.quote).join(" ")}`;
    const confNums = extractNumbers(confText);
    if (ansNums.length > 0 && confNums.length > 0) {
      const hasConflict = ansNums.some((n) => !confNums.includes(n));
      if (hasConflict) {
        return {
          contradictory: true,
          conflictingId: conf.id,
          conflictingTitle: conf.title,
          reason: `Client answer (${ansNums.join(", ")}) conflicts with previously confirmed "${conf.title}" (${confNums.join(", ")}).`,
        };
      }
    }
  }
  return { contradictory: false, conflictingId: null, conflictingTitle: null, reason: "" };
}

export function evaluateAnswerSufficiency(answer) {
  const text = String(answer ?? "").trim();
  if (text.length < 3) {
    return {
      sufficient: false,
      outcome: "insufficient_evidence",
      recommendedStatus: "unclear",
      reason: "Client answer is too short to verify requirement specifications.",
    };
  }

  if (UNDECIDED_PATTERNS.test(text) && !CONCRETE_EVIDENCE_PATTERNS.test(text)) {
    return {
      sufficient: false,
      outcome: "insufficient_evidence",
      recommendedStatus: "missing",
      reason: "Client indicated this decision is still undecided.",
    };
  }

  const hasConcrete = CONCRETE_EVIDENCE_PATTERNS.test(text) || text.split(/\s+/).length >= 5;
  if (VAGUE_PATTERNS.test(text) && !CONCRETE_EVIDENCE_PATTERNS.test(text)) {
    return {
      sufficient: false,
      outcome: "still_unclear",
      recommendedStatus: "unclear",
      reason: "Client answer remains subjective or lacks a measurable specification/deadline.",
    };
  }

  if (!hasConcrete) {
    return {
      sufficient: false,
      outcome: "insufficient_evidence",
      recommendedStatus: "unclear",
      reason: "Client answer lacks specific measurable details to confirm the requirement.",
    };
  }

  return {
    sufficient: true,
    outcome: "confirmed",
    recommendedStatus: "confirmed",
    reason: "Client provided concrete clarification evidence supporting confirmation.",
  };
}

export function assessClarificationAnswer({
  question,
  answer,
  requirements = [],
  approvedEdgeKeys = [],
}) {
  const cleanAnswer = String(answer ?? "").trim();
  const reqs = Array.isArray(requirements) ? requirements : [];
  const affected = findAffectedRequirementsForQuestion(question, reqs);
  const affectedSet = new Set(affected.map((r) => r.id));
  const evaluation = evaluateAnswerSufficiency(cleanAnswer);

  const reassessments = [];
  const updatedRequirements = reqs.map((req) => {
    if (!affectedSet.has(req.id)) return req;

    const previousStatus = req.status;
    const hasUnresolvedContradiction = Array.isArray(req.contradictsIds) && req.contradictsIds.length > 0;
    const answerContradiction = detectAnswerContradiction(cleanAnswer, req, reqs);

    let nextStatus = evaluation.recommendedStatus;
    let outcome = evaluation.outcome;
    let note = evaluation.reason;

    if (hasUnresolvedContradiction || answerContradiction.contradictory) {
      nextStatus = "needs_review";
      outcome = "contradictory";
      note = answerContradiction.contradictory
        ? answerContradiction.reason
        : "Clarification answer recorded, but an active contradiction requires human review before confirmation.";
    } else if (!evaluation.sufficient && previousStatus === "confirmed") {
      nextStatus = "needs_review";
      outcome = "needs_review";
      note = "Previously confirmed requirement received an insufficient/unclear answer; flagged for human review.";
    }

    const answerQuote = {
      quote: cleanAnswer,
      verified: true,
    };
    const nextEvidence = [...(req.evidence ?? []), answerQuote];
    const nextContradicts = answerContradiction.conflictingId
      ? [...new Set([...(req.contradictsIds ?? []), answerContradiction.conflictingId])]
      : req.contradictsIds;

    reassessments.push({
      requirementId: req.id,
      title: req.title,
      previousStatus,
      newStatus: nextStatus,
      outcome,
      sufficient: evaluation.sufficient && outcome === "confirmed",
      note,
    });

    return {
      ...req,
      status: nextStatus,
      ...(nextContradicts ? { contradictsIds: nextContradicts } : {}),
      detail: outcome === "confirmed" ? `${req.detail} Clarification: ${cleanAnswer}` : req.detail,
      evidence: nextEvidence,
      verification: {
        supported: outcome === "confirmed",
        support_level: outcome === "confirmed" ? "strong" : "partial",
        note,
      },
    };
  });

  // Connect clarification decision with Requirement Impact Intelligence
  const impactReports = [];
  for (const r of reassessments) {
    if (r.previousStatus !== r.newStatus || r.outcome === "contradictory") {
      const prevReq = reqs.find((x) => x.id === r.requirementId);
      const nextReq = updatedRequirements.find((x) => x.id === r.requirementId);
      const impact = analyzeRequirementImpact({
        requirements: updatedRequirements,
        changedId: r.requirementId,
        previousReq: prevReq,
        nextReq,
        approvedEdgeKeys,
      });
      if (impact.hasImpact) impactReports.push(impact);
    }
  }

  const confirmedCount = reassessments.filter((r) => r.newStatus === "confirmed").length;
  const hasContradiction = reassessments.some((r) => r.outcome === "contradictory");
  return {
    affectedIds: [...affectedSet],
    reassessments,
    updatedRequirements,
    impactReports,
    sufficient: evaluation.sufficient && !hasContradiction,
    outcome: hasContradiction ? "contradictory" : evaluation.outcome,
    summary:
      reassessments.length === 0
        ? "No matching requirements were linked to this question."
        : hasContradiction
          ? `Contradictory client answer detected for ${reassessments.length} requirement(s); flagged Needs Review.`
          : confirmedCount > 0
            ? `Confirmed ${confirmedCount} of ${reassessments.length} linked requirement(s) with client answer evidence.`
            : `Recorded client answer (${evaluation.outcome}) for ${reassessments.length} requirement(s); insufficient specificity to confirm.`,
  };
}
