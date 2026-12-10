// Helpers for carrying the visitor's intended destination through the auth flow.
// A login gate sends visitors to /login?returnTo=<href>; the platform uses ?from_url=.
// Always validate the URL before redirecting to prevent open-redirect attacks.

/**
 * Reads ?returnTo= and ?from_url= from the current location search, validates that
 * the URL is same-origin, and returns it; falls back to `fallback` (default "/").
 */
export function safeReturnTo(fallback = "/") {
  if (typeof window === "undefined") return fallback;
  const params = new URLSearchParams(window.location.search);
  const candidate = params.get("returnTo") || params.get("from_url");
  if (!candidate) return fallback;
  try {
    const url = new URL(candidate, window.location.origin);
    // Same-origin check: protocol + host must match.
    if (url.origin !== window.location.origin) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}

/**
 * Returns a search params object for use in TanStack Router's `search` prop,
 * carrying the returnTo value so auth page links pass it through.
 * Parts.jsx calls: search={returnToSearch(returnTo)}
 */
export function returnToSearch(returnTo) {
  if (!returnTo || returnTo === "/") return {};
  return { returnTo };
}
