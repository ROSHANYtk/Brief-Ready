import { buildRequirementDependencyGraph } from "./dependencyGraph.js";

/**
 * Requirement Impact Intelligence
 *
 * Traces direct (depth = 1) and cascading (depth >= 2) downstream impacts
 * when a requirement changes, using BFS over the dependency graph.
 *
 * Confirmed impacts traverse ONLY `explicit` and human-`approved` edges.
 * Unapproved `inferred` edges are surfaced separately as `advisoryImpacts`
 * and never automatically confirm dependencies or force `needs_review`.
 *
 * Complexity: O(V + E) BFS over graph with V requirements and E edges.
 */

function bfsWithDepth(adj, startId) {
  if (!adj.has(startId)) return [];
  const visited = new Set([startId]);
  const queue = [{ id: startId, depth: 0, path: [startId] }];
  const hits = [];
  let head = 0;

  while (head < queue.length) {
    const current = queue[head++];
    for (const neighbor of adj.get(current.id) ?? []) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        const nextNode = {
          id: neighbor,
          depth: current.depth + 1,
          path: [...current.path, neighbor],
        };
        hits.push(nextNode);
        queue.push(nextNode);
      }
    }
  }
  return hits;
}

const HIGH_IMPORTANCE_CATEGORIES = new Set(["scope", "budget", "timeline", "technical"]);

const CATEGORY_TO_BRIEF_SECTIONS = {
  scope: ["overview", "scope_in"],
  budget: ["budget", "assumptions"],
  timeline: ["timeline", "assumptions"],
  audience: ["overview", "goals"],
  technical: ["scope_in", "assumptions"],
  content: ["scope_in", "assumptions"],
  design: ["scope_in"],
  success: ["goals", "success_metrics"],
};

function classifySeverity({ depth, targetStatus, category, advisory }) {
  if (advisory) return "low";
  const highImportance = HIGH_IMPORTANCE_CATEGORIES.has(category);
  if (depth === 1 && (targetStatus === "confirmed" || highImportance)) return "high";
  if (depth === 1 || targetStatus === "confirmed" || highImportance) return "medium";
  return "low";
}

function significantWords(text) {
  return new Set(
    String(text ?? "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4),
  );
}

function identifyBriefAndDeliverableImpacts({ changed, allConfirmedImpacts, deliverables = [], briefDoc = null }) {
  const touched = [changed, ...allConfirmedImpacts].filter(Boolean);
  const sectionReasons = new Map();

  for (const item of touched) {
    const sections = CATEGORY_TO_BRIEF_SECTIONS[item.category] ?? ["scope_in"];
    for (const sec of sections) {
      if (briefDoc && briefDoc[sec] === undefined) continue;
      if (!sectionReasons.has(sec)) {
        sectionReasons.set(sec, `Affected by ${item.title} (${item.category})`);
      }
    }
  }

  const affectedBriefSections = [...sectionReasons.entries()].map(([section, reason]) => ({
    section,
    reason,
  }));

  const affectedDeliverables = [];
  if (Array.isArray(deliverables) && deliverables.length > 0) {
    const touchedTokens = new Set();
    for (const item of touched) {
      for (const tok of significantWords(`${item.title ?? ""} ${item.detail ?? ""}`)) {
        touchedTokens.add(tok);
      }
    }
    for (const del of deliverables) {
      const delTokens = significantWords(`${del?.title ?? ""} ${del?.note ?? ""}`);
      const overlap = [...delTokens].filter((t) => touchedTokens.has(t));
      if (overlap.length > 0) {
        affectedDeliverables.push({
          id: del.id,
          title: del.title,
          done: Boolean(del.done),
          matchedTerms: overlap.slice(0, 3),
        });
      }
    }
  }

  return { affectedBriefSections, affectedDeliverables };
}

function isMaterialChange(previousReq, nextReq) {
  if (!previousReq || !nextReq) return true;
  if (previousReq.status !== nextReq.status) return true;
  if (String(previousReq.title ?? "").trim() !== String(nextReq.title ?? "").trim()) return true;
  if (String(previousReq.detail ?? "").trim() !== String(nextReq.detail ?? "").trim()) return true;
  return false;
}

export function analyzeRequirementImpact({
  requirements = [],
  changedId,
  previousReq = null,
  nextReq = null,
  approvedEdgeKeys = [],
  explicitEdges = [],
  deliverables = [],
  briefDoc = null,
}) {
  const reqs = Array.isArray(requirements) ? requirements : [];
  const reqMap = new Map(reqs.map((r) => [r.id, r]));
  const changed = nextReq ?? reqMap.get(changedId) ?? previousReq;

  if (!changedId || !changed || !isMaterialChange(previousReq, nextReq)) {
    return {
      hasImpact: false,
      changedId: changedId ?? null,
      changedTitle: changed?.title ?? "",
      directImpacts: [],
      cascadingImpacts: [],
      advisoryImpacts: [],
      allConfirmedImpacts: [],
      affectedBriefSections: [],
      affectedDeliverables: [],
      requiresHumanReviewCount: 0,
      summary: "No material requirement change detected.",
    };
  }

  const graph = buildRequirementDependencyGraph(reqs, explicitEdges, approvedEdgeKeys);

  // Confirmed adjacency: explicit + human-approved edges only
  const confirmedAdj = new Map(reqs.map((r) => [r.id, []]));
  // Full adjacency (explicit + approved + unapproved inferred) to surface cascading advisory paths
  const fullAdj = new Map(reqs.map((r) => [r.id, []]));

  const edgeByPair = new Map();
  for (const edge of graph.edges) {
    edgeByPair.set(`${edge.from}->${edge.to}`, edge);
    fullAdj.get(edge.from)?.push(edge.to);
    if (edge.basis === "explicit" || edge.approved) {
      confirmedAdj.get(edge.from)?.push(edge.to);
    }
  }

  const confirmedHits = bfsWithDepth(confirmedAdj, changedId);
  const confirmedIdSet = new Set(confirmedHits.map((h) => h.id));

  const formatHit = (hit, advisory = false) => {
    const target = reqMap.get(hit.id);
    const parentId = hit.path[hit.path.length - 2];
    const edge = edgeByPair.get(`${parentId}->${hit.id}`);
    const impactKind = hit.depth === 1 ? "direct" : "cascading";
    const severity = classifySeverity({
      depth: hit.depth,
      targetStatus: target?.status ?? "unclear",
      category: target?.category ?? "scope",
      advisory,
    });
    const requiresHumanReview = !advisory && (target?.status === "confirmed" || severity === "high");
    const pathTitles = hit.path.map((id) => reqMap.get(id)?.title ?? id);
    const pathEdges = [];
    for (let i = 0; i < hit.path.length - 1; i++) {
      const fromId = hit.path[i];
      const toId = hit.path[i + 1];
      const hopEdge = edgeByPair.get(`${fromId}->${toId}`);
      pathEdges.push({
        key: `${fromId}->${toId}`,
        from: fromId,
        to: toId,
        fromTitle: reqMap.get(fromId)?.title ?? fromId,
        toTitle: reqMap.get(toId)?.title ?? toId,
        basis: hopEdge?.basis ?? "inferred",
        approved: Boolean(hopEdge?.approved),
        reason: hopEdge?.reason ?? "",
      });
    }

    return {
      id: hit.id,
      originId: changedId,
      originTitle: changed.title,
      title: target?.title ?? hit.id,
      status: target?.status ?? "unclear",
      category: target?.category ?? "scope",
      depth: hit.depth,
      impactKind,
      advisory,
      severity,
      requiresHumanReview,
      path: hit.path,
      pathTitles,
      pathEdges,
      reason: edge?.reason || `${impactKind === "direct" ? "Direct" : "Cascading"} dependency on "${changed.title}".`,
    };
  };

  const allConfirmedImpacts = confirmedHits.map((h) => formatHit(h, false));
  const directImpacts = allConfirmedImpacts.filter((i) => i.depth === 1);
  const cascadingImpacts = allConfirmedImpacts.filter((i) => i.depth >= 2);

  // Advisory hits only from paths involving unapproved inferred edges not already reachable via confirmed edges
  const advisoryHits = bfsWithDepth(fullAdj, changedId).filter((h) => !confirmedIdSet.has(h.id));
  const advisoryImpacts = advisoryHits.map((h) => formatHit(h, true));

  const requiresHumanReviewCount = allConfirmedImpacts.filter((i) => i.requiresHumanReview).length;
  const hasImpact = allConfirmedImpacts.length > 0 || advisoryImpacts.length > 0;

  let summary = "No downstream requirements affected.";
  if (allConfirmedImpacts.length > 0) {
    summary = `${directImpacts.length} direct and ${cascadingImpacts.length} cascading confirmed downstream impact${
      allConfirmedImpacts.length === 1 ? "" : "s"
    } detected (${requiresHumanReviewCount} requiring human review).`;
  } else if (advisoryImpacts.length > 0) {
    summary = `${advisoryImpacts.length} advisory impact${advisoryImpacts.length === 1 ? "" : "s"} via unapproved inferred dependencies.`;
  }

  const { affectedBriefSections, affectedDeliverables } = identifyBriefAndDeliverableImpacts({
    changed,
    allConfirmedImpacts,
    deliverables,
    briefDoc,
  });

  return {
    hasImpact,
    changedId,
    changedTitle: changed.title,
    directImpacts,
    cascadingImpacts,
    advisoryImpacts,
    allConfirmedImpacts,
    affectedBriefSections,
    affectedDeliverables,
    requiresHumanReviewCount,
    summary,
  };
}

/**
 * Flags confirmed downstream requirements impacted by an upstream change as `needs_review`.
 * Advisory (unapproved inferred) impacts are never auto-flagged.
 */
export function applyImpactReviewFlags(requirements = [], impactReport) {
  if (!impactReport?.allConfirmedImpacts?.length) return requirements;
  const impactedById = new Map(impactReport.allConfirmedImpacts.map((i) => [i.id, i]));

  return requirements.map((req) => {
    const impact = impactedById.get(req.id);
    if (!impact) return req;
    const note = `Upstream requirement "${impactReport.changedTitle}" changed (${impact.impactKind} impact): ${impact.reason}`;
    return {
      ...req,
      status: "needs_review",
      verification: {
        ...(req.verification ?? { supported: false, support_level: "partial" }),
        supported: false,
        note,
      },
    };
  });
}
