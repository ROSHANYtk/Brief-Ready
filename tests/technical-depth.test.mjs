import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";

import {
  buildRequirementDependencyGraph,
  measureBfsTraversal,
  validateDependencyGraph,
} from "../src/lib/dsa/dependencyGraph.js";
import { analyzeRequirementImpact } from "../src/lib/dsa/impactAnalysis.js";
import {
  buildFollowUpVersion,
  compareBriefVersions,
  inheritDependenciesAcrossVersions,
} from "../src/lib/dsa/versionIntelligence.js";
import { assessClarificationAnswer } from "../src/lib/dsa/clarificationResolution.js";
import {
  correctDecisionAtomic,
  createUserBrief,
  getUserBrief,
  listAuditEvents,
  listBriefVersions,
  recordClarificationAnswerAtomic,
  resetDbForTests,
  saveBriefVersionAtomic,
} from "../src/lib/db.server.js";
import { registerAccount } from "../src/lib/auth.server.js";

test("Graph Integrity: detects cycles, duplicate edges, missing endpoints, disconnected nodes, orphaned approvals, and invalid metadata", () => {
  const requirements = [
    { id: "r1", title: "Scope", detail: "Core website", category: "scope", status: "confirmed" },
    { id: "r2", title: "Checkout", detail: "Stripe checkout", category: "technical", status: "confirmed" },
    { id: "r3", title: "Isolated copy", detail: "Standalone text", category: "content", status: "unclear" },
  ];

  const customEdges = [
    { from: "r1", to: "r2", basis: "explicit", reason: "Checkout depends on scope" },
    { from: "r1", to: "r2", basis: "explicit", reason: "Duplicate edge" },
    { from: "r2", to: "r1", basis: "explicit", reason: "Creates cycle" },
    { from: "r1", to: "r999", basis: "explicit", reason: "Missing endpoint" },
    { from: "r1", to: "r1", basis: "explicit", reason: "Self loop" },
    { from: "r2", to: "r3", basis: "custom_weird", approved: false, reason: "" },
  ];

  const graph = buildRequirementDependencyGraph(requirements, customEdges, ["r1->r_deleted", "bad_key"]);
  assert.equal(graph.integrity.valid, false);

  const errorCodes = new Set(graph.integrity.errors.map((e) => e.code));
  const warningCodes = new Set(graph.integrity.warnings.map((w) => w.code));

  assert.equal(errorCodes.has("cycle"), true);
  assert.equal(errorCodes.has("missing_endpoint"), true);
  assert.equal(errorCodes.has("self_loop"), true);
  assert.equal(warningCodes.has("duplicate_edge"), true);
  assert.equal(warningCodes.has("orphaned_approval_key"), true);
  assert.equal(warningCodes.has("invalid_approval_state"), true);
  assert.equal(warningCodes.has("invalid_metadata"), true);
  assert.equal(graph.integrity.orphanedKeys.includes("r1->r_deleted"), true);

  // Disconnected check on isolated requirement graph
  const disconnectedIntegrity = validateDependencyGraph([
    { id: "d1", title: "Standalone A", detail: "A", category: "content", status: "confirmed" },
    { id: "d2", title: "Standalone B", detail: "B", category: "design", status: "confirmed" },
  ]);
  assert.equal(disconnectedIntegrity.valid, true);
  assert.deepEqual(disconnectedIntegrity.disconnectedIds, ["d1", "d2"]);
  assert.equal(disconnectedIntegrity.warnings.some((w) => w.code === "disconnected_requirement"), true);
});

test("Deterministic Impact Trace: diamond graph avoids duplicate hits and records full pathEdges with approval status", () => {
  const requirements = [
    { id: "r1", title: "Scope", detail: "Website", category: "scope", status: "confirmed" },
    { id: "r2", title: "Catalog", detail: "Catalog", category: "scope", status: "confirmed" },
    { id: "r3", title: "Checkout", detail: "Checkout", category: "technical", status: "confirmed" },
    { id: "r4", title: "Budget", detail: "$15,000", category: "budget", status: "confirmed" },
    { id: "r5", title: "Launch date", detail: "TBD", category: "timeline", status: "unclear" },
  ];

  const impact = analyzeRequirementImpact({
    requirements,
    changedId: "r1",
    previousReq: requirements[0],
    nextReq: { ...requirements[0], status: "needs_review" },
    approvedEdgeKeys: ["r1->r5"],
    explicitEdges: [
      { from: "r1", to: "r2", reason: "Scope drives catalog" },
      { from: "r1", to: "r3", reason: "Scope drives checkout" },
      { from: "r2", to: "r4", reason: "Catalog drives budget" },
      { from: "r3", to: "r4", reason: "Checkout drives budget" },
    ],
  });

  // Diamond r1->r2->r4 and r1->r3->r4 must emit r4 exactly ONCE
  const r4Hits = impact.allConfirmedImpacts.filter((i) => i.id === "r4");
  assert.equal(r4Hits.length, 1);
  assert.equal(r4Hits[0].impactKind, "cascading");
  assert.equal(r4Hits[0].depth, 2);
  assert.equal(r4Hits[0].originId, "r1");
  assert.equal(r4Hits[0].pathEdges.length, 2);
  assert.equal(r4Hits[0].pathEdges.every((e) => e.approved === true), true);

  // Instrumented BFS confirms 0 duplicate visits
  const adj = new Map([
    ["r1", ["r2", "r3"]],
    ["r2", ["r4"]],
    ["r3", ["r4"]],
    ["r4", []],
  ]);
  const bfsStats = measureBfsTraversal(adj, "r1");
  assert.equal(bfsStats.duplicateVisits, 0);
  assert.equal(bfsStats.nodesProcessed, 4);
  assert.equal(bfsStats.edgesProcessed, 4);
});

test("Adversarial Version & Clarification: uncertainReason, removed dependencies, duplicate & contradictory answers", () => {
  // Ambiguous match yields uncertainReason and keeps edge advisory
  const v1 = {
    version_number: 1,
    requirements: [
      { id: "r1", title: "Enterprise CFO onboarding portal", detail: "B2B portal", category: "audience", status: "confirmed", evidence: [{ quote: "Enterprise CFO onboarding portal", verified: true }] },
      { id: "r2", title: "Project budget", detail: "$15,000", category: "budget", status: "confirmed" },
    ],
  };
  const v2 = {
    version_number: 2,
    requirements: [
      { id: "n1", title: "Enterprise finance portal", detail: "Finance buyers", category: "audience", status: "unclear", evidence: [] },
      { id: "n2", title: "Project budget", detail: "$15,000", category: "budget", status: "confirmed" },
    ],
  };

  const cmp = compareBriefVersions(v1, v2);
  assert.equal(cmp.modified[0].uncertainMatch, true);
  assert.equal(typeof cmp.modified[0].uncertainReason, "string");

  const inherited = inheritDependenciesAcrossVersions({
    baselineRequirements: v1.requirements,
    newRequirements: v2.requirements,
    baselineApprovedEdgeKeys: ["r1->r2"],
  });
  assert.equal(inherited.approvedEdgeKeys.includes("n1->n2"), false);

  // Removed requirement drops broken edge
  const builtRemoved = buildFollowUpVersion({
    baselineRequirements: v1.requirements,
    newMessage: "Project budget is $15,000.",
    approvedEdgeKeys: ["r1->r2"],
  });
  assert.equal(builtRemoved.approvedEdgeKeys.length, 0);

  // Contradictory clarification answer
  const contra = assessClarificationAnswer({
    question: { id: "q1", question: "Budget?", category: "budget", targetIds: ["r2"] },
    answer: "Actually budget is $25,000 instead of $15,000.",
    requirements: v1.requirements,
  });
  assert.equal(contra.outcome, "contradictory");
  assert.equal(contra.updatedRequirements.find((r) => r.id === "r2")?.status, "needs_review");
});

test("Adversarial DB Concurrency & Rollback Integrity: concurrent versions, duplicate clarifications, and failed atomic operations preserve state", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "briefready-adv-"));
  const dbPath = path.join(tmpDir, "test.db");
  const prevDbPath = process.env.BRIEFREADY_DB_PATH;
  process.env.BRIEFREADY_DB_PATH = dbPath;
  resetDbForTests();

  try {
    const user = await registerAccount({ email: "adv@example.com", password: "StrongPassword!123", fullName: "Adv Tester" });
    const brief = await createUserBrief(user.id, {
      project_type: "website",
      client_message: "Need a 5-page website. Budget is $15,000.",
      summary: "Adv brief",
      requirements: [
        { id: "r1", title: "5-page website", detail: "5 pages", category: "scope", status: "confirmed" },
        { id: "r2", title: "Budget", detail: "$15,000", category: "budget", status: "unclear" },
      ],
      questions: [{ id: "q1", question: "Confirm budget?", category: "budget", targetIds: ["r2"] }],
    });

    // Concurrent distinct version saves both succeed without corrupting version numbers or brief state
    const [resA, resB] = await Promise.all([
      saveBriefVersionAtomic(user.id, brief.id, {
        versionData: {
          client_message: "Need a 6-page website. Budget is $15,000.",
          summary: "v2",
          requirements: brief.requirements,
          risk: brief.risk,
          diff_summary: { hasDrift: true },
        },
        briefPatch: { client_message: "Need a 6-page website. Budget is $15,000.", requirements: brief.requirements },
        auditData: { reason: "Concurrent A" },
      }),
      saveBriefVersionAtomic(user.id, brief.id, {
        versionData: {
          client_message: "Need a 7-page website. Budget is $18,000.",
          summary: "v3",
          requirements: brief.requirements,
          risk: brief.risk,
          diff_summary: { hasDrift: true },
        },
        briefPatch: { client_message: "Need a 7-page website. Budget is $18,000.", requirements: brief.requirements },
        auditData: { reason: "Concurrent B" },
      }),
    ]);
    assert.notEqual(resA.version.version_number, resB.version.version_number);

    const versions = await listBriefVersions(user.id, brief.id);
    assert.equal(versions.length, 3);

    // Duplicate clarification submission returns duplicate: true without adding a second row
    const ansPayload = {
      resolutionData: {
        question_id: "q1",
        question_text: "Confirm budget?",
        client_answer: "Approved $18,000.",
        affected_requirement_ids: ["r2"],
        reassessment: [{ requirementId: "r2", previousStatus: "unclear", newStatus: "confirmed", outcome: "confirmed", note: "OK" }],
      },
      briefPatch: { requirements: brief.requirements, questions: brief.questions, risk: brief.risk },
      auditData: { reason: "Confirmed" },
    };
    const firstAns = await recordClarificationAnswerAtomic(user.id, brief.id, ansPayload);
    const dupAns = await recordClarificationAnswerAtomic(user.id, brief.id, ansPayload);
    assert.equal(firstAns.duplicate, false);
    assert.equal(dupAns.duplicate, true);

    // Failed atomic decision correction (missing requirement ID) leaves brief and audit events untouched
    const eventsBefore = await listAuditEvents(user.id, brief.id);
    const briefBefore = await getUserBrief(user.id, brief.id);
    const failedCorr = await correctDecisionAtomic(user.id, brief.id, {
      requirementId: "non_existent_req",
      newStatus: "confirmed",
      reason: "Should not mutate anything",
    });
    assert.equal(failedCorr, null);
    const eventsAfter = await listAuditEvents(user.id, brief.id);
    const briefAfter = await getUserBrief(user.id, brief.id);
    assert.equal(eventsAfter.length, eventsBefore.length);
    assert.deepEqual(briefAfter.requirements, briefBefore.requirements);
  } finally {
    resetDbForTests();
    if (prevDbPath === undefined) delete process.env.BRIEFREADY_DB_PATH;
    else process.env.BRIEFREADY_DB_PATH = prevDbPath;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
