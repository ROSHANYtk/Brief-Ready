const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const normalizeQuotes = (value) => String(value ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
const normalizeWhitespace = (value) => String(value ?? "").replace(/\s+/g, " ").trim();

/**
 * Locates a quote inside the original message, tolerating whitespace and
 * smart-quote differences while preserving exact character offsets.
 */
export function findSpan(message, quote) {
  if (!message || !quote) return null;
  const cleanQuote = normalizeWhitespace(quote);
  if (cleanQuote.length < 3) return null;

  const direct = message.toLowerCase().indexOf(cleanQuote.toLowerCase());
  if (direct !== -1) return [direct, direct + cleanQuote.length];

  const normalizedMessage = normalizeQuotes(message);
  const normalizedQuote = normalizeQuotes(cleanQuote);
  const directNorm = normalizedMessage.toLowerCase().indexOf(normalizedQuote.toLowerCase());
  if (directNorm !== -1) return [directNorm, directNorm + normalizedQuote.length];

  const tokens = normalizedQuote.split(/\s+/).filter(Boolean).map(escape);
  if (!tokens.length) return null;
  const pattern = tokens.join("\\s+");
  const match = new RegExp(pattern, "i").exec(normalizedMessage);
  return match ? [match.index, match.index + match[0].length] : null;
}

/**
 * Matches candidate evidence quotes against the original client message.
 * Deduplicates identical normalized quotes and records exact span offsets.
 */
export function matchEvidenceQuotes(message, quotes) {
  const seen = new Set();
  const results = [];

  for (const raw of Array.isArray(quotes) ? quotes : []) {
    const quote = normalizeWhitespace(raw);
    if (quote.length < 3 || quote.length > 400) continue;
    const key = normalizeQuotes(quote).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const span = findSpan(message, quote);
    if (span) {
      results.push({
        quote: message.slice(span[0], span[1]),
        verified: true,
        start: span[0],
        end: span[1],
      });
    } else {
      results.push({
        quote,
        verified: false,
      });
    }
  }

  return results;
}

export function buildSegments(message, requirements, selectedId) {
  const all = [];
  for (const req of requirements ?? []) {
    for (const item of req.evidence ?? []) {
      if (!item.verified) continue;
      const span =
        typeof item.start === "number" && typeof item.end === "number" && item.end > item.start
          ? [item.start, item.end]
          : findSpan(message, item.quote);
      if (!span) continue;
      all.push({ start: span[0], end: span[1], selected: req.id === selectedId });
    }
  }
  const chosen = all.filter((range) => range.selected);
  const kept = all
    .filter((range) => range.selected || !chosen.some((c) => range.start < c.end && range.end > c.start))
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const out = [];
  let cursor = 0;
  for (const range of kept) {
    const start = Math.max(range.start, cursor);
    if (start >= range.end) continue;
    if (start > cursor) out.push({ text: message.slice(cursor, start) });
    out.push({ text: message.slice(start, range.end), selected: range.selected, highlight: true });
    cursor = range.end;
  }
  if (cursor < message.length) out.push({ text: message.slice(cursor) });
  return out;
}
