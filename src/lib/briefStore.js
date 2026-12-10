import { getBriefFn, listBriefsFn, removeBriefFn, saveBriefFn } from "@/lib/entity-fns";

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
