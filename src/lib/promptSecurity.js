const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|rules|prompts?)/i,
  /disregard\s+(all\s+)?(previous|prior|above)\s+(instructions|rules|prompts?)/i,
  /you\s+are\s+now\s+(in\s+)?(developer|admin|system|jailbreak)\s+mode/i,
  /\bsystem\s*prompt\b/i,
  /<<<\s*MESSAGE|MESSAGE\s*>>>/i,
  /<\|im_start\|>|<\|im_end\|>|<\|endoftext\|>/i,
];

/**
 * Strips dangerous control characters and neutralizes prompt delimiter tokens
 * from untrusted client messages before embedding them in an LLM user prompt.
 */
export function sanitizeUntrustedText(raw) {
  let text = String(raw ?? "");
  // Remove NUL and non-printable ASCII control chars except \t, \n, \r.
  let cleaned = "";
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)) {
      cleaned += text[i];
    }
  }
  text = cleaned
    .replace(/<<<\s*MESSAGE/gi, "[redacted-delimiter]")
    .replace(/MESSAGE\s*>>>/gi, "[redacted-delimiter]")
    .replace(/\[\[\[UNTRUSTED_CLIENT_MESSAGE_(START|END)\]\]\]/gi, "[redacted-delimiter]")
    .replace(/<\|[^|]{1,32}\|>/g, "[redacted-token]");

  return text.trim();
}

/**
 * Returns true if the untrusted message contains common prompt-injection phrases.
 * Used for security telemetry / flagging; the message is still treated as untrusted data.
 */
export function hasPromptInjectionSignals(text) {
  const sample = String(text ?? "");
  return INJECTION_PATTERNS.some((pattern) => pattern.test(sample));
}

/**
 * Wraps untrusted client text in explicit data-only delimiters.
 */
export function wrapUntrustedClientMessage(raw) {
  const sanitized = sanitizeUntrustedText(raw);
  return `[[[UNTRUSTED_CLIENT_MESSAGE_START]]]\n${sanitized}\n[[[UNTRUSTED_CLIENT_MESSAGE_END]]]`;
}
