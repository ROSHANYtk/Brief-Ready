import {
  appendAuditEventFn,
  correctDecisionFn,
  getBriefFn,
  listAuditEventsFn,
  listBriefsFn,
  listBriefVersionsFn,
  listClarificationResolutionsFn,
  recordClarificationAnswerFn,
  removeBriefFn,
  saveBriefFn,
  saveBriefVersionFn,
} from "@/lib/entity-fns";

function stripBuiltIns(record) {
  const { created_date, updated_date, created_by_id, created_by, ...data } = record;
  return data;
}

export async function listBriefs() {
  return listBriefsFn();
}

export async function getBrief(id) {
  try {
    return await getBriefFn({ data: { id } });
  } catch (error) {
    if (error?.status === 404) return null;
    throw error;
  }
}

export async function saveBrief(brief) {
  return saveBriefFn({ data: stripBuiltIns(brief) });
}

export async function removeBrief(id) {
  return removeBriefFn({ data: { id } });
}

export async function listBriefVersions(briefId) {
  return listBriefVersionsFn({ data: { briefId } });
}

export async function saveBriefVersion(payload) {
  return saveBriefVersionFn({ data: payload });
}

export async function listClarificationResolutions(briefId) {
  return listClarificationResolutionsFn({ data: { briefId } });
}

export async function recordClarificationAnswer(payload) {
  return recordClarificationAnswerFn({ data: payload });
}

export async function listAuditEvents(briefId, limit = 200) {
  return listAuditEventsFn({ data: { briefId, limit } });
}

export async function appendAuditEvent(payload) {
  return appendAuditEventFn({ data: payload });
}

export async function correctDecision(payload) {
  return correctDecisionFn({ data: payload });
}
