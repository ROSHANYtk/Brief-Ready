import { detectScopeDrift, extractDeterministicClauses } from "./scopeDrift.js";
import { classifyVerifiedRequirement, propagateContradictions } from "../briefVerification.js";

/**
 * Client Request Version Intelligence
 *
 * Compares successive client request versions and verifies extracted
 * requirements against the new client message without fabricating evidence.
 */

export function compareBriefVersions(baseVersion, targetVersion) {
  const baseReqs = Array.isArray(baseVersion?.requirements) ? baseVersion.requirements : [];
  const targetReqs = Array.isArray(targetVersion?.requirements) ? targetVersion.requirements : [];
  const drift = detectScopeDrift(baseReqs, targetReqs);

  return {
    baseVersionNumber: baseVersion?.version_number ?? 1,
    targetVersionNumber: targetVersion?.version_number ?? 2,
    ...drift,
  };
}

export function buildFollowUpVersion({
  baselineRequirements = [],
  newMessage = "",
  extractedRequirements = null,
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

  return {
    requirements: verifiedRequirements,
    diff,
  };
}
