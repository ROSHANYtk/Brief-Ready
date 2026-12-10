import { matchEvidenceQuotes } from "./evidence.js";

export const REQUIREMENT_STATUSES = ["confirmed", "unclear", "missing", "needs_review"];
export const SUPPORT_LEVELS = ["strong", "partial", "unsupported", "not_applicable"];
export const MAX_CLARIFICATION_QUESTIONS = 3;

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

const SUBJECTIVE_TERMS =
  /\b(modern|premium|professional|user[- ]?friendly|fast|amazing|clean|sleek|intuitive|engaging|stunning|world[- ]?class|best[- ]?in[- ]?class|nice|warm|polished|everything necessary|whatever is needed|all the usual|standard features)\b/i;

const MEASURABLE_CRITERIA =
  /(\b\d+(\.\d+)?\s*(ms|s|sec|seconds|minutes|hours|days|weeks|months|px|%|kb|mb|pages?|screens?|roles?|users?)\b|\bwcag\b|\blighthouse\b|\biso\b|\bsla\b|\bfigma\b|\b\$[\d,]+|\b€[\d,]+|\b£[\d,]+)/i;

const EXPLICIT_UNDECIDED =
  /\b(haven'?t decided|have not decided|not decided|undecided|no budget( yet)?|budget (is )?not set|tbd|to be determined|not sure yet|don'?t know( yet)?|haven'?t figured out)\b/i;

const VAGUE_TEMPORAL =
  /\b(next week|next month|soon|asap|urgently|urgent|right away|immediately|quickly|as soon as possible|tight[- ]?ish)\b/i;

const SPECIFIC_DATE =
  /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?)\b/i;

const UNFINALIZED_INFO =
  /\b(not finalized|isn'?t finalized|aren'?t finalized|not ready( yet)?|no copy( yet)?|still working on (the )?(content|copy|assets)|assets? pending|content pending|copy pending|draft only)\b/i;

const NUMBER_WORDS = new Map([
  ["zero", "0"], ["one", "1"], ["two", "2"], ["three", "3"], ["four", "4"], ["five", "5"],
  ["six", "6"], ["seven", "7"], ["eight", "8"], ["nine", "9"], ["ten", "10"],
]);

const NEGATION_CUES = /\b(no|not|without|skip|exclude|excluded|don'?t|do not|never|remove)\b/i;

const TOPIC_STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "must", "need", "needs",
  "have", "will", "should", "must", "only", "total", "keep", "make", "website", "site",
  "project", "client", "want", "wants", "about", "there", "their", "your", "our",
]);

/**
 * Returns true when a requirement relies on subjective adjectives (e.g. "modern", "premium", "fast")
 * without concrete, measurable acceptance criteria.
 */
export function isSubjectiveWithoutCriteria({ title = "", detail = "", quotes = [] }) {
  const quoteText = (Array.isArray(quotes) ? quotes : []).map((q) => q?.quote ?? q).join(" ");
  const combined = `${title} ${detail} ${quoteText}`;
  if (!SUBJECTIVE_TERMS.test(combined)) return false;
  return !MEASURABLE_CRITERIA.test(combined);
}

/**
 * Returns true when the client explicitly states a detail (such as budget) is undecided.
 */
export function isExplicitlyUndecided({ title = "", detail = "", quotes = [] }) {
  const quoteText = (Array.isArray(quotes) ? quotes : []).map((q) => q?.quote ?? q).join(" ");
  const combined = `${title} ${detail} ${quoteText}`;
  return EXPLICIT_UNDECIDED.test(combined);
}

/**
 * Returns true when temporal phrasing like "next week", "soon", "ASAP", or "urgently"
 * is used without a specific calendar target date.
 */
export function isVagueTemporalDeadline({ title = "", detail = "", quotes = [] }) {
  const quoteText = (Array.isArray(quotes) ? quotes : []).map((q) => q?.quote ?? q).join(" ");
  const combined = `${title} ${detail} ${quoteText}`;
  if (!VAGUE_TEMPORAL.test(combined)) return false;
  return !SPECIFIC_DATE.test(combined);
}

/**
 * Returns true when the client states that content, copy, or assets are not finalized.
 */
export function isUnfinalizedInformation({ title = "", detail = "", quotes = [] }) {
  const quoteText = (Array.isArray(quotes) ? quotes : []).map((q) => q?.quote ?? q).join(" ");
  const combined = `${title} ${detail} ${quoteText}`;
  return UNFINALIZED_INFO.test(combined);
}

function normalizeNumberWords(text) {
  let out = String(text ?? "").toLowerCase();
  for (const [word, digit] of NUMBER_WORDS.entries()) {
    out = out.replace(new RegExp(`\\b${word}\\b`, "g"), digit);
  }
  return out;
}

function extractQuantities(text) {
  const norm = normalizeNumberWords(text);
  const matches = [];
  const re = /\b(\d+(?:\.\d+)?)[\s-]+(pages?|screens?|weeks?|months?|days?|roles?|users?|items?)\b/gi;
  let m;
  while ((m = re.exec(norm)) !== null) {
    matches.push({ value: m[1], unit: m[2].replace(/s$/, "") });
  }
  const currencyRe = /([$€£₹]\s*\d[\d,.]*[km]?)/gi;
  while ((m = currencyRe.exec(norm)) !== null) {
    matches.push({ value: m[1].replace(/\s+/g, ""), unit: "currency" });
  }
  return matches;
}

function topicTokens(text) {
  return normalizeNumberWords(text)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !TOPIC_STOP_WORDS.has(w))
    .map((w) => (w.endsWith("s") && w.length > 4 ? w.slice(0, -1) : w));
}

/**
 * Combines extracted requirement, exact message evidence match, and the separate
 * evidence-support verification result into a final status and verification record.
 */
export function classifyVerifiedRequirement({ message, extracted, verificationResult }) {
  const rawStatus = REQUIREMENT_STATUSES.includes(extracted?.status) ? extracted.status : "unclear";
  const matchedEvidence = matchEvidenceQuotes(message, extracted?.quotes);
  const verifiedQuotes = matchedEvidence.filter((e) => e.verified);

  if (isExplicitlyUndecided({ title: extracted?.title, detail: extracted?.detail, quotes: matchedEvidence })) {
    return {
      status: "missing",
      evidence: rawStatus === "missing" ? [] : matchedEvidence,
      verification: {
        supported: false,
        support_level: "not_applicable",
        note: "Client explicitly stated this is undecided; essential detail is missing.",
      },
    };
  }

  if (rawStatus === "missing") {
    if (verifiedQuotes.length > 0) {
      return {
        status: "needs_review",
        evidence: matchedEvidence,
        verification: {
          supported: false,
          support_level: "partial",
          note: "Marked missing, but matching text was found in the client message. Review before brief generation.",
        },
      };
    }
    return {
      status: "missing",
      evidence: [],
      verification: {
        supported: false,
        support_level: "not_applicable",
        note: "Not mentioned in the client message.",
      },
    };
  }

  if (verifiedQuotes.length === 0) {
    return {
      status: "needs_review",
      evidence: matchedEvidence,
      verification: {
        supported: false,
        support_level: "unsupported",
        note: "No verbatim quote from the original message matched this requirement.",
      },
    };
  }

  const supportLevel = SUPPORT_LEVELS.includes(verificationResult?.support_level)
    ? verificationResult.support_level
    : "partial";
  const supported = Boolean(verificationResult?.supported) && supportLevel !== "unsupported";
  const note =
    String(verificationResult?.note ?? "").trim() ||
    (supported
      ? "Matched quote supports this requirement."
      : "Matched quote does not clearly support this requirement.");

  if (!supported || supportLevel === "unsupported") {
    if (rawStatus === "unclear" && verifiedQuotes.length > 0) {
      return {
        status: "unclear",
        evidence: matchedEvidence,
        verification: {
          supported: true,
          support_level: "partial",
          note: note || "Mentioned in the message, but specifications or details are missing.",
        },
      };
    }
    return {
      status: "needs_review",
      evidence: matchedEvidence,
      verification: { supported: false, support_level: "unsupported", note },
    };
  }

  if (isUnfinalizedInformation({ title: extracted?.title, detail: extracted?.detail, quotes: verifiedQuotes })) {
    return {
      status: "unclear",
      evidence: matchedEvidence,
      verification: {
        supported: true,
        support_level: "partial",
        note: "Client stated content/assets are not finalized; confirm who provides final copy and when.",
      },
    };
  }

  if (isVagueTemporalDeadline({ title: extracted?.title, detail: extracted?.detail, quotes: verifiedQuotes })) {
    return {
      status: "unclear",
      evidence: matchedEvidence,
      verification: {
        supported: true,
        support_level: "partial",
        note: "Temporal phrasing (e.g. 'next week', 'ASAP', 'urgently') is ambiguous without a specific target date.",
      },
    };
  }

  if (isSubjectiveWithoutCriteria({ title: extracted?.title, detail: extracted?.detail, quotes: verifiedQuotes })) {
    return {
      status: "unclear",
      evidence: matchedEvidence,
      verification: {
        supported: true,
        support_level: "partial",
        note: "Subjective quality term without measurable acceptance criteria; clarify what this means before kickoff.",
      },
    };
  }

  if (rawStatus === "needs_review" || verificationResult?.recommended_status === "needs_review") {
    return {
      status: "needs_review",
      evidence: matchedEvidence,
      verification: { supported, support_level: supportLevel, note },
    };
  }

  if (rawStatus === "confirmed" && supportLevel === "strong" && verificationResult?.recommended_status !== "unclear") {
    return {
      status: "confirmed",
      evidence: matchedEvidence,
      verification: { supported: true, support_level: "strong", note },
    };
  }

  if (rawStatus === "confirmed" && supportLevel === "partial") {
    return {
      status: "needs_review",
      evidence: matchedEvidence,
      verification: { supported: true, support_level: "partial", note },
    };
  }

  return {
    status: "unclear",
    evidence: matchedEvidence,
    verification: { supported, support_level: supportLevel, note },
  };
}

/**
 * Cross-requirement contradiction propagation.
 * Detects conflicting quantities (e.g. 5 pages vs 3 pages) or opposing inclusion
 * polarity on the same topic, and marks BOTH sides as `needs_review` with explanation.
 */
export function propagateContradictions(requirements = []) {
  const list = (Array.isArray(requirements) ? requirements : []).map((r) => ({ ...r }));
  const conflictsByIndex = new Map();

  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (a.status === "missing" || b.status === "missing") continue;

      const textA = `${a.title ?? ""} ${a.detail ?? ""} ${(a.evidence ?? []).map((e) => e.quote).join(" ")}`;
      const textB = `${b.title ?? ""} ${b.detail ?? ""} ${(b.evidence ?? []).map((e) => e.quote).join(" ")}`;

      let conflictReason = null;

      // 1. Conflicting quantities for the same unit (e.g., 5 pages vs 3 pages)
      const qA = extractQuantities(textA);
      const qB = extractQuantities(textB);
      for (const itemA of qA) {
        for (const itemB of qB) {
          if (itemA.unit === itemB.unit && itemA.value !== itemB.value) {
            conflictReason = `Conflicting ${itemA.unit} values (${itemA.value} vs ${itemB.value}).`;
            break;
          }
        }
        if (conflictReason) break;
      }

      // 2. Bounded role-count vs. separate role/dashboard request
      if (!conflictReason) {
        const normA = normalizeNumberWords(textA);
        const normB = normalizeNumberWords(textB);
        const boundedRoleRe = /\b(?:only|just|exactly)?\s*(\d+)\s+(?:user\s+)?roles?\b/i;
        const separateRoleRe = /\b(?:separate|additional|extra|another)\s+([a-z]{3,})\s+(?:dashboard|portal|role|access)\b/i;

        const checkRolePair = (boundedText, otherText) => {
          const boundMatch = boundedRoleRe.exec(boundedText);
          const sepMatch = separateRoleRe.exec(otherText);
          if (!boundMatch || !sepMatch) return null;
          const extraRole = sepMatch[1].toLowerCase();
          if (!boundedText.toLowerCase().includes(extraRole)) {
            return `Bounded role limit (${boundMatch[1]} roles) conflicts with separate "${extraRole}" dashboard/role request.`;
          }
          return null;
        };

        conflictReason = checkRolePair(normA, normB) || checkRolePair(normB, normA);
      }

      // 3. Inclusion vs exclusion polarity on overlapping topic tokens
      if (!conflictReason) {
        const tokensA = new Set(topicTokens(textA));
        const tokensB = new Set(topicTokens(textB));
        let overlap = 0;
        for (const t of tokensA) if (tokensB.has(t)) overlap += 1;

        const negA = NEGATION_CUES.test(textA);
        const negB = NEGATION_CUES.test(textB);
        if (overlap >= 1 && negA !== negB && (a.category === b.category || overlap >= 2)) {
          conflictReason = `Conflicting inclusion/exclusion statements on the same topic.`;
        }
      }

      if (conflictReason) {
        if (!conflictsByIndex.has(i)) conflictsByIndex.set(i, []);
        if (!conflictsByIndex.has(j)) conflictsByIndex.set(j, []);
        conflictsByIndex.get(i).push({ otherId: b.id, otherTitle: b.title, reason: conflictReason });
        conflictsByIndex.get(j).push({ otherId: a.id, otherTitle: a.title, reason: conflictReason });
      }
    }
  }

  return list.map((req, idx) => {
    const conflicts = conflictsByIndex.get(idx);
    if (!conflicts?.length) return req;
    const summary = conflicts.map((c) => `Conflicts with "${c.otherTitle}": ${c.reason}`).join(" ");
    return {
      ...req,
      status: "needs_review",
      contradictsIds: conflicts.map((c) => c.otherId),
      verification: {
        supported: false,
        support_level: "unsupported",
        note: summary,
      },
    };
  });
}

/**
 * Prioritizes and caps clarification questions to at most 3 items.
 */
export function selectPriorityQuestions(questions, maxCount = MAX_CLARIFICATION_QUESTIONS) {
  const seen = new Set();
  return (Array.isArray(questions) ? questions : [])
    .filter((q) => {
      const text = String(q?.question ?? "").trim();
      if (!text) return false;
      const key = text.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1))
    .slice(0, maxCount);
}
