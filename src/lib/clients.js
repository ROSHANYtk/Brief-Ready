import { listClientsFn, removeClientFn, saveClientFn } from "@/lib/entity-fns";

export const CONTACT_METHODS = ["Email", "Slack", "WhatsApp", "Call"];

export function emptyClient() {
  return {
    name: "",
    company: "",
    email: "",
    preferred_contact: "Email",
    preferences: "",
  };
}

function stripBuiltIns(record) {
  const { created_date, updated_date, created_by_id, created_by, ...data } = record;
  return data;
}

export async function listClients() {
  return listClientsFn();
}

export async function saveClient(client) {
  return saveClientFn({ data: stripBuiltIns(client) });
}

export async function removeClient(id) {
  return removeClientFn({ data: { id } });
}
