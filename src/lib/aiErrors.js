export const AI_PROVIDERS = ["gemini", "openai"];
export const DEFAULT_AI_PROVIDER = "gemini";

export function providerLabel(provider) {
  return provider === "openai" ? "OpenAI" : "Gemini";
}

export function providerMessages(provider) {
  const name = providerLabel(provider);
  return {
    RATE_LIMIT: `${name} service is busy. Please try again shortly.`,
    INSUFFICIENT_QUOTA:
      provider === "openai"
        ? "OpenAI credits are unavailable. Check your API billing."
        : "Gemini credits or quota are unavailable. Check your Google AI billing.",
    INVALID_KEY: `${name} configuration error. Contact the administrator.`,
    NETWORK_ERROR: `Unable to connect to the ${name} service.`,
    SERVER_ERROR: `${name} service temporarily unavailable.`,
  };
}

// Legacy constant kept for compatibility with existing callers/tests
export const AI_USER_MESSAGES = providerMessages("openai");

export function isRetryableAIMessage(message) {
  const text = String(message ?? "").trim();
  for (const p of AI_PROVIDERS) {
    const msgs = providerMessages(p);
    if (text === msgs.RATE_LIMIT || text === msgs.NETWORK_ERROR || text === msgs.SERVER_ERROR) {
      return true;
    }
  }
  return false;
}

export class AIServiceError extends Error {
  constructor(message, { provider = "gemini", kind, status = 500, retryable = false, errorType = null, errorCode = null } = {}) {
    super(message);
    this.name = "AIServiceError";
    this.provider = provider;
    this.kind = kind;
    this.status = status;
    this.retryable = retryable;
    this.errorType = errorType;
    this.errorCode = errorCode;
  }
}

/**
 * Classifies a provider HTTP error status + JSON error body into a structured
 * error with retryability and a provider-specific user-facing message.
 */
export function classifyProviderHttpError(provider, status, errorBody) {
  const msgs = providerMessages(provider);
  const errObj = errorBody?.error ?? errorBody ?? {};
  const errorType = typeof errObj?.type === "string" ? errObj.type : typeof errObj?.status === "string" ? errObj.status : null;
  const errorCode =
    typeof errObj?.code === "string"
      ? errObj.code
      : typeof errObj?.details?.[0]?.reason === "string"
        ? errObj.details[0].reason
        : null;
  const rawMessage = typeof errObj?.message === "string" ? errObj.message : "";

  if (
    status === 401 ||
    errorCode === "invalid_api_key" ||
    errorCode === "API_KEY_INVALID" ||
    /api key not valid|invalid api key/i.test(rawMessage)
  ) {
    return {
      provider,
      kind: "invalid_key",
      retryable: false,
      status: 401,
      errorType,
      errorCode,
      userMessage: msgs.INVALID_KEY,
    };
  }

  if (status === 403 || status === 404 || errorCode === "model_not_found" || errorType === "NOT_FOUND") {
    return {
      provider,
      kind: "model_access",
      retryable: false,
      status,
      errorType,
      errorCode,
      userMessage: msgs.INVALID_KEY,
    };
  }

  if (status === 429) {
    const isQuota =
      errorCode === "insufficient_quota" ||
      errorCode === "credit_balance_exhausted" ||
      errorType === "insufficient_quota" ||
      errorCode === "billing_hard_limit_reached" ||
      /insufficient_quota|credit_balance_exhausted|exceeded your current quota|no credits remaining|billing|hard limit/i.test(
        rawMessage,
      );

    if (isQuota) {
      return {
        provider,
        kind: "insufficient_quota",
        retryable: false,
        status: 429,
        errorType,
        errorCode,
        userMessage: msgs.INSUFFICIENT_QUOTA,
      };
    }

    return {
      provider,
      kind: "rate_limit",
      retryable: true,
      status: 429,
      errorType,
      errorCode,
      userMessage: msgs.RATE_LIMIT,
    };
  }

  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return {
      provider,
      kind: "server_error",
      retryable: true,
      status,
      errorType,
      errorCode,
      userMessage: msgs.SERVER_ERROR,
    };
  }

  return {
    provider,
    kind: "client_or_unknown",
    retryable: false,
    status,
    errorType,
    errorCode,
    userMessage: msgs.SERVER_ERROR,
  };
}

export function classifyOpenAIHttpError(status, errorBody) {
  return classifyProviderHttpError("openai", status, errorBody);
}

/**
 * Parses Retry-After header (seconds or HTTP date) into milliseconds, capped at maxMs.
 */
export function parseRetryAfterMs(headerValue, maxMs = 15_000) {
  if (!headerValue) return null;
  const trimmed = String(headerValue).trim();
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(maxMs, Math.round(seconds * 1000));
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    const delta = dateMs - Date.now();
    if (delta > 0) return Math.min(maxMs, delta);
  }
  return null;
}

/**
 * Computes exponential backoff with jitter when Retry-After is unavailable.
 */
export function computeBackoffMs(attempt, baseDelayMs = 400, maxDelayMs = 8000, randomFn = Math.random) {
  const exp = baseDelayMs * Math.pow(2, Math.max(0, attempt - 1));
  const jitter = Math.round(randomFn() * baseDelayMs * 0.5);
  return Math.min(maxDelayMs, exp + jitter);
}
