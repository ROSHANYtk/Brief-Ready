const KEY = "briefready.prefs.v1";

export const ACCENTS = [
  { id: "ember", label: "Ember", hue: 24 },
  { id: "acid", label: "Acid", hue: 82 },
  { id: "cyan", label: "Cyan", hue: 190 },
  { id: "violet", label: "Violet", hue: 265 },
  { id: "rose", label: "Rose", hue: 345 },
];

export const EXPORT_FORMATS = [
  { id: "markdown", label: "Markdown", hint: "Headings and lists. Pastes cleanly into Notion or a doc." },
  { id: "text", label: "Plain text", hint: "No markup. Good for email or a chat message." },
  { id: "json", label: "JSON", hint: "Structured data you can feed into another tool." },
];

export const DEFAULT_PREFS = { accent: "ember", exportFormat: "markdown" };

export function readPrefs() {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return { ...DEFAULT_PREFS, ...parsed };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function writePrefs(patch) {
  const next = { ...readPrefs(), ...patch };
  if (typeof window === "undefined") return next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage blocked: keep the choice for this session only */
  }
  window.dispatchEvent(new Event("briefready:prefs"));
  return next;
}

export function applyAccent(id) {
  if (typeof document === "undefined") return;
  const accent = ACCENTS.find((a) => a.id === id) ?? ACCENTS[0];
  document.documentElement.style.setProperty("--primary", `${accent.hue} 100% 52%`);
  document.documentElement.style.setProperty("--ring", `${accent.hue} 100% 52%`);
}

export function exportFormatMeta(id) {
  return EXPORT_FORMATS.find((f) => f.id === id) ?? EXPORT_FORMATS[0];
}