/**
 * Requirement Dependency Graph
 *
 * Models extracted project requirements as a directed graph G = (V, E), distinguishing:
 * 1. Explicit dependencies (`basis: "explicit"`, `approved: true`) backed by requirement text.
 * 2. Inferred dependencies (`basis: "inferred"`, `approved: false` until human-approved).
 * 3. Confirmed blocking relationships (BFS reachability over explicit + approved edges ONLY).
 *
 * Complexities (V = |requirements|, E = |edges|):
 * - Graph construction: O(V^2 * L)
 * - BFS reachability (bfsReachable): O(V + E) time, O(V) space
 * - Cycle detection (detectCyclesDfs): O(V + E) time, O(V) space
 * - Topological sort (topologicalOrderDfs): O(V + E) time, O(V) space
 */

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "must", "need",
  "needs", "have", "will", "should", "before", "after", "about", "what", "when",
  "where", "which", "your", "our", "are", "was", "were", "not", "but", "all",
]);

const DEPENDENCY_CUES = /\b(depends on|requires|after|once|blocked by|prerequisite|based on|using)\b/i;

// High-confidence structural domain rules (labelled `inferred`; require human approval to act as blockers).
const INFERRED_CATEGORY_RULES = [
  ["audience", "content", "Inferred: messaging and copy depend on knowing the target audience."],
  ["audience", "design", "Inferred: visual direction depends on the target audience."],
  ["scope", "budget", "Inferred: project estimate depends on confirmed feature scope."],
  ["scope", "timeline", "Inferred: delivery timeline depends on confirmed feature scope."],
];

function significantTokens(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
}

/**
 * Breadth-First Search from `startId` along directed edges.
 * Time: O(V + E), Space: O(V).
 */
export function bfsReachable(adj, startId) {
  if (!adj.has(startId)) return [];
  const visited = new Set([startId]);
  const queue = [startId];
  const order = [];
  let head = 0;

  while (head < queue.length) {
    const current = queue[head++];
    for (const neighbor of adj.get(current) ?? []) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        order.push(neighbor);
        queue.push(neighbor);
      }
    }
  }
  return order;
}

/**
 * 3-color Depth-First Search cycle detection.
 * Time: O(V + E), Space: O(V).
 */
export function detectCyclesDfs(nodeIds, adj) {
  const color = new Map(nodeIds.map((id) => [id, 0]));
  const stack = [];
  const cycles = [];

  function dfs(u) {
    color.set(u, 1);
    stack.push(u);

    for (const v of adj.get(u) ?? []) {
      const c = color.get(v) ?? 0;
      if (c === 1) {
        const idx = stack.indexOf(v);
        if (idx !== -1) {
          cycles.push([...stack.slice(idx), v]);
        }
      } else if (c === 0) {
        dfs(v);
      }
    }

    stack.pop();
    color.set(u, 2);
  }

  for (const id of nodeIds) {
    if (color.get(id) === 0) dfs(id);
  }
  return cycles;
}

/**
 * Post-order DFS topological sort (returns null if graph has cycles).
 * Time: O(V + E), Space: O(V).
 */
export function topologicalOrderDfs(nodeIds, adj) {
  const color = new Map(nodeIds.map((id) => [id, 0]));
  const postOrder = [];
  let hasCycle = false;

  function dfs(u) {
    if (hasCycle) return;
    color.set(u, 1);
    for (const v of adj.get(u) ?? []) {
      const c = color.get(v) ?? 0;
      if (c === 1) {
        hasCycle = true;
        return;
      }
      if (c === 0) dfs(v);
    }
    color.set(u, 2);
    postOrder.push(u);
  }

  for (const id of nodeIds) {
    if (color.get(id) === 0) dfs(id);
  }

  return hasCycle ? null : postOrder.reverse();
}

/**
 * Builds and analyzes the Requirement Dependency Graph.
 *
 * @param {Array} requirements
 * @param {Array<{from: string, to: string, reason?: string, basis?: string}>} customEdges
 * @param {Array<string>} approvedInferredKeys Edge keys (`from->to`) approved by a human reviewer
 */
export function buildRequirementDependencyGraph(requirements = [], customEdges = [], approvedInferredKeys = []) {
  const nodes = (Array.isArray(requirements) ? requirements : []).map((r) => ({
    id: r.id,
    title: r.title,
    detail: r.detail,
    category: r.category || "scope",
    status: r.status || "unclear",
    unresolved: r.status !== "confirmed",
  }));

  const nodeIds = nodes.map((n) => n.id);
  const nodeSet = new Set(nodeIds);
  const approvedSet = new Set(Array.isArray(approvedInferredKeys) ? approvedInferredKeys : []);

  const allAdj = new Map(nodeIds.map((id) => [id, []]));
  const confirmedAdj = new Map(nodeIds.map((id) => [id, []]));
  const reverseAllAdj = new Map(nodeIds.map((id) => [id, []]));
  const edges = [];
  const invalidEdges = [];
  const edgeKeys = new Set();
  const integrityErrors = [];
  const integrityWarnings = [];
  const seenInvalidKeys = new Set();

  function recordIntegrity(level, entry) {
    const dedupe = `${level}:${entry.code}:${entry.edgeKey ?? entry.nodeId ?? entry.message}`;
    if (seenInvalidKeys.has(dedupe)) return;
    seenInvalidKeys.add(dedupe);
    if (level === "error") integrityErrors.push(entry);
    else integrityWarnings.push(entry);
  }

  function addEdge(from, to, basis, reason, { trackDuplicate = false, rawEdge = null } = {}) {
    if (typeof from !== "string" || typeof to !== "string" || !from.trim() || !to.trim()) {
      const msg = "Dependency edge has invalid or missing source/target identifier metadata.";
      invalidEdges.push({ from, to, basis, reason: msg });
      recordIntegrity("error", { code: "invalid_metadata", edgeKey: `${from}->${to}`, message: msg });
      return;
    }
    if (rawEdge && rawEdge.basis !== undefined && rawEdge.basis !== "explicit" && rawEdge.basis !== "inferred") {
      recordIntegrity("warning", {
        code: "invalid_metadata",
        edgeKey: `${from}->${to}`,
        message: `Unknown dependency basis "${rawEdge.basis}" on ${from}->${to}; treated as explicit.`,
      });
    }
    if (rawEdge && rawEdge.approved === false && basis === "explicit") {
      recordIntegrity("warning", {
        code: "invalid_approval_state",
        edgeKey: `${from}->${to}`,
        message: `Explicit dependency ${from}->${to} cannot be marked unapproved; explicit evidence-backed edges remain confirmed.`,
      });
    }
    if (rawEdge && (!rawEdge.reason || !String(rawEdge.reason).trim())) {
      recordIntegrity("warning", {
        code: "invalid_metadata",
        edgeKey: `${from}->${to}`,
        message: `Dependency ${from}->${to} is missing a human-readable rationale.`,
      });
    }

    if (!nodeSet.has(from) || !nodeSet.has(to) || from === to) {
      const msg = from === to ? "Self-dependency is invalid." : "References unknown requirement ID.";
      invalidEdges.push({ from, to, basis, reason: msg });
      recordIntegrity("error", {
        code: from === to ? "self_loop" : "missing_endpoint",
        edgeKey: `${from}->${to}`,
        message: `${from}->${to}: ${msg}`,
      });
      return;
    }
    const key = `${from}->${to}`;
    if (edgeKeys.has(key)) {
      if (trackDuplicate) {
        recordIntegrity("warning", {
          code: "duplicate_edge",
          edgeKey: key,
          message: `Duplicate dependency ${key} ignored without overwriting the existing relationship.`,
        });
      }
      return;
    }
    const approved = basis === "explicit" || approvedSet.has(key);

    // Prevent cycles on confirmed edges
    if (approved && bfsReachable(confirmedAdj, to).includes(from)) {
      invalidEdges.push({
        from,
        to,
        basis,
        reason: "Creates a dependency cycle.",
      });
      recordIntegrity("error", {
        code: "cycle",
        edgeKey: key,
        message: `Circular dependency detected involving ${key}; excluded from confirmed blockers.`,
      });
      return;
    }

    edgeKeys.add(key);
    allAdj.get(from).push(to);
    reverseAllAdj.get(to).push(from);
    if (approved) {
      confirmedAdj.get(from).push(to);
    }
    edges.push({ key, from, to, basis, approved, reason });
  }

  // 1. Caller-supplied explicit edges (validated)
  for (const edge of customEdges ?? []) {
    addEdge(
      edge?.from,
      edge?.to,
      edge?.basis === "inferred" ? "inferred" : "explicit",
      edge?.reason || "Explicit dependency.",
      { trackDuplicate: true, rawEdge: edge },
    );
  }

  // 2. Evidence-backed explicit dependency extraction from requirement text
  const tokenSets = new Map(nodes.map((n) => [n.id, new Set(significantTokens(n.title))]));
  for (const dependent of nodes) {
    const body = `${dependent.detail ?? ""}`;
    if (!DEPENDENCY_CUES.test(body)) continue;
    const bodyTokens = new Set(significantTokens(body));

    for (const prereq of nodes) {
      if (prereq.id === dependent.id) continue;
      const prereqTokens = tokenSets.get(prereq.id);
      let overlap = 0;
      for (const tok of prereqTokens) {
        if (bodyTokens.has(tok)) overlap += 1;
      }
      if (overlap >= 1 && (prereqTokens.size <= 2 || overlap >= 2)) {
        addEdge(
          prereq.id,
          dependent.id,
          "explicit",
          `Explicitly referenced in "${dependent.title}" detail.`,
        );
      }
    }
  }

  // 3. Clearly labelled inferred domain dependencies (require human approval to act as confirmed blockers)
  for (const [prereqCat, depCat, reason] of INFERRED_CATEGORY_RULES) {
    const prereq = nodes.find((n) => n.category === prereqCat);
    const deps = nodes.filter((n) => n.category === depCat);
    if (!prereq) continue;
    for (const d of deps) {
      if (prereq.id !== d.id) {
        addEdge(prereq.id, d.id, "inferred", reason);
      }
    }
  }

  // 3b. Materialize previously approved / inherited edges whose endpoints exist in the current graph
  const orphanedKeys = [];
  for (const key of approvedSet) {
    const parts = String(key).split("->");
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      orphanedKeys.push(key);
      recordIntegrity("warning", {
        code: "invalid_approval_state",
        edgeKey: String(key),
        message: `Malformed approved edge key "${key}" preserved without activating any relationship.`,
      });
      continue;
    }
    const [from, to] = parts;
    if (!nodeSet.has(from) || !nodeSet.has(to)) {
      orphanedKeys.push(key);
      recordIntegrity("warning", {
        code: "orphaned_approval_key",
        edgeKey: key,
        message: `Orphaned approved edge "${key}" references a missing requirement; preserved but excluded from confirmed blockers.`,
      });
      continue;
    }
    if (from === to) {
      recordIntegrity("error", {
        code: "self_loop",
        edgeKey: key,
        message: `Self-loop approval key "${key}" is invalid.`,
      });
      continue;
    }
    if (edgeKeys.has(key)) continue;
    addEdge(from, to, "inferred", "Approved dependency preserved across versions.");
  }

  const cycles = detectCyclesDfs(nodeIds, confirmedAdj);
  for (const cycle of cycles) {
    recordIntegrity("error", {
      code: "cycle",
      edgeKey: cycle.join("->"),
      message: `Circular dependency cycle detected: ${cycle.join(" → ")}.`,
    });
  }
  const topologicalOrder = topologicalOrderDfs(nodeIds, confirmedAdj);

  const disconnectedIds = [];
  if (nodes.length > 1) {
    for (const n of nodes) {
      const outDeg = (allAdj.get(n.id) ?? []).length;
      const inDeg = (reverseAllAdj.get(n.id) ?? []).length;
      if (outDeg === 0 && inDeg === 0) {
        disconnectedIds.push(n.id);
        recordIntegrity("warning", {
          code: "disconnected_requirement",
          nodeId: n.id,
          message: `Requirement "${n.title}" (${n.id}) has no incoming or outgoing dependencies.`,
        });
      }
    }
  }

  // 4. Confirmed blockers (BFS over explicit + human-approved edges ONLY)
  const blockers = [];
  const inferredBlockers = [];
  const blockedByConfirmedMap = Object.fromEntries(nodeIds.map((id) => [id, []]));

  for (const node of nodes) {
    if (!node.unresolved) continue;
    const confirmedDownstream = bfsReachable(confirmedAdj, node.id);
    if (confirmedDownstream.length > 0) {
      blockers.push({
        id: node.id,
        title: node.title,
        status: node.status,
        category: node.category,
        blocksCount: confirmedDownstream.length,
        blocksIds: confirmedDownstream,
      });
      for (const targetId of confirmedDownstream) {
        blockedByConfirmedMap[targetId].push(node.id);
      }
    }

    const allDownstream = bfsReachable(allAdj, node.id);
    const unapprovedOnly = allDownstream.filter((id) => !confirmedDownstream.includes(id));
    if (unapprovedOnly.length > 0) {
      inferredBlockers.push({
        id: node.id,
        title: node.title,
        status: node.status,
        category: node.category,
        blocksCount: unapprovedOnly.length,
        blocksIds: unapprovedOnly,
      });
    }
  }

  blockers.sort((a, b) => b.blocksCount - a.blocksCount || a.id.localeCompare(b.id));
  inferredBlockers.sort((a, b) => b.blocksCount - a.blocksCount || a.id.localeCompare(b.id));

  return {
    nodes: nodes.map((n) => ({
      ...n,
      upstreamIds: reverseAllAdj.get(n.id) ?? [],
      downstreamIds: bfsReachable(confirmedAdj, n.id),
      inferredDownstreamIds: bfsReachable(allAdj, n.id),
      blockedByUnresolvedIds: blockedByConfirmedMap[n.id] ?? [],
    })),
    edges,
    invalidEdges,
    cycles,
    topologicalOrder,
    blockers,
    inferredBlockers,
    integrity: {
      valid: integrityErrors.length === 0,
      errors: integrityErrors,
      warnings: integrityWarnings,
      disconnectedIds,
      orphanedKeys,
      summary:
        integrityErrors.length > 0
          ? `${integrityErrors.length} graph integrity error${integrityErrors.length === 1 ? "" : "s"} detected.`
          : integrityWarnings.length > 0
            ? `${integrityWarnings.length} graph integrity warning${integrityWarnings.length === 1 ? "" : "s"} (advisory).`
            : "Dependency graph integrity verified.",
    },
  };
}

export function validateDependencyGraph(requirements = [], customEdges = [], approvedInferredKeys = []) {
  return buildRequirementDependencyGraph(requirements, customEdges, approvedInferredKeys).integrity;
}

/**
 * Instrumented BFS traversal returning node/edge counts and duplicate visit count (always 0).
 */
export function measureBfsTraversal(adj, startId) {
  if (!adj.has(startId)) {
    return { visitedOrder: [], nodesProcessed: 0, edgesProcessed: 0, duplicateVisits: 0 };
  }
  const visited = new Set([startId]);
  const queue = [startId];
  const visitedOrder = [];
  let head = 0;
  let nodesProcessed = 0;
  let edgesProcessed = 0;
  let duplicateVisits = 0;

  while (head < queue.length) {
    const current = queue[head++];
    nodesProcessed += 1;
    for (const neighbor of adj.get(current) ?? []) {
      edgesProcessed += 1;
      if (visited.has(neighbor)) {
        duplicateVisits += 0; // Set guard prevents revisiting
        continue;
      }
      visited.add(neighbor);
      visitedOrder.push(neighbor);
      queue.push(neighbor);
    }
  }
  return { visitedOrder, nodesProcessed, edgesProcessed, duplicateVisits };
}
