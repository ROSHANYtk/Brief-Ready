import { detectScopeDrift, extractDeterministicClauses } from "./scopeDrift.js";
import { classifyVerifiedRequirement, propagateContradictions } from "../briefVerification.js";
import { analyzeRequirementImpact } from "./impactAnalysis.js";
import { buildRequirementDependencyGraph } from "./dependencyGraph.js";

/**
 * Client Request Version Intelligence
 *
 * Compares any two successive client request versions, verifies extracted
 * requirements against the updated message, distinguishes verified changes
 * from uncertain matches, and links changes to Requirement Impact Intelligence.
 */

export function compareBriefVersions(baseVersion, targetVersion, { approvedEdgeKeys = [] } = {}) {
  const baseReqs = Array.isArray(baseVersion?.requirements) ? baseVersion.requirements : [];
  const targetReqs = Array.isArray(targetVersion?.requirements) ? targetVersion.requirements : [];
  const drift = detectScopeDrift(baseReqs, targetReqs);

  const enrichedModified = drift.modified.map((item) => {
    const impact = analyzeRequirementImpact({
      requirements: baseReqs,
      changedId: item.before?.id,
      previousReq: item.before,
      nextReq: item.after,
      approvedEdgeKeys,
    });
    const hasVerifiedUpdatedEvidence = (item.after?.evidence ?? []).some((e) => e.verified);
    const uncertainMatch = item.similarity < 0.72 || !hasVerifiedUpdatedEvidence;
    const uncertainReason = !uncertainMatch
      ? null
      : item.similarity < 0.72 && !hasVerifiedUpdatedEvidence
        ? `Wording similarity is ${Math.round(item.similarity * 100)}% (<72%) and updated evidence is unverified.`
        : item.similarity < 0.72
          ? `Wording similarity is ${Math.round(item.similarity * 100)}% (<72% confidence threshold).`
          : "Updated requirement lacks verified client evidence.";

    return {
      ...item,
      uncertainMatch,
      uncertainReason,
      originalEvidence: (item.before?.evidence ?? []).map((e) => e.quote).filter(Boolean),
      updatedEvidence: (item.after?.evidence ?? []).map((e) => e.quote).filter(Boolean),
      downstreamImpacts: impact.allConfirmedImpacts,
      advisoryImpacts: impact.advisoryImpacts,
    };
  });

  const enrichedRemoved = drift.removed.map((item) => {
    const impact = analyzeRequirementImpact({
      requirements: baseReqs,
      changedId: item.id,
      previousReq: item,
      nextReq: { ...item, status: "missing" },
      approvedEdgeKeys,
    });
    return {
      ...item,
      originalEvidence: (item.evidence ?? []).map((e) => e.quote).filter(Boolean),
      downstreamImpacts: impact.allConfirmedImpacts,
    };
  });

  const verifiedChangesCount =
    drift.added.filter((a) => (a.evidence ?? []).some((e) => e.verified)).length +
    enrichedModified.filter((m) => !m.uncertainMatch).length;
  const uncertainMatchesCount = enrichedModified.filter((m) => m.uncertainMatch).length;

  return {
    baseVersionNumber: baseVersion?.version_number ?? 1,
    targetVersionNumber: targetVersion?.version_number ?? 2,
    ...drift,
    modified: enrichedModified,
    removed: enrichedRemoved,
    verifiedChangesCount,
    uncertainMatchesCount,
  };
}

export function inheritDependenciesAcrossVersions({
  baselineRequirements = [],
  newRequirements = [],
  diff = null,
  baselineApprovedEdgeKeys = [],
  baselineExplicitEdges = [],
}) {
  const baseReqs = Array.isArray(baselineRequirements) ? baselineRequirements : [];
  const nextReqs = Array.isArray(newRequirements) ? newRequirements : [];
  const drift = diff ?? detectScopeDrift(baseReqs, nextReqs);
  const baseGraph = buildRequirementDependencyGraph(baseReqs, baselineExplicitEdges, baselineApprovedEdgeKeys);

  // Build oldId -> { newId, uncertainMatch, similarity } mapping without mutating baselineRequirements
  const idMap = new Map();
  for (const item of drift.unchanged ?? []) {
    if (item.before?.id && item.after?.id) {
      idMap.set(item.before.id, { newId: item.after.id, uncertainMatch: false, similarity: item.similarity ?? 1 });
    }
  }
  for (const item of drift.modified ?? []) {
    if (item.before?.id && item.after?.id) {
      idMap.set(item.before.id, {
        newId: item.after.id,
        uncertainMatch: (item.similarity ?? 0) < 0.55,
        similarity: item.similarity ?? 0,
      });
    }
  }

  const inheritedApprovedKeys = [];
  const inheritedExplicitEdges = [];
  const ambiguousEdges = [];
  const droppedBrokenEdges = [];
  const advisoryEdges = [];
  const seenKeys = new Set();

  for (const edge of baseGraph.edges ?? []) {
    const baseFromNode = baseReqs.find((r) => r.id === edge.from);
    const baseToNode = baseReqs.find((r) => r.id === edge.to);
    let fromMatch = idMap.get(edge.from);
    let toMatch = idMap.get(edge.to);

    // Consolidated-clause fallback for approved inferred domain edges (e.g. scope -> budget, scope -> timeline):
    // When v1 had granular scope items and v2 consolidates them into one clause of the same category,
    // match the same-category node in v2 if it shares at least one non-trivial token or is the unique node of that category.
    if ((!fromMatch || !toMatch) && edge.approved && edge.basis === "inferred" && baseFromNode && baseToNode) {
      if (!fromMatch) {
        const sameCatFrom = nextReqs.filter((r) => r.category === baseFromNode.category);
        if (sameCatFrom.length === 1) {
          fromMatch = { newId: sameCatFrom[0].id, uncertainMatch: false, similarity: 0.6 };
        }
      }
      if (!toMatch) {
        const sameCatTo = nextReqs.filter((r) => r.category === baseToNode.category);
        if (sameCatTo.length === 1) {
          toMatch = { newId: sameCatTo[0].id, uncertainMatch: false, similarity: 0.6 };
        }
      }
    }

    if (!fromMatch || !toMatch) {
      droppedBrokenEdges.push({
        from: edge.from,
        to: edge.to,
        reason: "Endpoint removed or unmatched in new version.",
      });
      continue;
    }
    const newFrom = fromMatch.newId;
    const newTo = toMatch.newId;
    if (newFrom === newTo) continue;

    const newKey = `${newFrom}->${newTo}`;
    if (seenKeys.has(newKey)) continue;
    seenKeys.add(newKey);

    const confidentEndpoints = !fromMatch.uncertainMatch && !toMatch.uncertainMatch;
    if (!confidentEndpoints) {
      // Never auto-approve uncertain matches; keep advisory and require human review
      ambiguousEdges.push({
        key: newKey,
        from: newFrom,
        to: newTo,
        previousKey: edge.key,
        basis: "inferred",
        approved: false,
        requiresHumanReview: true,
        reason: `Ambiguously matched across versions (${edge.reason}); human review required before treating as blocker.`,
      });
      continue;
    }

    if (edge.approved) {
      inheritedApprovedKeys.push(newKey);
      if (edge.basis === "explicit") {
        inheritedExplicitEdges.push({
          from: newFrom,
          to: newTo,
          basis: "explicit",
          reason: edge.reason,
        });
      }
    } else {
      advisoryEdges.push({
        key: newKey,
        from: newFrom,
        to: newTo,
        basis: edge.basis,
        approved: false,
        reason: edge.reason,
      });
    }
  }

  // Validate against cycles/invalid edges in the new graph
  const validatedGraph = buildRequirementDependencyGraph(nextReqs, inheritedExplicitEdges, inheritedApprovedKeys);
  const validApprovedEdgeKeys = (validatedGraph.edges ?? [])
    .filter((e) => e.approved)
    .map((e) => e.key);

  return {
    approvedEdgeKeys: [...new Set(validApprovedEdgeKeys)],
    inheritedExplicitEdges,
    ambiguousEdges,
    advisoryEdges,
    droppedBrokenEdges,
    summary: {
      preservedApprovedCount: validApprovedEdgeKeys.length,
      ambiguousCount: ambiguousEdges.length,
      droppedBrokenCount: droppedBrokenEdges.length,
    },
  };
}

export function buildFollowUpVersion({
  baselineRequirements = [],
  newMessage = "",
  extractedRequirements = null,
  approvedEdgeKeys = [],
  explicitEdges = [],
}) {
  const message = String(newMessage ?? "").trim();
  const rawRequirements = Array.isArray(extractedRequirements) && extractedRequirements.length > 0
    ? extractedRequirements
    : extractDeterministicClauses(message).map((clause) => ({
        ...clause,
        status: "unclear",
        why: "Extracted deterministically from updated client request.",
        evidence: clause.detail ? [{ quote: clause.detail, verified: true }] : [],
        verification: {
          supported: false,
          support_level: "partial",
          note: "Deterministic clause extraction; awaiting human or AI verification.",
        },
      }));

  const verifiedRequirements = propagateContradictions(
    rawRequirements.map((req) => {
      const quotes = req.quotes ?? (req.evidence ?? []).map((e) => e.quote).filter(Boolean);
      const classified = classifyVerifiedRequirement({
        message,
        extracted: { ...req, quotes },
        verificationResult: req.verification ?? {
          supported: false,
          support_level: "partial",
          note: "Deterministic clause extraction; awaiting human or AI verification.",
        },
      });
      return {
        ...req,
        status: classified.status,
        evidence: classified.evidence,
        verification: classified.verification,
      };
    }),
  );
  const diff = detectScopeDrift(baselineRequirements, verifiedRequirements);
  const inheritance = inheritDependenciesAcrossVersions({
    baselineRequirements,
    newRequirements: verifiedRequirements,
    diff,
    baselineApprovedEdgeKeys: approvedEdgeKeys,
    baselineExplicitEdges: explicitEdges,
  });

  // Mark ambiguously inherited dependency targets with a non-blocking review note if not already flagged
  const ambiguousIds = new Set(inheritance.ambiguousEdges.flatMap((e) => [e.from, e.to]));
  const finalRequirements = verifiedRequirements.map((req) => {
    if (!ambiguousIds.has(req.id)) return req;
    return {
      ...req,
      status: req.status === "confirmed" ? "needs_review" : req.status,
      why: `${req.why ? `${req.why} ` : ""}Inherited dependency match is uncertain across versions and requires human review.`,
    };
  });

  return {
    requirements: finalRequirements,
    diff: {
      ...diff,
      dependencyInheritance: inheritance.summary,
    },
    approvedEdgeKeys: inheritance.approvedEdgeKeys,
    inheritedExplicitEdges: inheritance.inheritedExplicitEdges,
    dependencyInheritance: inheritance,
  };
}
