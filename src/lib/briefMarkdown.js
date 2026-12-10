import { projectTypeLabel } from "@/lib/projectTypes";

const list = (items) => (items ?? []).map((item) => `- ${item}`).join("\n");

export function briefToMarkdown(brief) {
  const doc = brief.brief ?? {};
  const parts = [
    `# ${projectTypeLabel(brief.project_type)} — project brief`,
    "",
    "## Overview",
    doc.overview ?? "",
    "",
    "## Goals",
    list(doc.goals),
    "",
    "## In scope",
    list(doc.scope_in),
    "",
    "## Out of scope",
    list(doc.scope_out),
    "",
    "## Timeline",
    doc.timeline ?? "",
    "",
    "## Budget",
    doc.budget ?? "",
    "",
    "## Assumptions",
    list(doc.assumptions),
    "",
    "## Success metrics",
    list(doc.success_metrics),
    "",
    "## Deliverables",
    (brief.deliverables ?? []).map((d) => `- [${d.done ? "x" : " "}] ${d.title}`).join("\n"),
    "",
    "## Open questions",
    (brief.questions ?? [])
      .map((q, i) => `${i + 1}. ${q.question}${q.why ? ` (${q.why})` : ""}`)
      .join("\n"),
  ];
  return parts.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function briefToText(brief) {
  const doc = brief.brief ?? {};
  const block = (label, body) => (body ? `${label.toUpperCase()}\n${body}\n` : "");
  const bullets = (items) => (items ?? []).map((item) => `- ${item}`).join("\n");

  return [
    block("Overview", doc.overview),
    block("Goals", bullets(doc.goals)),
    block("In scope", bullets(doc.scope_in)),
    block("Out of scope", bullets(doc.scope_out)),
    block("Timeline", doc.timeline),
    block("Budget", doc.budget),
    block("Assumptions", bullets(doc.assumptions)),
    block("Success metrics", bullets(doc.success_metrics)),
    block("Deliverables", (brief.deliverables ?? []).map((d) => `- [${d.done ? "x" : " "}] ${d.title}`).join("\n")),
    block(
      "Open questions",
      (brief.questions ?? []).map((q, i) => `${i + 1}. ${q.question}${q.why ? ` (${q.why})` : ""}`).join("\n"),
    ),
  ]
    .filter(Boolean)
    .join("\n")
    .trim();
}

export function briefToJson(brief) {
  return JSON.stringify(
    {
      project_type: brief.project_type,
      summary: brief.summary,
      brief: brief.brief ?? {},
      deliverables: brief.deliverables ?? [],
      questions: brief.questions ?? [],
    },
    null,
    2,
  );
}

export function formatBrief(brief, format) {
  if (format === "text") return briefToText(brief);
  if (format === "json") return briefToJson(brief);
  return briefToMarkdown(brief);
}