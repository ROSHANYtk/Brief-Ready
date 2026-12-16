/* global console */
import process from "node:process";
import { performance } from "node:perf_hooks";
import { buildRequirementDependencyGraph, measureBfsTraversal } from "../src/lib/dsa/dependencyGraph.js";

function generateDagDataset(nodeCount, branchingFactor = 2) {
  const requirements = [];
  const customEdges = [];
  const categories = ["scope", "technical", "design", "content", "budget", "timeline"];

  for (let i = 0; i < nodeCount; i++) {
    requirements.push({
      id: `r${i}`,
      title: `Requirement ${i}`,
      detail: `Generated node ${i}`,
      category: categories[i % categories.length],
      status: i === 0 ? "needs_review" : "confirmed",
    });
  }

  for (let i = 0; i < nodeCount; i++) {
    for (let k = 1; k <= branchingFactor; k++) {
      const target = i + k;
      if (target < nodeCount) {
        customEdges.push({
          from: `r${i}`,
          to: `r${target}`,
          basis: "explicit",
          reason: `DAG edge r${i}->r${target}`,
        });
      }
    }
  }

  return { requirements, customEdges };
}

console.log("=== BriefReady Local Traversal Benchmark ===");
console.log(`Node ${process.version} | Platform: ${process.platform} ${process.arch}`);
console.log("Expected BFS complexity: O(V + E) time, O(V) space, 0 duplicate visits");
console.log("");

for (const n of [50, 200, 500, 1000]) {
  const { requirements, customEdges } = generateDagDataset(n, 2);
  const memBefore = process.memoryUsage().heapUsed;
  const tBuildStart = performance.now();
  const graph = buildRequirementDependencyGraph(requirements, customEdges, []);
  const buildMs = performance.now() - tBuildStart;

  const adj = new Map(requirements.map((r) => [r.id, []]));
  for (const e of graph.edges) {
    if (e.approved) adj.get(e.from).push(e.to);
  }

  const tBfsStart = performance.now();
  const stats = measureBfsTraversal(adj, "r0");
  const bfsMs = performance.now() - tBfsStart;
  const memAfter = process.memoryUsage().heapUsed;
  const heapDeltaKB = Math.round((memAfter - memBefore) / 1024);

  console.log(
    JSON.stringify({
      V: n,
      E: graph.edges.length,
      nodesProcessed: stats.nodesProcessed,
      edgesProcessed: stats.edgesProcessed,
      duplicateVisits: stats.duplicateVisits,
      bfsTimeMs: Number(bfsMs.toFixed(3)),
      graphBuildMs: Number(buildMs.toFixed(3)),
      heapDeltaKB,
    }),
  );
}
