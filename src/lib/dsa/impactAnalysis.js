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

function classifySeverity({ depth, targetStatus, advisory }) {
  if (advisory) return "low";
  if (depth === 1 && targetStatus === "confirmed") return "high";
  if (depth === 1 || targetStatus === "confirmed") return "medium";
  return "low";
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
      requiresHumanReviewCount: 0,
      summary: "No material requirement change detected.",
    };
  }

  const graph = buildRequirementDependencyGraph(reqs, explicitEdges, approvedEdgeKeys);

  // Confirmed adjacency: explicit + human-approved edges only
  const confirmedAdj = new Map(reqs.map((r) => [r.id, []]));
  // Full adjacency (includes unapproved inferred edges) to surface advisory impacts
  const advisoryAdj = new Map(reqs.map((r) => [r.id, []]));

  const edgeByPair = new Map();
  for (const edge of graph.edges) {
    edgeByPair.set(`${edge.from}->${edge.to}`, edge);
    if (edge.basis === "explicit" || edge.approved) {
      confirmedAdj.get(edge.from)?.push(edge.to);
    } else {
      advisoryAdj.get(edge.from)?.push(edge.to);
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
      advisory,
    });
    const requiresHumanReview = !advisory && (target?.status === "confirmed" || severity === "high");
    const pathTitles = hit.path.map((id) => reqMap.get(id)?.title ?? id);

    return {
      id: hit.id,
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
      reason: edge?.reason || `${impactKind === "direct" ? "Direct" : "Cascading"} dependency on "${changed.title}".`,
    };
  };

  const allConfirmedImpacts = confirmedHits.map((h) => formatHit(h, false));
  const directImpacts = allConfirmedImpacts.filter((i) => i.depth === 1);
  const cascadingImpacts = allConfirmedImpacts.filter((i) => i.depth >= 2);

  // Advisory hits only from unapproved inferred edges not already reachable via confirmed edges
  const advisoryHits = bfsWithDepth(advisoryAdj, changedId).filter((h) => !confirmedIdSet.has(h.id));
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

  return {
    hasImpact,
    changedId,
    changedTitle: changed.title,
    directImpacts,
    cascadingImpacts,
    advisoryImpacts,
    allConfirmedImpacts,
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
