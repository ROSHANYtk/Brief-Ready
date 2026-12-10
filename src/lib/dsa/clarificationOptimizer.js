import { buildRequirementDependencyGraph } from "./dependencyGraph.js";
import { QUESTION_LIBRARY } from "../questionLibrary.js";

/**
 * Smart Clarification Optimizer (Greedy Weighted Maximum Coverage)
 *
 * Selects at most `maxQuestions` (default 3) non-redundant clarification questions
 * that maximize the total impact weight of unresolved requirement gaps covered.
 *
 * Complexities (Q = |candidates|, R = |unresolved requirements|, L = avg tokens):
 * - Gap weighting via dependency graph BFS: O(V * (V + E))
 * - Question deduplication: O(Q^2 * L)
 * - Greedy selection (k <= 3 iterations): O(k * Q * R) = O(Q * R) time, O(Q * R) space
 */

const STATUS_WEIGHT = {
  needs_review: 4,
  missing: 3,
  unclear: 2,
  confirmed: 0,
};

const PRIORITY_BONUS = {
  high: 0.3,
  medium: 0.2,
  low: 0.1,
};

const STOP_WORDS = new Set([
  "what", "which", "where", "when", "does", "have", "need", "needs", "will",
  "this", "that", "with", "from", "your", "there", "before", "after", "about",
]);

function tokenize(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function jaccardSimilarity(tokensA, tokensB) {
  const a = new Set(tokensA);
  const b = new Set(tokensB);
  if (a.size === 0 && b.size === 0) return 1;
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter += 1;
  return inter / (a.size + b.size - inter);
}

/**
 * Deduplicates redundant candidate questions using token Jaccard similarity.
 * Keeps the higher-priority candidate when two questions are near-duplicates.
 */
export function deduplicateQuestions(candidates, similarityThreshold = 0.58) {
  const rank = { high: 0, medium: 1, low: 2 };
  const sorted = [...(Array.isArray(candidates) ? candidates : [])].sort(
    (a, b) => (rank[a.priority] ?? 1) - (rank[b.priority] ?? 1),
  );

  const kept = [];
  const keptTokens = [];

  for (const q of sorted) {
    const text = String(q?.question ?? q?.text ?? "").trim();
    if (!text) continue;
    const tokens = tokenize(text);
    const isDuplicate = keptTokens.some((prev) => jaccardSimilarity(prev, tokens) >= similarityThreshold);
    if (!isDuplicate) {
      kept.push({
        question: text,
        why: String(q?.why ?? "").trim(),
        category: q?.category || null,
        priority: ["high", "medium", "low"].includes(q?.priority) ? q.priority : "medium",
        targetIds: Array.isArray(q?.targetIds) ? q.targetIds : [],
      });
      keptTokens.push(tokens);
    }
  }
  return kept;
}

/**
 * Runs Greedy Weighted Maximum Coverage to pick at most `maxQuestions` (<= 3)
 * questions maximizing unresolved requirement gap coverage.
 */
export function optimizeClarificationQuestions({
  requirements = [],
  candidateQuestions = [],
  projectType = "website",
  maxQuestions = 3,
  dependencyGraph = null,
}) {
  const cap = Math.max(1, Math.min(3, maxQuestions));
  const reqs = Array.isArray(requirements) ? requirements : [];
  const graph = dependencyGraph ?? buildRequirementDependencyGraph(reqs);

  const blockerCountById = new Map(graph.blockers.map((b) => [b.id, b.blocksCount]));

  // 1. Identify unresolved gaps and compute deterministic impact weights
  const unresolvedGaps = reqs
    .filter((r) => r.status !== "confirmed")
    .map((r) => {
      const base = STATUS_WEIGHT[r.status] ?? 2;
      const blocked = blockerCountById.get(r.id) ?? 0;
      const weight = Number((base + blocked * 1.5).toFixed(2));
      return {
        id: r.id,
        title: r.title,
        detail: r.detail,
        category: r.category || "scope",
        status: r.status,
        blockedCount: blocked,
        weight,
        tokens: new Set(tokenize(`${r.title} ${r.detail}`)),
      };
    });

  // 2. Build candidate pool (provided candidates + library fallback if pool is small)
  const libraryCandidates = (QUESTION_LIBRARY[projectType] ?? []).map((item) => ({
    question: item.text,
    why: item.why,
    category: item.category,
    priority: "medium",
  }));

  const pool = deduplicateQuestions([...candidateQuestions, ...libraryCandidates]);

  // 3. Map each candidate question to the unresolved gaps it addresses
  const mappedCandidates = pool.map((q) => {
    const qTokens = new Set(tokenize(`${q.question} ${q.why}`));
    const covers = [];

    for (const gap of unresolvedGaps) {
      if (q.targetIds.includes(gap.id)) {
        covers.push(gap);
        continue;
      }
      let overlap = 0;
      for (const tok of qTokens) {
        if (gap.tokens.has(tok)) overlap += 1;
      }
      const categoryMatch = q.category && q.category === gap.category;
      if (overlap >= 2 || (categoryMatch && overlap >= 1) || (categoryMatch && !q.targetIds.length)) {
        covers.push(gap);
      }
    }

    return { ...q, covers };
  });

  // 4. Greedy Set-Cover selection (at most `cap` iterations)
  const coveredGapIds = new Set();
  const selected = [];
  const usedIndices = new Set();

  for (let step = 0; step < cap; step++) {
    let bestIdx = -1;
    let bestGain = -1;
    let bestNewlyCovered = [];

    for (let i = 0; i < mappedCandidates.length; i++) {
      if (usedIndices.has(i)) continue;
      const cand = mappedCandidates[i];
      const newlyCovered = cand.covers.filter((g) => !coveredGapIds.has(g.id));
      // Do not ask questions whose answers are already explicitly confirmed (0 unresolved gaps covered)
      if (newlyCovered.length === 0) continue;
      const gapGain = newlyCovered.reduce((sum, g) => sum + g.weight, 0);
      const score = gapGain + (PRIORITY_BONUS[cand.priority] ?? 0.2);

      if (score > bestGain) {
        bestGain = score;
        bestIdx = i;
        bestNewlyCovered = newlyCovered;
      }
    }

    if (bestIdx === -1) break;
    const chosen = mappedCandidates[bestIdx];
    usedIndices.add(bestIdx);
    for (const g of bestNewlyCovered) {
      coveredGapIds.add(g.id);
    }

    const totalWeight = bestNewlyCovered.reduce((sum, g) => sum + g.weight, 0);
    const derivedPriority =
      totalWeight >= 5 || bestNewlyCovered.some((g) => g.blockedCount > 0 || g.status === "needs_review")
        ? "high"
        : totalWeight >= 2.5
          ? "medium"
          : chosen.priority;

    const gapNames = bestNewlyCovered.map((g) => g.title).slice(0, 3);
    const blockedTotal = bestNewlyCovered.reduce((sum, g) => sum + g.blockedCount, 0);
    const explanation =
      gapNames.length > 0
        ? `Addresses ${gapNames.join(", ")}${blockedTotal > 0 ? ` (unblocks ${blockedTotal} dependent item${blockedTotal === 1 ? "" : "s"})` : ""}.`
        : chosen.why || "Clarifies open scope details before kickoff.";

    selected.push({
      id: `q${selected.length + 1}`,
      question: chosen.question,
      why: chosen.why ? `${chosen.why} ${gapNames.length ? `(${explanation})` : ""}`.trim() : explanation,
      priority: derivedPriority,
      asked: false,
      coversGapIds: bestNewlyCovered.map((g) => g.id),
      coversGapTitles: gapNames,
      impactScore: Number(totalWeight.toFixed(2)),
    });
  }

  return {
    questions: selected,
    stats: {
      totalUnresolvedGaps: unresolvedGaps.length,
      coveredGapsCount: coveredGapIds.size,
      coveragePercent: unresolvedGaps.length ? Math.round((coveredGapIds.size / unresolvedGaps.length) * 100) : 100,
      candidatesEvaluated: mappedCandidates.length,
    },
  };
}
