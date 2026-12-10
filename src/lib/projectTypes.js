export const PROJECT_TYPES = [
  { value: "website", label: "Landing page", hint: "First-product site, waitlist or marketing page" },
  { value: "web_app", label: "Web app", hint: "Product, dashboard or client portal" },
  { value: "mobile_app", label: "Mobile app", hint: "iOS or Android build" },
];

export const PROJECT_TYPE_VALUES = PROJECT_TYPES.map((t) => t.value);

export function projectTypeLabel(value) {
  return PROJECT_TYPES.find((t) => t.value === value)?.label ?? "Project";
}