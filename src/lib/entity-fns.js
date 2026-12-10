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
