import { listTemplatesFn, removeTemplateFn, saveTemplateFn } from "@/lib/entity-fns";

export const TEMPLATE_PRESETS = {
  website: [
    "What is the one action a visitor should take?",
    "Do you have copy, or should I write it?",
    "Which sections are needed on day one?",
    "Is there an existing logo or brand to follow?",
    "Where is the domain hosted, and who owns it?",
  ],
  web_app: [
    "Who logs in, and what can each role do?",
    "Which tool does this replace today?",
    "What data has to be imported?",
    "Which browsers and devices matter?",
    "What has to work on launch day?",
  ],
  mobile_app: [
    "iOS, Android, or both?",
    "Do users need accounts?",
    "Does it need to work offline?",
    "Are push notifications in scope?",
    "Which devices must be supported?",
  ],
};

export function emptyTemplate(projectType = "website") {
  return {
    name: "",
    project_type: projectType,
    note: "",
    prompts: [...(TEMPLATE_PRESETS[projectType] ?? [])],
  };
}

function stripBuiltIns(record) {
  const { created_date, updated_date, created_by_id, created_by, ...data } = record;
  return data;
}

export async function listTemplates() {
  return listTemplatesFn();
}

export async function saveTemplate(template) {
  return saveTemplateFn({ data: stripBuiltIns(template) });
}

export async function removeTemplate(id) {
  return removeTemplateFn({ data: { id } });
}
