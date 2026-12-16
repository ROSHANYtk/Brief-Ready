import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { PROJECT_TYPE_VALUES } from "@/lib/projectTypes";
import { REQUIREMENT_STATUSES } from "@/lib/briefVerification";

const BriefRequirementSchema = z.object({
  id: z.string().max(80),
  title: z.string().max(200),
  detail: z.string().max(800),
  status: z.enum(REQUIREMENT_STATUSES),
  category: z.string().max(40),
  why: z.string().max(500).optional(),
  evidence: z
    .array(
      z.object({
        quote: z.string().max(500),
        verified: z.boolean(),
        start: z.number().optional(),
        end: z.number().optional(),
      }),
    )
    .max(10)
    .optional(),
  verification: z
    .object({
      supported: z.boolean(),
      support_level: z.enum(["strong", "partial", "unsupported", "not_applicable"]),
      note: z.string().max(500),
    })
    .optional(),
  contradictsIds: z.array(z.string().max(80)).max(20).optional(),
});

const SuggestionSchema = z.object({
  id: z.string().max(80),
  title: z.string().max(200),
  detail: z.string().max(600),
  category: z.string().max(40).optional(),
  why: z.string().max(400).optional(),
});

const BriefDocSchema = z.object({
  overview: z.string().max(3000),
  goals: z.array(z.string().max(500)).max(15),
  scope_in: z.array(z.string().max(500)).max(20),
  scope_out: z.array(z.string().max(500)).max(20),
  timeline: z.string().max(2000),
  budget: z.string().max(2000),
  assumptions: z.array(z.string().max(500)).max(15),
  success_metrics: z.array(z.string().max(500)).max(15),
});

const DeliverableSchema = z.object({
  id: z.string().max(80),
  title: z.string().max(250),
  note: z.string().max(400).optional(),
  done: z.boolean(),
});

const QuestionSchema = z.object({
  id: z.string().max(80),
  question: z.string().max(400),
  why: z.string().max(400).optional(),
  priority: z.enum(["high", "medium", "low"]),
  asked: z.boolean(),
  category: z.string().max(40).nullable().optional(),
  targetIds: z.array(z.string().max(80)).max(25).optional(),
  covers: z.array(z.string().max(80)).max(25).optional(),
});

const RiskSchema = z.object({
  score: z.number().min(0).max(100),
  level: z.string().max(40),
  label: z.string().max(80).optional(),
  factors: z
    .array(
      z.object({
        label: z.string().max(200),
        points: z.number(),
        impact: z.enum(["high", "medium", "low"]).optional(),
        why: z.string().max(300).optional(),
      }),
    )
    .max(20),
  breakdown: z
    .object({
      baseScore: z.number(),
      addedPoints: z.number(),
      totalScore: z.number(),
      timelineStatus: z.string().max(40).optional(),
      formula: z.string().max(200).optional(),
    })
    .optional(),
  readiness: z
    .object({
      percent: z.number().min(0).max(100),
      confirmed: z.number().min(0),
      unresolved: z.number().min(0),
      total: z.number().min(0),
      status: z.string().max(60),
      blockingCount: z.number().min(0).optional(),
      blockedDownstreamCount: z.number().min(0).optional(),
      explanation: z.string().max(400).optional(),
    })
    .optional(),
});

export const listBriefsFn = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const { listUserBriefs } = await import("./db.server.js");
    return listUserBriefs(context.user.id, 100);
  });

export const getBriefFn = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1).max(120) }))
  .handler(async ({ data, context }) => {
    const { getUserBrief } = await import("./db.server.js");
    return getUserBrief(context.user.id, data.id);
  });

export const saveBriefFn = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().max(120).optional(),
      project_type: z.enum(PROJECT_TYPE_VALUES).optional(),
      client_name: z.string().max(200).optional(),
      client_message: z.string().min(1).max(10000).optional(),
      summary: z.string().max(800).optional(),
      status: z.enum(["draft", "review", "approved"]).optional(),
      requirements: z.array(BriefRequirementSchema).max(25).optional(),
      optional_suggestions: z.array(SuggestionSchema).max(10).optional(),
      risk: RiskSchema.optional(),
      brief: BriefDocSchema.nullable().optional(),
      deliverables: z.array(DeliverableSchema).max(20).optional(),
      questions: z.array(QuestionSchema).max(3).optional(),
      approved_dependency_edges: z.array(z.string().max(200)).max(100).optional(),
      approved_at: z.string().max(60).nullable().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { createUserBrief, updateUserBrief } = await import("./db.server.js");
    const { id, ...payload } = data;
    if (id) {
      const updated = await updateUserBrief(context.user.id, id, payload);
      if (!updated) {
        const err = new Error("Brief not found");
        err.status = 404;
        throw err;
      }
      return updated;
    }
    if (!payload.project_type || !payload.client_message) {
      const err = new Error("project_type and client_message are required");
      err.status = 400;
      throw err;
    }
    return createUserBrief(context.user.id, payload);
  });

export const removeBriefFn = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1).max(120) }))
  .handler(async ({ data, context }) => {
    const { deleteUserBrief } = await import("./db.server.js");
    const deleted = await deleteUserBrief(context.user.id, data.id);
    if (!deleted) {
      const err = new Error("Brief not found");
      err.status = 404;
      throw err;
    }
    return { deleted: true };
  });

export const listBriefVersionsFn = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ briefId: z.string().min(1).max(120) }))
  .handler(async ({ data, context }) => {
    const { listBriefVersions } = await import("./db.server.js");
    const versions = await listBriefVersions(context.user.id, data.briefId);
    if (!versions) {
      const err = new Error("Brief not found");
      err.status = 404;
      throw err;
    }
    return versions;
  });

export const saveBriefVersionFn = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      briefId: z.string().min(1).max(120),
      clientMessage: z.string().trim().min(12).max(10000),
      summary: z.string().max(800).optional(),
      extractedRequirements: z.array(BriefRequirementSchema).max(25).optional(),
      sourceMode: z.enum(["deterministic", "ai_verified"]).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { getUserBrief, saveBriefVersionAtomic } = await import("./db.server.js");
    const { buildFollowUpVersion } = await import("@/lib/dsa/versionIntelligence");
    const { computeRisk } = await import("@/lib/risk");

    const brief = await getUserBrief(context.user.id, data.briefId);
    if (!brief) {
      const err = new Error("Brief not found");
      err.status = 404;
      throw err;
    }

    const built = buildFollowUpVersion({
      baselineRequirements: brief.requirements ?? [],
      newMessage: data.clientMessage,
      extractedRequirements: data.extractedRequirements ?? null,
      approvedEdgeKeys: brief.approved_dependency_edges ?? [],
    });
    const nextRisk = computeRisk(data.clientMessage, built.requirements, {
      approvedEdgeKeys: built.approvedEdgeKeys ?? [],
    });

    const saved = await saveBriefVersionAtomic(context.user.id, data.briefId, {
      versionData: {
        client_message: data.clientMessage,
        summary: data.summary ?? brief.summary ?? "",
        requirements: built.requirements,
        risk: nextRisk,
        diff_summary: built.diff.summary,
        source_mode: data.sourceMode ?? "deterministic",
      },
      briefPatch: {
        client_message: data.clientMessage,
        summary: data.summary ?? brief.summary,
        requirements: built.requirements,
        risk: nextRisk,
        approved_dependency_edges: built.approvedEdgeKeys ?? [],
        status: brief.status === "approved" ? "review" : brief.status,
      },
      auditData: {
        actor_type: "human",
        event_type: "version_saved",
        previous_value: { requirementsCount: (brief.requirements ?? []).length },
        new_value: { diff: built.diff.summary },
        evidence_ref: { quote: data.clientMessage.slice(0, 240) },
        reason: `Saved client request version (+${built.diff.summary.addedCount} added, ~${built.diff.summary.modifiedCount} modified, -${built.diff.summary.removedCount} removed).`,
      },
    });

    return {
      version: saved.version,
      brief: saved.brief,
      diff: built.diff,
      duplicate: Boolean(saved.duplicate),
    };
  });

export const listClarificationResolutionsFn = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ briefId: z.string().min(1).max(120) }))
  .handler(async ({ data, context }) => {
    const { listClarificationResolutions } = await import("./db.server.js");
    const rows = await listClarificationResolutions(context.user.id, data.briefId);
    if (!rows) {
      const err = new Error("Brief not found");
      err.status = 404;
      throw err;
    }
    return rows;
  });

export const recordClarificationAnswerFn = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      briefId: z.string().min(1).max(120),
      questionId: z.string().min(1).max(80),
      questionText: z.string().min(1).max(400),
      clientAnswer: z.string().trim().min(2).max(2000),
      questionCategory: z.string().max(40).nullable().optional(),
      targetIds: z.array(z.string().max(80)).max(25).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { getUserBrief, recordClarificationAnswerAtomic } = await import("./db.server.js");
    const { assessClarificationAnswer } = await import("@/lib/dsa/clarificationResolution");
    const { computeRisk } = await import("@/lib/risk");

    const brief = await getUserBrief(context.user.id, data.briefId);
    if (!brief) {
      const err = new Error("Brief not found");
      err.status = 404;
      throw err;
    }

    const questionObj = {
      id: data.questionId,
      question: data.questionText,
      category: data.questionCategory ?? null,
      targetIds: data.targetIds ?? [],
    };
    const assessment = assessClarificationAnswer({
      question: questionObj,
      answer: data.clientAnswer,
      requirements: brief.requirements ?? [],
      approvedEdgeKeys: brief.approved_dependency_edges ?? [],
    });

    const nextQuestions = (brief.questions ?? []).map((q) =>
      q.id === data.questionId ? { ...q, asked: true } : q,
    );
    const nextRisk = computeRisk(brief.client_message, assessment.updatedRequirements, {
      approvedEdgeKeys: brief.approved_dependency_edges ?? [],
    });

    const saved = await recordClarificationAnswerAtomic(context.user.id, data.briefId, {
      resolutionData: {
        question_id: data.questionId,
        question_text: data.questionText,
        client_answer: data.clientAnswer,
        affected_requirement_ids: assessment.affectedIds,
        reassessment: assessment.reassessments,
      },
      briefPatch: {
        requirements: assessment.updatedRequirements,
        questions: nextQuestions,
        risk: nextRisk,
      },
      auditData: {
        actor_type: "human",
        event_type: "clarification_answered",
        previous_value: { question: data.questionText },
        new_value: {
          answer: data.clientAnswer,
          outcome: assessment.outcome,
          sufficient: assessment.sufficient,
          reassessments: assessment.reassessments,
        },
        evidence_ref: { quote: data.clientAnswer },
        reason: assessment.summary,
      },
    });

    return {
      resolution: saved.resolution,
      brief: saved.brief,
      assessment,
      duplicate: Boolean(saved.duplicate),
    };
  });

export const listAuditEventsFn = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ briefId: z.string().min(1).max(120), limit: z.number().int().min(1).max(500).optional() }))
  .handler(async ({ data, context }) => {
    const { listAuditEvents } = await import("./db.server.js");
    const events = await listAuditEvents(context.user.id, data.briefId, data.limit ?? 200);
    if (!events) {
      const err = new Error("Brief not found");
      err.status = 404;
      throw err;
    }
    return events;
  });

export const appendAuditEventFn = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      briefId: z.string().min(1).max(120),
      actorType: z.enum(["human", "system", "ai_verified"]).optional(),
      eventType: z.enum([
        "requirement_updated",
        "edge_approved",
        "version_saved",
        "clarification_answered",
        "impact_flagged",
        "decision_corrected",
        "brief_approved",
        "brief_reopened",
      ]),
      targetType: z.string().max(80).optional(),
      targetId: z.string().max(120).optional(),
      previousValue: z.any().optional(),
      newValue: z.any().optional(),
      evidenceRef: z.any().optional(),
      reason: z.string().max(600).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { createAuditEvent } = await import("./db.server.js");
    const evt = await createAuditEvent(context.user.id, data.briefId, {
      actor_type: data.actorType ?? "human",
      event_type: data.eventType,
      target_type: data.targetType ?? "",
      target_id: data.targetId ?? "",
      previous_value: data.previousValue,
      new_value: data.newValue,
      evidence_ref: data.evidenceRef,
      reason: data.reason ?? "",
    });
    if (!evt) {
      const err = new Error("Brief not found");
      err.status = 404;
      throw err;
    }
    return evt;
  });

export const correctDecisionFn = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      briefId: z.string().min(1).max(120),
      requirementId: z.string().min(1).max(80),
      newStatus: z.enum(REQUIREMENT_STATUSES),
      reason: z.string().trim().min(3).max(600),
      evidenceQuote: z.string().max(500).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { getUserBrief, correctDecisionAtomic } = await import("./db.server.js");
    const { computeRisk } = await import("@/lib/risk");

    const brief = await getUserBrief(context.user.id, data.briefId);
    if (!brief) {
      const err = new Error("Brief not found");
      err.status = 404;
      throw err;
    }

    const simulatedReqs = (brief.requirements ?? []).map((r) =>
      r.id === data.requirementId ? { ...r, status: data.newStatus } : r,
    );
    const nextRisk = computeRisk(brief.client_message, simulatedReqs, {
      approvedEdgeKeys: brief.approved_dependency_edges ?? [],
    });

    const res = await correctDecisionAtomic(context.user.id, data.briefId, {
      requirementId: data.requirementId,
      newStatus: data.newStatus,
      reason: data.reason,
      evidenceQuote: data.evidenceQuote ?? "",
      nextRisk,
    });
    if (!res) {
      const err = new Error("Requirement not found");
      err.status = 404;
      throw err;
    }
    return res;
  });

export const listClientsFn = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const { listUserClients } = await import("./db.server.js");
    return listUserClients(context.user.id, 100);
  });

export const saveClientFn = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().max(120).optional(),
      name: z.string().trim().min(1).max(160),
      company: z.string().trim().max(160).optional(),
      email: z.string().trim().max(200).optional(),
      preferred_contact: z.enum(["Email", "Slack", "WhatsApp", "Call"]).optional(),
      preferences: z.string().max(1000).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { createUserClient, updateUserClient } = await import("./db.server.js");
    const { id, ...payload } = data;
    if (id) {
      const updated = await updateUserClient(context.user.id, id, payload);
      if (!updated) {
        const err = new Error("Client profile not found");
        err.status = 404;
        throw err;
      }
      return updated;
    }
    return createUserClient(context.user.id, payload);
  });

export const removeClientFn = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1).max(120) }))
  .handler(async ({ data, context }) => {
    const { deleteUserClient } = await import("./db.server.js");
    const deleted = await deleteUserClient(context.user.id, data.id);
    if (!deleted) {
      const err = new Error("Client profile not found");
      err.status = 404;
      throw err;
    }
    return { deleted: true };
  });

export const listTemplatesFn = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const { listUserTemplates } = await import("./db.server.js");
    return listUserTemplates(context.user.id, 100);
  });

export const saveTemplateFn = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().max(120).optional(),
      name: z.string().trim().min(1).max(160),
      project_type: z.enum(PROJECT_TYPE_VALUES),
      note: z.string().max(500).optional(),
      prompts: z.array(z.string().max(400)).max(25).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { createUserTemplate, updateUserTemplate } = await import("./db.server.js");
    const { id, ...payload } = data;
    if (id) {
      const updated = await updateUserTemplate(context.user.id, id, payload);
      if (!updated) {
        const err = new Error("Template not found");
        err.status = 404;
        throw err;
      }
      return updated;
    }
    return createUserTemplate(context.user.id, payload);
  });

export const removeTemplateFn = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1).max(120) }))
  .handler(async ({ data, context }) => {
    const { deleteUserTemplate } = await import("./db.server.js");
    const deleted = await deleteUserTemplate(context.user.id, data.id);
    if (!deleted) {
      const err = new Error("Template not found");
      err.status = 404;
      throw err;
    }
    return { deleted: true };
  });
