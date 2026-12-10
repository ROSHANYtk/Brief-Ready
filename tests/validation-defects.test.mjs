import test from "node:test";
import assert from "node:assert/strict";
import { classifyVerifiedRequirement, propagateContradictions } from "../src/lib/briefVerification.js";
import { buildRequirementDependencyGraph } from "../src/lib/dsa/dependencyGraph.js";
import { computeRisk } from "../src/lib/risk.js";

test("Regression 1: Clothing brand website — subjective terms become Unclear and undecided budget becomes Missing", () => {
  const msg =
    "We are launching a clothing brand website. It needs to look modern, premium, and user-friendly, and load fast. We haven't decided on a budget yet, and we want to launch next month.";

  const rDesign = classifyVerifiedRequirement({
    message: msg,
    extracted: {
      title: "Modern, premium, user-friendly design",
      detail: "The clothing brand site must look modern, premium, and user-friendly.",
      status: "confirmed",
      quotes: ["look modern, premium, and user-friendly"],
    },
    verificationResult: { supported: true, support_level: "strong", recommended_status: "confirmed", note: "Quoted." },
  });
  assert.equal(rDesign.status, "unclear");
  assert.match(rDesign.verification.note, /subjective/i);

  const rPerf = classifyVerifiedRequirement({
    message: msg,
    extracted: {
      title: "Website should load fast",
      detail: "Ensure pages load fast for shoppers.",
      status: "confirmed",
      quotes: ["load fast"],
    },
    verificationResult: { supported: true, support_level: "strong", recommended_status: "confirmed", note: "Quoted." },
  });
  assert.equal(rPerf.status, "unclear");

  const rBudget = classifyVerifiedRequirement({
    message: msg,
    extracted: {
      title: "Project budget",
      detail: "Client has not decided on a budget yet.",
      status: "unclear",
      quotes: ["haven't decided on a budget yet"],
    },
    verificationResult: { supported: true, support_level: "partial", recommended_status: "unclear", note: "Undecided." },
  });
  assert.equal(rBudget.status, "missing");
  assert.match(rBudget.verification.note, /undecided/i);

  const risk = computeRisk(msg, [
    { id: "r1", title: "Modern design", status: rDesign.status, category: "design", evidence: rDesign.evidence, verification: rDesign.verification },
    { id: "r2", title: "Fast loading", status: rPerf.status, category: "technical", evidence: rPerf.evidence, verification: rPerf.verification },
    { id: "r3", title: "Project budget", status: rBudget.status, category: "budget", evidence: rBudget.evidence, verification: rBudget.verification },
  ]);
  assert.equal(risk.readiness.confirmed, 0);
  assert.equal(risk.readiness.unresolved, 3);
  assert.equal(risk.readiness.percent, 0);
});

test("Regression 2: Contradictory 5-page vs 3-page website — both sides marked Needs Review with explanation", () => {
  const msg =
    "We need a five-page website with Home, Shop, Lookbook, About, and Contact. Actually keep it to 3 pages total so we can launch faster.";

  const rFive = {
    id: "r1",
    title: "Five-page website scope",
    detail: "Build five pages: Home, Shop, Lookbook, About, Contact.",
    category: "scope",
    ...classifyVerifiedRequirement({
      message: msg,
      extracted: {
        title: "Five-page website scope",
        detail: "Build five pages: Home, Shop, Lookbook, About, Contact.",
        status: "confirmed",
        quotes: ["five-page website with Home, Shop, Lookbook, About, and Contact"],
      },
      verificationResult: { supported: true, support_level: "strong", recommended_status: "confirmed", note: "Stated." },
    }),
  };

  const rThree = {
    id: "r2",
    title: "Limit site to 3 pages",
    detail: "Keep the website to 3 pages total.",
    category: "scope",
    ...classifyVerifiedRequirement({
      message: msg,
      extracted: {
        title: "Limit site to 3 pages",
        detail: "Keep the website to 3 pages total.",
        status: "confirmed",
        quotes: ["keep it to 3 pages total"],
      },
      verificationResult: { supported: true, support_level: "strong", recommended_status: "confirmed", note: "Stated." },
    }),
  };

  const propagated = propagateContradictions([rFive, rThree]);
  assert.equal(propagated[0].status, "needs_review");
  assert.equal(propagated[1].status, "needs_review");
  assert.deepEqual(propagated[0].contradictsIds, ["r2"]);
  assert.deepEqual(propagated[1].contradictsIds, ["r1"]);
  assert.match(propagated[0].verification.note, /Conflicts with/i);
  assert.match(propagated[1].verification.note, /Conflicts with/i);

  const risk = computeRisk(msg, propagated);
  assert.equal(risk.readiness.confirmed, 0);
  assert.equal(risk.readiness.status, "Needs human review");
});

test("Regression 3: Vague startup application — inferred edges require approval before becoming confirmed blockers", () => {
  const msg =
    "We want an amazing, professional, user-friendly startup app. Design depends on target audience definition. No budget or timeline yet.";

  const reqs = [
    { id: "r1", title: "Target audience definition", detail: "Target audience is not specified.", category: "audience", status: "missing" },
    { id: "r2", title: "App visual design", detail: "Design depends on Target audience definition.", category: "design", status: "unclear" },
    { id: "r3", title: "Project budget", detail: "No budget mentioned.", category: "budget", status: "missing" },
    { id: "r4", title: "Core feature scope", detail: "Startup app MVP.", category: "scope", status: "unclear" },
  ];

  // Without approving inferred edges:
  // r1 -> r2 is explicit (from "depends on Target audience definition"), while r4 -> r3 is inferred.
  const graphUnapproved = buildRequirementDependencyGraph(reqs);
  const explicitEdge = graphUnapproved.edges.find((e) => e.from === "r1" && e.to === "r2");
  const inferredEdge = graphUnapproved.edges.find((e) => e.from === "r4" && e.to === "r3");

  assert.equal(explicitEdge?.basis, "explicit");
  assert.equal(explicitEdge?.approved, true);
  assert.equal(inferredEdge?.basis, "inferred");
  assert.equal(inferredEdge?.approved, false);

  // Only r1 (explicit blocker) is a confirmed blocker; r4 is NOT a confirmed blocker yet
  assert.equal(graphUnapproved.blockers.some((b) => b.id === "r1"), true);
  assert.equal(graphUnapproved.blockers.some((b) => b.id === "r4"), false);
  assert.equal(graphUnapproved.inferredBlockers.some((b) => b.id === "r4"), true);

  // After human approves inferred edge r4->r3, r4 becomes a confirmed blocker
  const graphApproved = buildRequirementDependencyGraph(reqs, [], ["r4->r3"]);
  assert.equal(graphApproved.blockers.some((b) => b.id === "r4"), true);

  const risk = computeRisk(msg, reqs);
  assert.ok(risk.readiness.blockingCount >= 1);
  assert.match(risk.readiness.explanation, /blocker/i);
});

test("Regression 4: Temporal ambiguity ('Launch next week', 'urgently'), unfinalized content, and Risk Radar transparency", () => {
  const msgNextWeek = "We want to launch next week. Content is not finalized. The client has not decided the budget.";
  const rNextWeek = classifyVerifiedRequirement({
    message: msgNextWeek,
    extracted: {
      title: "Launch next week",
      detail: "Website should launch next week.",
      status: "confirmed",
      quotes: ["launch next week"],
    },
    verificationResult: { supported: true, support_level: "strong", recommended_status: "confirmed", note: "Quoted." },
  });
  assert.equal(rNextWeek.status, "unclear");
  assert.match(rNextWeek.verification.note, /ambiguous/i);

  const rContent = classifyVerifiedRequirement({
    message: msgNextWeek,
    extracted: {
      title: "Content readiness",
      detail: "Content is not finalized.",
      status: "confirmed",
      quotes: ["Content is not finalized"],
    },
    verificationResult: { supported: true, support_level: "strong", recommended_status: "confirmed", note: "Quoted." },
  });
  assert.equal(rContent.status, "unclear");
  assert.match(rContent.verification.note, /not finalized/i);

  const rBudget = classifyVerifiedRequirement({
    message: msgNextWeek,
    extracted: {
      title: "Budget",
      detail: "The client has not decided the budget.",
      status: "unclear",
      quotes: ["has not decided the budget"],
    },
    verificationResult: { supported: true, support_level: "partial", recommended_status: "unclear", note: "Undecided." },
  });
  assert.equal(rBudget.status, "missing");

  const riskNextWeek = computeRisk(msgNextWeek, [
    { id: "r1", title: "Launch next week", status: rNextWeek.status, category: "timeline", evidence: rNextWeek.evidence, verification: rNextWeek.verification },
  ]);
  assert.equal(riskNextWeek.breakdown.timelineStatus, "urgency_without_deadline");
  assert.ok(riskNextWeek.factors.some((f) => f.label === "Urgency mentioned without a specific deadline"));
  assert.equal(riskNextWeek.breakdown.baseScore, 10);
  assert.equal(
    riskNextWeek.score,
    Math.max(4, Math.min(100, riskNextWeek.breakdown.baseScore + riskNextWeek.breakdown.addedPoints)),
  );

  const msgUrgent = "We need it urgently for our retail team.";
  const rUrgent = classifyVerifiedRequirement({
    message: msgUrgent,
    extracted: {
      title: "Urgent delivery",
      detail: "We need it urgently.",
      status: "confirmed",
      quotes: ["need it urgently"],
    },
    verificationResult: { supported: true, support_level: "strong", recommended_status: "confirmed", note: "Quoted." },
  });
  assert.equal(rUrgent.status, "unclear");
  const riskUrgent = computeRisk(msgUrgent, [
    { id: "r1", title: "Urgent delivery", status: rUrgent.status, category: "timeline", evidence: rUrgent.evidence, verification: rUrgent.verification },
  ]);
  assert.equal(riskUrgent.breakdown.timelineStatus, "urgency_without_deadline");

  const msgSpecific = "We must launch on May 15, 2027 for our B2B customers with a $10k budget.";
  const riskSpecific = computeRisk(msgSpecific, []);
  assert.equal(riskSpecific.breakdown.timelineStatus, "specific_deadline");
  assert.equal(riskSpecific.factors.some((f) => /deadline/i.test(f.label)), false);

  const msgNone = "We want a website for our B2B customers with a $10k budget.";
  const riskNone = computeRisk(msgNone, []);
  assert.equal(riskNone.breakdown.timelineStatus, "none");
  assert.ok(riskNone.factors.some((f) => f.label === "No deadline or timeline mentioned"));
});

test("Regression 5: Explicit responsibility ('I'll provide the product images'), hyphenated page contradiction, and feature vs implementation granularity", () => {
  // 1. Explicit responsibility vs separate unclear specifications
  const msg1 = "We need a clothing brand website. I'll provide the product images.";
  const rResp = classifyVerifiedRequirement({
    message: msg1,
    extracted: {
      title: "Client provides product images",
      detail: "The client is responsible for supplying product images.",
      status: "confirmed",
      quotes: ["I'll provide the product images"],
    },
    verificationResult: { supported: true, support_level: "strong", recommended_status: "confirmed", note: "Explicit responsibility." },
  });
  const rSpecs = classifyVerifiedRequirement({
    message: msg1,
    extracted: {
      title: "Product image specifications",
      detail: "Image dimensions, count, and formats are not specified.",
      status: "unclear",
      quotes: ["provide the product images"],
    },
    verificationResult: { supported: true, support_level: "partial", recommended_status: "unclear", note: "Specs missing." },
  });
  assert.equal(rResp.status, "confirmed");
  assert.equal(rSpecs.status, "unclear");

  // 2. Hyphenated page-count contradiction ("five-page" vs "three-page") marks BOTH sides Needs Review
  const msg2 =
    "We need a five-page website with online payments and a booking system. Actually keep it to a three-page site.";
  const rFive = {
    id: "r1",
    title: "Five-page website",
    detail: "Build a five-page website.",
    category: "scope",
    ...classifyVerifiedRequirement({
      message: msg2,
      extracted: { title: "Five-page website", detail: "Build a five-page website.", status: "confirmed", quotes: ["five-page website"] },
      verificationResult: { supported: true, support_level: "strong", recommended_status: "confirmed", note: "Quoted." },
    }),
  };
  const rThree = {
    id: "r2",
    title: "Three-page website",
    detail: "Keep it to a three-page site.",
    category: "scope",
    ...classifyVerifiedRequirement({
      message: msg2,
      extracted: { title: "Three-page website", detail: "Keep it to a three-page site.", status: "confirmed", quotes: ["three-page site"] },
      verificationResult: { supported: true, support_level: "strong", recommended_status: "confirmed", note: "Quoted." },
    }),
  };
  const propagated = propagateContradictions([rFive, rThree]);
  assert.equal(propagated[0].status, "needs_review");
  assert.equal(propagated[1].status, "needs_review");

  // 3. Explicit feature requests (online payments & booking system) Confirmed, implementation details Unclear
  const rPayments = classifyVerifiedRequirement({
    message: msg2,
    extracted: {
      title: "Online payments requested",
      detail: "Website must support online payments.",
      status: "confirmed",
      quotes: ["online payments"],
    },
    verificationResult: { supported: true, support_level: "strong", recommended_status: "confirmed", note: "Explicitly requested." },
  });
  const rBooking = classifyVerifiedRequirement({
    message: msg2,
    extracted: {
      title: "Booking system requested",
      detail: "Website must include a booking system.",
      status: "confirmed",
      quotes: ["booking system"],
    },
    verificationResult: { supported: true, support_level: "strong", recommended_status: "confirmed", note: "Explicitly requested." },
  });
  const rPaymentImpl = classifyVerifiedRequirement({
    message: msg2,
    extracted: {
      title: "Payment provider and checkout details",
      detail: "Payment gateway, currencies, and refund rules are not specified.",
      status: "unclear",
      quotes: ["online payments"],
    },
    verificationResult: { supported: true, support_level: "partial", recommended_status: "unclear", note: "Implementation details unspecified." },
  });
  assert.equal(rPayments.status, "confirmed");
  assert.equal(rBooking.status, "confirmed");
  assert.equal(rPaymentImpl.status, "unclear");
});
