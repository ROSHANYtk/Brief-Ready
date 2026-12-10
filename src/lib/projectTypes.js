export const PROJECT_TYPES = [
  { value: "website", label: "Landing page", hint: "First-product site, waitlist or marketing page", accentColor: "#ff6b35" },
  { value: "web_app", label: "Web app", hint: "Product, dashboard or client portal", accentColor: "#06b6d4" },
  { value: "mobile_app", label: "Mobile app", hint: "iOS or Android build", accentColor: "#a855f7" },
];

export const PROJECT_TYPE_VALUES = PROJECT_TYPES.map((t) => t.value);

export function projectTypeLabel(value) {
  return PROJECT_TYPES.find((t) => t.value === value)?.label ?? "Project";
}

export function getProjectAccent(value) {
  return PROJECT_TYPES.find((t) => t.value === value)?.accentColor ?? "#ff6b35";
}