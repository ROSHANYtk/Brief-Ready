/**
 * Scope Drift Detection
 *
 * Compares baseline (approved) requirements against updated requirements or
 * deterministically extracted clauses from a follow-up client message.
 *
 * Never treats similar wording as proof that two requirements are identical:
 * matched pairs are checked for exact normalized content, numeric/constraint
 * changes, and status/category changes before being marked unchanged.
 *
 * Complexities (N = |baseline|, M = |updated|, L = average tokens per requirement):
 * - Pairwise similarity matrix: O(N * M * L) time, O(N * M) space
 * - Greedy bipartite matching: O(N * M * log(N * M)) time
 */

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "must", "need",
  "needs", "have", "will", "should", "can", "could", "would", "also", "want",
  "our", "your", "are", "was", "were", "not", "but", "all", "its", "just",
]);

function normalizeText(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(value) {
  return normalizeText(value)
    .replace(/[^a-z0-9$€£₹.%-\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function toBigrams(tokens) {
  const out = new Set();
  for (let i = 0; i < tokens.length - 1; i++) {
    out.add(`${tokens[i]}_${tokens[i + 1]}`);
  }
  return out;
}

function jaccardSet(setA, setB) {
  if (setA.size === 0 && setB.size === 0) return 1;
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function diceSet(setA, setB) {
  if (setA.size === 0 && setB.size === 0) return 0;
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  return (2 * intersection) / (setA.size + setB.size);
}

/**
 * Deterministic hybrid similarity in [0, 1] combining token Jaccard and bigram Dice.
 */
export function computeRequirementSimilarity(reqA, reqB) {
  const textA = `${reqA?.title ?? ""} ${reqA?.detail ?? ""}`;
  const textB = `${reqB?.title ?? ""} ${reqB?.detail ?? ""}`;
  const tokensA = tokenize(textA);
  const tokensB = tokenize(textB);
  const tokenJaccard = jaccardSet(new Set(tokensA), new Set(tokensB));
  const bigramDice = diceSet(toBigrams(tokensA), toBigrams(tokensB));
  const baseScore = bigramDice > 0 ? 0.55 * tokenJaccard + 0.45 * bigramDice : tokenJaccard;
  const sameCategoryBonus = reqA?.category && reqB?.category && reqA.category === reqB.category ? 0.08 : 0;
  return Math.min(1, Number((baseScore + sameCategoryBonus).toFixed(4)));
}

function extractNumbersAndUnits(text) {
  return (String(text ?? "").match(/[$€£₹]?\d[\d,.]*[kKmM]?%?/g) ?? []).map((x) => x.toLowerCase());
}

function inferCategory(clause) {
  const s = clause.toLowerCase();
  if (/(budget|cost|price|\$|€|£|₹|usd|eur|inr|fee|retainer)/.test(s)) return "budget";
  if (/(week|month|day|deadline|timeline|launch|date|q[1-4]|asap)/.test(s)) return "timeline";
  if (/(user|customer|audience|b2b|b2c|team|founder|enterprise|admin|role)/.test(s)) return "audience";
  if (/\b(\d+-page|pages?|homepage|catalog|website)\b/.test(s) && !/\b(api|database|postgres|mysql|oauth|sso)\b/.test(s)) {
    return "scope";
  }
  if (/(api|postgres|database|auth|login|stripe|export|csv|sso|integration|mobile|ios|android)/.test(s)) return "technical";
  if (/(design|ui|ux|brand|logo|theme|dark|layout|mobile-friendly)/.test(s)) return "design";
  if (/(copy|content|blog|text|images|video)/.test(s)) return "content";
  if (/(metric|conversion|kpi|signup|retention)/.test(s)) return "success";
  return "scope";
}

/**
 * Deterministically splits a follow-up client message into requirement-like clauses
 * without making an AI API call.
 */
export function extractDeterministicClauses(message) {
  const sentences = String(message ?? "")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length >= 12);

  return sentences.map((sentence, index) => ({
    id: `new_${index + 1}`,
    title: sentence.split(/\s+/).slice(0, 8).join(" ").replace(/[.,;!?]+$/, ""),
    detail: sentence,
    category: inferCategory(sentence),
    status: "needs_review",
  }));
}

/**
 * Compares baseline requirements against updated requirements (or a new client message).
 * Preserves original (`before`) and updated (`after`) versions for every modified item.
 */
export function detectScopeDrift(baselineRequirements = [], updatedInput = [], options = {}) {
  const threshold = options.similarityThreshold ?? 0.34;
  const baseline = Array.isArray(baselineRequirements) ? baselineRequirements : [];
  const updated =
    typeof updatedInput === "string"
      ? extractDeterministicClauses(updatedInput)
      : Array.isArray(updatedInput)
        ? updatedInput
        : [];

  const candidates = [];
  for (let i = 0; i < baseline.length; i++) {
    for (let j = 0; j < updated.length; j++) {
      const similarity = computeRequirementSimilarity(baseline[i], updated[j]);
      if (similarity >= threshold) {
        candidates.push({ i, j, similarity });
      }
    }
  }

  candidates.sort((a, b) => b.similarity - a.similarity || a.i - b.i || a.j - b.j);

  const matchedBaseline = new Set();
  const matchedUpdated = new Set();
  const modified = [];
  const unchanged = [];

  for (const { i, j, similarity } of candidates) {
    if (matchedBaseline.has(i) || matchedUpdated.has(j)) continue;
    matchedBaseline.add(i);
    matchedUpdated.add(j);

    const before = baseline[i];
    const after = updated[j];

    const changedFields = [];
    if (normalizeText(before.title) !== normalizeText(after.title)) changedFields.push("title");
    if (normalizeText(before.detail) !== normalizeText(after.detail)) changedFields.push("detail");
    if (before.status && after.status && before.status !== after.status) changedFields.push("status");
    if (before.category && after.category && before.category !== after.category) changedFields.push("category");

    const beforeNums = extractNumbersAndUnits(`${before.title} ${before.detail}`);
    const afterNums = extractNumbersAndUnits(`${after.title} ${after.detail}`);
    if (beforeNums.join("|") !== afterNums.join("|")) {
      changedFields.push("constraints_or_numbers");
    }

    if (changedFields.length === 0) {
      unchanged.push({ before, after, similarity });
    } else {
      modified.push({
        before,
        after,
        similarity,
        changedFields: [...new Set(changedFields)],
      });
    }
  }

  const removed = baseline.filter((_, idx) => !matchedBaseline.has(idx));
  const added = updated.filter((_, idx) => !matchedUpdated.has(idx));

  return {
    summary: {
      baselineCount: baseline.length,
      updatedCount: updated.length,
      addedCount: added.length,
      removedCount: removed.length,
      modifiedCount: modified.length,
      unchangedCount: unchanged.length,
      hasDrift: added.length > 0 || removed.length > 0 || modified.length > 0,
    },
    added,
    removed,
    modified,
    unchanged,
  };
}
