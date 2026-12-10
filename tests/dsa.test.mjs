/* global console */
import test from "node:test";
import assert from "node:assert/strict";
import {
  bfsReachable,
  buildRequirementDependencyGraph,
  detectCyclesDfs,
  topologicalOrderDfs,
} from "../src/lib/dsa/dependencyGraph.js";
import { detectScopeDrift } from "../src/lib/dsa/scopeDrift.js";
import { deduplicateQuestions, optimizeClarificationQuestions } from "../src/lib/dsa/clarificationOptimizer.js";

test("Dependency Graph: BFS reachability, DFS cycle detection, topological sort, invalid edges, and blockers", () => {
  const reqs = [
    { id: "r1", title: "Target audience definition", detail: "Who uses the portal.", category: "audience", status: "missing" },
    { id: "r2", title: "Role-based access control", detail: "Founder and investor roles.", category: "scope", status: "confirmed" },
    { id: "r3", title: "Onboarding copy", detail: "Depends on Target audience definition.", category: "content", status: "unclear" },
    { id: "r4", title: "UI design system", detail: "Clean dashboard UI.", category: "design", status: "unclear" },
    { id: "r5", title: "Delivery timeline", detail: "5 week deadline.", category: "timeline", status: "needs_review" },
  ];

  const graph = buildRequirementDependencyGraph(reqs, [
    { from: "r1", to: "r1", reason: "Self loop" },
    { from: "r1", to: "r999", reason: "Missing target" },
  ]);

  // Invalid edges rejected
  assert.equal(graph.invalidEdges.length, 2);
  // Explicit edge extracted from r3 detail referencing r1
  assert.ok(graph.edges.some((e) => e.from === "r1" && e.to === "r3" && e.basis === "explicit" && e.approved === true));
  // Inferred edge from r1 (audience) -> r4 (design) requires approval before becoming a confirmed blocker
  assert.ok(graph.edges.some((e) => e.from === "r1" && e.to === "r4" && e.basis === "inferred" && e.approved === false));
  // No cycles, valid topological order
  assert.equal(graph.cycles.length, 0);
  assert.ok(Array.isArray(graph.topologicalOrder));
  assert.equal(graph.topologicalOrder.length, 5);
  assert.ok(graph.topologicalOrder.indexOf("r1") < graph.topologicalOrder.indexOf("r3"));

  // BFS blocker analysis: r1 (missing) blocks r3 via explicit edge
  const r1Blocker = graph.blockers.find((b) => b.id === "r1");
  assert.ok(r1Blocker);
  assert.ok(r1Blocker.blocksIds.includes("r3"));

  // When human approves inferred edge r1->r4, r4 is also included in confirmed blockers
  const approvedGraph = buildRequirementDependencyGraph(reqs, [], ["r1->r4"]);
  const r1ApprovedBlocker = approvedGraph.blockers.find((b) => b.id === "r1");
  assert.ok(r1ApprovedBlocker.blocksIds.includes("r4"));

  // Cycle detection via 3-color DFS
  const cyclicAdj = new Map([
    ["a", ["b"]],
    ["b", ["c"]],
    ["c", ["a"]],
  ]);
  const cycles = detectCyclesDfs(["a", "b", "c"], cyclicAdj);
  assert.equal(cycles.length, 1);
  assert.equal(topologicalOrderDfs(["a", "b", "c"], cyclicAdj), null);
  assert.deepEqual(bfsReachable(cyclicAdj, "a"), ["b", "c"]);
});

test("Scope Drift Detection: identifies added, removed, modified (never confuses similar wording with identical), and unchanged", () => {
  const baseline = [
    { id: "r1", title: "Email authentication", detail: "Users log in with email and password.", category: "technical", status: "confirmed" },
    { id: "r2", title: "Project budget", detail: "Fixed budget of $18k for MVP.", category: "budget", status: "confirmed" },
    { id: "r3", title: "CSV report export", detail: "Export monthly burn charts to CSV.", category: "technical", status: "confirmed" },
    { id: "r4", title: "Blog section", detail: "Marketing blog with CMS.", category: "scope", status: "confirmed" },
  ];

  const updated = [
    { id: "u1", title: "Email authentication", detail: "Users log in with email and password.", category: "technical", status: "confirmed" },
    { id: "u2", title: "Project budget", detail: "Fixed budget of $12k for MVP.", category: "budget", status: "needs_review" },
    { id: "u3", title: "SSO authentication", detail: "Add SAML SSO for enterprise teams.", category: "technical", status: "needs_review" },
  ];

  const drift = detectScopeDrift(baseline, updated);
  assert.equal(drift.summary.unchangedCount, 1);
  assert.equal(drift.summary.modifiedCount, 1);
  assert.equal(drift.summary.addedCount, 1);
  assert.equal(drift.summary.removedCount, 2);
  assert.equal(drift.modified[0].before.id, "r2");
  assert.equal(drift.modified[0].after.id, "u2");
  assert.ok(drift.modified[0].changedFields.includes("constraints_or_numbers"));
  assert.equal(drift.added[0].title, "SSO authentication");
});

test("Smart Clarification Optimizer: deduplicates redundant questions and greedily selects <= 3 maximizing gap coverage", () => {
  const reqs = [
    { id: "r1", title: "Target audience definition", detail: "Who logs in.", category: "audience", status: "missing" },
    { id: "r2", title: "Onboarding copy", detail: "Depends on Target audience definition.", category: "content", status: "unclear" },
    { id: "r3", title: "PostgreSQL migration", detail: "Move from Google Sheets to Postgres.", category: "technical", status: "needs_review" },
    { id: "r4", title: "Project budget", detail: "Budget is flexible.", category: "budget", status: "unclear" },
  ];

  const candidates = [
    { question: "Who is the target audience and what roles log in?", why: "Defines user roles.", category: "audience", priority: "high" },
    { question: "Who is the target audience and which roles log in?", why: "Duplicate phrasing.", category: "audience", priority: "low" },
    { question: "When does PostgreSQL migration need to replace Google Sheets?", why: "Clarifies technical scope.", category: "technical", priority: "high" },
    { question: "What budget range is approved for this build?", why: "Sets financial boundary.", category: "budget", priority: "medium" },
    { question: "What brand colors do you prefer?", why: "Low impact.", category: "design", priority: "low" },
  ];

  const deduped = deduplicateQuestions(candidates);
  assert.equal(deduped.length, 4);

  const result = optimizeClarificationQuestions({
    requirements: reqs,
    candidateQuestions: candidates,
    projectType: "web_app",
    maxQuestions: 3,
  });

  assert.equal(result.questions.length, 3);
  assert.ok(result.stats.coveragePercent >= 75);
  assert.ok(result.questions[0].why.includes("Addresses"));
});

test("Realistic Demo Output: dependency graph, blocker, scope drift, and greedy clarification optimizer", () => {
  const demoRequirements = [
    { id: "r1", title: "Target audience roles", detail: "Clarify whether finance leads or external investors log in.", category: "audience", status: "missing" },
    { id: "r2", title: "Google Sheets to Postgres sync", detail: "Depends on Target audience roles and data schema.", category: "technical", status: "needs_review" },
    { id: "r3", title: "Dashboard UI screens", detail: "Requires Target audience roles and onboarding copy.", category: "design", status: "unclear" },
    { id: "r4", title: "Onboarding copy", detail: "Depends on Target audience roles.", category: "content", status: "unclear" },
    { id: "r5", title: "Board meeting launch in 5 weeks", detail: "Ship MVP before board meeting in 5 weeks.", category: "timeline", status: "confirmed" },
    { id: "r6", title: "Budget range", detail: "Budget is whatever it takes if it is good.", category: "budget", status: "unclear" },
  ];

  const graph = buildRequirementDependencyGraph(demoRequirements);
  const optimizer = optimizeClarificationQuestions({
    requirements: demoRequirements,
    candidateQuestions: [
      { question: "Which user roles (founder, ops, investor) need access at launch?", why: "Unlocks permissions and UI.", category: "audience", priority: "high" },
      { question: "Is Postgres migration required for launch day or phase 2?", why: "Impacts 5-week timeline.", category: "technical", priority: "high" },
      { question: "What fixed budget ceiling is approved for the 5-week MVP?", why: "Aligns scope to cost.", category: "budget", priority: "medium" },
      { question: "Who writes the onboarding copy?", why: "Content readiness.", category: "content", priority: "low" },
    ],
    projectType: "web_app",
    dependencyGraph: graph,
  });

  const followUpMessage =
    "Update: We also need SAML SSO login for enterprise investors. Budget ceiling is $15k max. Ship MVP before board meeting in 5 weeks.";
  const drift = detectScopeDrift(demoRequirements, followUpMessage);

  console.log("=== DEMO DSA OUTPUT ===");
  console.log("GRAPH_NODES:", graph.nodes.length, "EDGES:", graph.edges.length, "CYCLES:", graph.cycles.length);
  console.log("TOP_BLOCKER:", JSON.stringify(graph.blockers[0]));
  console.log("OPTIMIZED_QUESTIONS:", JSON.stringify(optimizer.questions.map((q) => ({ id: q.id, priority: q.priority, question: q.question, covers: q.coversGapIds, impact: q.impactScore }))));
  console.log("SCOPE_DRIFT_SUMMARY:", JSON.stringify(drift.summary));

  assert.equal(graph.blockers[0].id, "r1");
  assert.equal(optimizer.questions.length, 3);
  assert.equal(drift.summary.hasDrift, true);
});
