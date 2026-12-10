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

  function addEdge(from, to, basis, reason) {
    if (!nodeSet.has(from) || !nodeSet.has(to) || from === to) {
      invalidEdges.push({
        from,
        to,
        basis,
        reason: from === to ? "Self-dependency is invalid." : "References unknown requirement ID.",
      });
      return;
    }
    const key = `${from}->${to}`;
    if (edgeKeys.has(key)) return;
    const approved = basis === "explicit" || approvedSet.has(key);

    // Prevent cycles on confirmed edges
    if (approved && bfsReachable(confirmedAdj, to).includes(from)) {
      invalidEdges.push({
        from,
        to,
        basis,
        reason: "Creates a dependency cycle.",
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
    addEdge(edge.from, edge.to, edge.basis === "inferred" ? "inferred" : "explicit", edge.reason || "Explicit dependency.");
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

  const cycles = detectCyclesDfs(nodeIds, confirmedAdj);
  const topologicalOrder = topologicalOrderDfs(nodeIds, confirmedAdj);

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
  };
}
