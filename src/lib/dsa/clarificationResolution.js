/**
 * Clarification Resolution Intelligence
 *
 * Associates client answers with relevant requirements, preserves the original
 * question and client response, evaluates deterministic evidence sufficiency,
 * and updates requirement classifications ONLY when sufficient evidence exists.
 */

const UNDECIDED_PATTERNS =
  /\b(haven'?t decided|not decided|undecided|not sure|unsure|don'?t know|do not know|tbd|to be decided|no idea|later|still deciding)\b/i;

const VAGUE_PATTERNS =
  /\b(soon|asap|urgently|next week|eventually|flexible|modern|premium|professional|fast|user-friendly|amazing|nice|good|reasonable)\b/i;

const CONCRETE_EVIDENCE_PATTERNS =
  /(\d|[$€£₹]\s*\d|\b\d{4}-\d{2}-\d{2}\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b|\b(weeks?|months?|days?|pages?|roles?|users?|stripe|shopify|razorpay|oauth|sso|postgres|mysql|react|ios|android|figma|csv|pdf)\b)/i;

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

export function evaluateAnswerSufficiency(answer) {
  const text = String(answer ?? "").trim();
  if (text.length < 3) {
    return {
      sufficient: false,
      recommendedStatus: "unclear",
      reason: "Client answer is too short to verify requirement specifications.",
    };
  }

  if (UNDECIDED_PATTERNS.test(text) && !CONCRETE_EVIDENCE_PATTERNS.test(text)) {
    return {
      sufficient: false,
      recommendedStatus: "missing",
      reason: "Client indicated this decision is still undecided.",
    };
  }

  const hasConcrete = CONCRETE_EVIDENCE_PATTERNS.test(text) || text.split(/\s+/).length >= 5;
  if (VAGUE_PATTERNS.test(text) && !CONCRETE_EVIDENCE_PATTERNS.test(text)) {
    return {
      sufficient: false,
      recommendedStatus: "unclear",
      reason: "Client answer remains subjective or lacks a measurable specification/deadline.",
    };
  }

  if (!hasConcrete) {
    return {
      sufficient: false,
      recommendedStatus: "unclear",
      reason: "Client answer lacks specific measurable details to confirm the requirement.",
    };
  }

  return {
    sufficient: true,
    recommendedStatus: "confirmed",
    reason: "Client provided concrete clarification evidence supporting confirmation.",
  };
}

export function assessClarificationAnswer({ question, answer, requirements = [] }) {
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

    let nextStatus = evaluation.recommendedStatus;
    let note = evaluation.reason;

    if (hasUnresolvedContradiction) {
      nextStatus = "needs_review";
      note = "Clarification answer recorded, but an active contradiction requires human review before confirmation.";
    } else if (!evaluation.sufficient && previousStatus === "confirmed") {
      nextStatus = "unclear";
    }

    const answerQuote = {
      quote: cleanAnswer,
      verified: true,
    };
    const nextEvidence = [...(req.evidence ?? []), answerQuote];

    reassessments.push({
      requirementId: req.id,
      title: req.title,
      previousStatus,
      newStatus: nextStatus,
      sufficient: evaluation.sufficient && !hasUnresolvedContradiction,
      note,
    });

    return {
      ...req,
      status: nextStatus,
      detail: evaluation.sufficient ? `${req.detail} Clarification: ${cleanAnswer}` : req.detail,
      evidence: nextEvidence,
      verification: {
        supported: evaluation.sufficient && !hasUnresolvedContradiction,
        support_level: evaluation.sufficient && !hasUnresolvedContradiction ? "strong" : "partial",
        note,
      },
    };
  });

  const confirmedCount = reassessments.filter((r) => r.newStatus === "confirmed").length;
  return {
    affectedIds: [...affectedSet],
    reassessments,
    updatedRequirements,
    sufficient: evaluation.sufficient,
    summary:
      reassessments.length === 0
        ? "No matching requirements were linked to this question."
        : confirmedCount > 0
          ? `Confirmed ${confirmedCount} of ${reassessments.length} linked requirement(s) with client answer evidence.`
          : `Recorded client answer for ${reassessments.length} requirement(s); insufficient specificity to confirm.`,
  };
}
