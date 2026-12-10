import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { DatabaseSync } from "node:sqlite";

import { analyzeRequirementImpact, applyImpactReviewFlags } from "../src/lib/dsa/impactAnalysis.js";
import { buildFollowUpVersion, compareBriefVersions } from "../src/lib/dsa/versionIntelligence.js";
import { assessClarificationAnswer } from "../src/lib/dsa/clarificationResolution.js";
import * as dbServer from "../src/lib/db.server.js";
const {
  createAuditEvent,
  createBriefVersion,
  createClarificationResolution,
  createUserBrief,
  getUserBrief,
  listAuditEvents,
  listBriefVersions,
  listClarificationResolutions,
  resetDbForTests,
  setD1DatabaseForTests,
} = dbServer;
import { registerAccount } from "../src/lib/auth.server.js";

test("Impact Intelligence: distinguishes direct vs cascading confirmed impacts and keeps unapproved inferred edges advisory", () => {
  const requirements = [
    { id: "r1", title: "Target audience roles", detail: "Founder and ops roles", category: "audience", status: "confirmed" },
    { id: "r2", title: "Onboarding copy", detail: "Depends on r1 target audience roles", category: "content", status: "confirmed" },
    { id: "r3", title: "Welcome email", detail: "Depends on r2 onboarding copy", category: "content", status: "confirmed" },
    { id: "r4", title: "Visual theme", detail: "Clean layout", category: "design", status: "confirmed" },
  ];

  // Explicit chain r1 -> r2 -> r3; inferred rule audience -> design (r1 -> r4) is NOT approved
  const impact = analyzeRequirementImpact({
    requirements,
    changedId: "r1",
    previousReq: { ...requirements[0], status: "confirmed" },
    nextReq: { ...requirements[0], status: "unclear", detail: "Roles changed" },
    approvedEdgeKeys: [],
    explicitEdges: [
      { from: "r1", to: "r2", reason: "Explicit: onboarding copy depends on target audience roles" },
      { from: "r2", to: "r3", reason: "Explicit: welcome email depends on onboarding copy" },
    ],
  });

  assert.equal(impact.hasImpact, true);
  assert.equal(impact.directImpacts.length, 1);
  assert.equal(impact.directImpacts[0].id, "r2");
  assert.equal(impact.directImpacts[0].depth, 1);
  assert.equal(impact.directImpacts[0].severity, "high");

  assert.equal(impact.cascadingImpacts.length, 1);
  assert.equal(impact.cascadingImpacts[0].id, "r3");
  assert.equal(impact.cascadingImpacts[0].depth, 2);

  // Unapproved inferred edge r1 -> r4 must remain advisory only
  assert.equal(impact.advisoryImpacts.some((a) => a.id === "r4" && a.advisory === true), true);

  const flagged = applyImpactReviewFlags(requirements, impact);
  assert.equal(flagged.find((r) => r.id === "r2")?.status, "needs_review");
  assert.equal(flagged.find((r) => r.id === "r3")?.status, "needs_review");
  assert.equal(flagged.find((r) => r.id === "r4")?.status, "confirmed");
});

test("Version Intelligence: compares versions deterministically, verifies evidence, and never fabricates confirmation", () => {
  const baseline = [
    { id: "r1", title: "5-page marketing website", detail: "Homepage, catalogue, contact", category: "scope", status: "confirmed" },
    { id: "r2", title: "Budget", detail: "$20,000 fixed budget", category: "budget", status: "confirmed" },
  ];

  const followUpMsg = "We still need the marketing website. Budget is now $12,000. We also need SSO login.";
  const built = buildFollowUpVersion({
    baselineRequirements: baseline,
    newMessage: followUpMsg,
  });

  assert.equal(built.requirements.length >= 2, true);
  assert.equal(built.diff.summary.hasDrift, true);

  const comparison = compareBriefVersions(
    { version_number: 1, requirements: baseline },
    { version_number: 2, requirements: built.requirements },
  );
  assert.equal(comparison.baseVersionNumber, 1);
  assert.equal(comparison.targetVersionNumber, 2);
  assert.equal(comparison.summary.hasDrift, true);
});

test("Clarification Resolution Intelligence: upgrades to confirmed only when concrete evidence exists", () => {
  const reqs = [
    { id: "r_budget", title: "Project budget", detail: "Not specified", category: "budget", status: "missing", evidence: [] },
    { id: "r_date", title: "Launch deadline", detail: "Launch next week", category: "timeline", status: "unclear", evidence: [] },
    {
      id: "r_pages",
      title: "Page count",
      detail: "5 vs 3 pages",
      category: "scope",
      status: "needs_review",
      contradictsIds: ["r_pages_2"],
      evidence: [],
    },
  ];

  // Vague / undecided answer must NOT confirm
  const vagueRes = assessClarificationAnswer({
    question: { id: "q1", question: "What is your approved budget?", category: "budget", targetIds: ["r_budget"] },
    answer: "We haven't decided yet, maybe flexible later",
    requirements: reqs,
  });
  assert.equal(vagueRes.sufficient, false);
  assert.equal(vagueRes.updatedRequirements.find((r) => r.id === "r_budget")?.status, "missing");

  // Concrete answer MUST confirm and attach verified evidence
  const concreteRes = assessClarificationAnswer({
    question: { id: "q2", question: "What is the exact launch date?", category: "timeline", targetIds: ["r_date"] },
    answer: "Target launch date is 2026-07-15 for Phase 1.",
    requirements: reqs,
  });
  assert.equal(concreteRes.sufficient, true);
  const updatedDate = concreteRes.updatedRequirements.find((r) => r.id === "r_date");
  assert.equal(updatedDate?.status, "confirmed");
  assert.equal(updatedDate?.evidence.some((e) => e.quote.includes("2026-07-15") && e.verified), true);

  // Active contradiction must remain needs_review even with concrete answer
  const conflictRes = assessClarificationAnswer({
    question: { id: "q3", question: "How many pages?", category: "scope", targetIds: ["r_pages"] },
    answer: "Keep it to 3 pages total.",
    requirements: reqs,
  });
  assert.equal(conflictRes.updatedRequirements.find((r) => r.id === "r_pages")?.status, "needs_review");
});

test("Persistence & Cross-User Isolation: versions, resolutions, and audit trail persist in SQLite and reject cross-user access", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "briefready-i2-"));
  const dbPath = path.join(tmpDir, "test.db");
  const prevDbPath = process.env.BRIEFREADY_DB_PATH;
  process.env.BRIEFREADY_DB_PATH = dbPath;
  resetDbForTests();

  try {
    const userA = await registerAccount({ email: "ownerA@example.com", password: "StrongPassword!123", fullName: "Owner A" });
    const userB = await registerAccount({ email: "ownerB@example.com", password: "StrongPassword!123", fullName: "Owner B" });

    const brief = await createUserBrief(userA.id, {
      project_type: "website",
      client_message: "We need a 5-page website with a homepage and contact form. Budget is $10,000.",
      summary: "Website brief",
      requirements: [{ id: "r1", title: "5-page website", detail: "Homepage and contact form", category: "scope", status: "confirmed" }],
      approved_dependency_edges: ["r1->r2"],
    });

    assert.deepEqual(brief.approved_dependency_edges, ["r1->r2"]);

    // Initial v1 should be auto-created
    const vList1 = await listBriefVersions(userA.id, brief.id);
    assert.equal(vList1.length, 1);
    assert.equal(vList1[0].version_number, 1);

    // Save v2
    const v2 = await createBriefVersion(userA.id, brief.id, {
      client_message: "Updated: 6-page website with blog and $12,000 budget.",
      requirements: [{ id: "r1", title: "6-page website", detail: "Blog included", category: "scope", status: "unclear" }],
      diff_summary: { addedCount: 1, modifiedCount: 1, removedCount: 0, unchangedCount: 0, hasDrift: true },
    });
    assert.equal(v2.version_number, 2);

    const vList2 = await listBriefVersions(userA.id, brief.id);
    assert.equal(vList2.length, 2);
    assert.equal(vList2.some((v) => v.version_number === 1), true);

    // Record clarification resolution & audit event
    const res = await createClarificationResolution(userA.id, brief.id, {
      question_id: "q1",
      question_text: "Confirm blog scope?",
      client_answer: "Yes, 10 blog posts.",
      affected_requirement_ids: ["r1"],
      reassessment: [{ requirementId: "r1", previousStatus: "unclear", newStatus: "confirmed" }],
    });
    assert.equal(res.question_id, "q1");

    const evt = await createAuditEvent(userA.id, brief.id, {
      actor_type: "human",
      event_type: "clarification_answered",
      target_type: "question",
      target_id: "q1",
      previous_value: { status: "unclear" },
      new_value: { status: "confirmed" },
      evidence_ref: { quote: "Yes, 10 blog posts." },
      reason: "Confirmed by client answer.",
    });
    assert.equal(evt.event_type, "clarification_answered");

    const ownerEvents = await listAuditEvents(userA.id, brief.id);
    assert.equal(ownerEvents.length, 1);
    assert.equal(ownerEvents[0].evidence_ref.quote, "Yes, 10 blog posts.");

    const ownerResolutions = await listClarificationResolutions(userA.id, brief.id);
    assert.equal(ownerResolutions.length, 1);

    // Cross-user isolation checks for User B
    assert.equal(await listBriefVersions(userB.id, brief.id), null);
    assert.equal(
      await createBriefVersion(userB.id, brief.id, { client_message: "Hijack attempt", requirements: [] }),
      null,
    );
    assert.equal(await listClarificationResolutions(userB.id, brief.id), null);
    assert.equal(
      await createClarificationResolution(userB.id, brief.id, {
        question_id: "q1",
        question_text: "Hijack",
        client_answer: "Hijack",
      }),
      null,
    );
    assert.equal(await listAuditEvents(userB.id, brief.id), null);
    assert.equal(
      await createAuditEvent(userB.id, brief.id, { event_type: "brief_approved" }),
      null,
    );
  } finally {
    resetDbForTests();
    if (prevDbPath === undefined) delete process.env.BRIEFREADY_DB_PATH;
    else process.env.BRIEFREADY_DB_PATH = prevDbPath;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("Migration 0002 compatibility: preserves populated pre-Intelligence-2.0 briefs and auto-creates v1", async () => {
  const m1 = fs.readFileSync(path.resolve(process.cwd(), "migrations/0001_initial.sql"), "utf8");
  const m2 = fs.readFileSync(path.resolve(process.cwd(), "migrations/0002_intelligence_2.sql"), "utf8");
  const backing = new DatabaseSync(":memory:");
  backing.exec("PRAGMA foreign_keys = ON;");
  backing.exec(m1);

  // Populate pre-2.0 user + brief
  const now = "2026-12-01T10:00:00.000Z";
  backing
    .prepare("INSERT INTO users (id, email, full_name, password_hash, role, created_date) VALUES (?, ?, ?, ?, ?, ?)")
    .run("usr_legacy", "legacy@example.com", "Legacy User", "hash", "user", now);
  backing
    .prepare(
      `INSERT INTO briefs (
        id, created_by_id, project_type, client_name, client_message, summary, status,
        requirements_json, optional_suggestions_json, risk_json, brief_json,
        deliverables_json, questions_json, approved_at, created_date, updated_date
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      "brief_legacy_1",
      "usr_legacy",
      "website",
      "Acme",
      "Legacy client request with homepage and contact form.",
      "Legacy summary",
      "approved",
      JSON.stringify([{ id: "r1", title: "Homepage", detail: "Homepage", category: "scope", status: "confirmed" }]),
      "[]",
      JSON.stringify({ score: 20, level: "low", factors: [] }),
      null,
      "[]",
      "[]",
      now,
      now,
      now,
    );

  // Apply migration 0002 onto populated DB
  backing.exec(m2);

  const d1Mock = {
    prepare(sql) {
      return {
        bind(...params) {
          return {
            async first() {
              return backing.prepare(sql).get(...params) ?? null;
            },
            async all() {
              return { results: backing.prepare(sql).all(...params) };
            },
            async run() {
              const res = backing.prepare(sql).run(...params);
              return { meta: { changes: res.changes } };
            },
          };
        },
      };
    },
  };

  setD1DatabaseForTests(d1Mock);
  try {
    const existing = await getUserBrief("usr_legacy", "brief_legacy_1");
    assert.equal(existing?.id, "brief_legacy_1");
    assert.equal(existing?.client_message, "Legacy client request with homepage and contact form.");
    assert.equal(existing?.status, "approved");
    assert.deepEqual(existing?.approved_dependency_edges, []);

    const versions = await listBriefVersions("usr_legacy", "brief_legacy_1");
    assert.equal(versions.length, 1);
    assert.equal(versions[0].version_number, 1);
    assert.equal(versions[0].client_message, "Legacy client request with homepage and contact form.");
  } finally {
    resetDbForTests();
  }
});

test("Immutability: db.server exports no update or delete functions for versions, resolutions, or audit events", () => {
  const forbidden = [
    "updateBriefVersion",
    "deleteBriefVersion",
    "updateClarificationResolution",
    "deleteClarificationResolution",
    "updateAuditEvent",
    "deleteAuditEvent",
  ];
  for (const name of forbidden) {
    assert.equal(dbServer[name], undefined, `${name} must not exist`);
  }
});

test("Edge cases: cyclic dependencies in Impact Intelligence, malformed clarification answers, and v1->v2->v3 comparisons", () => {
  // Cyclic dependency r1 -> r2 -> r1 must terminate cleanly without infinite loop
  const cyclicReqs = [
    { id: "r1", title: "Step A", detail: "Depends on r2", category: "scope", status: "confirmed" },
    { id: "r2", title: "Step B", detail: "Depends on r1", category: "scope", status: "confirmed" },
  ];
  const cyclicImpact = analyzeRequirementImpact({
    requirements: cyclicReqs,
    changedId: "r1",
    previousReq: { ...cyclicReqs[0], status: "confirmed" },
    nextReq: { ...cyclicReqs[0], status: "unclear" },
    explicitEdges: [
      { from: "r1", to: "r2", reason: "Explicit cycle A->B" },
      { from: "r2", to: "r1", reason: "Explicit cycle B->A" },
    ],
  });
  assert.equal(cyclicImpact.directImpacts.length, 1);
  assert.equal(cyclicImpact.directImpacts[0].id, "r2");

  // Malformed / empty / vague clarification answers
  const emptyAns = assessClarificationAnswer({
    question: { id: "q1", question: "Budget?", category: "budget", targetIds: ["r1"] },
    answer: "   ",
    requirements: [{ id: "r1", title: "Budget", detail: "TBD", category: "budget", status: "missing", evidence: [] }],
  });
  assert.equal(emptyAns.sufficient, false);
  assert.equal(emptyAns.updatedRequirements[0].status, "unclear");

  const asapAns = assessClarificationAnswer({
    question: { id: "q2", question: "Deadline?", category: "timeline", targetIds: ["r1"] },
    answer: "ASAP",
    requirements: [{ id: "r1", title: "Deadline", detail: "TBD", category: "timeline", status: "unclear", evidence: [] }],
  });
  assert.equal(asapAns.sufficient, false);
  assert.equal(asapAns.updatedRequirements[0].status, "unclear");

  // Multiple successive versions v1 -> v2 -> v3
  const v1 = {
    version_number: 1,
    requirements: [{ id: "r1", title: "Homepage", detail: "Basic homepage", category: "scope", status: "confirmed" }],
  };
  const v2Built = buildFollowUpVersion({
    baselineRequirements: v1.requirements,
    newMessage: "Basic homepage. Add Stripe payments.",
  });
  const v2 = { version_number: 2, requirements: v2Built.requirements };
  const v3Built = buildFollowUpVersion({
    baselineRequirements: v2.requirements,
    newMessage: "Basic homepage. Add Stripe payments. Launch in 6 weeks.",
  });
  const v3 = { version_number: 3, requirements: v3Built.requirements };

  const cmp13 = compareBriefVersions(v1, v3);
  const cmp23 = compareBriefVersions(v2, v3);
  assert.equal(cmp13.baseVersionNumber, 1);
  assert.equal(cmp13.targetVersionNumber, 3);
  assert.equal(cmp13.summary.hasDrift, true);
  assert.equal(cmp23.baseVersionNumber, 2);
  assert.equal(cmp23.targetVersionNumber, 3);
  assert.equal(cmp23.summary.hasDrift, true);
});
