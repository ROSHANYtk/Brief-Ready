/* global process, Response, setTimeout */
import test from "node:test";
import assert from "node:assert/strict";
import { AI_USER_MESSAGES, isRetryableAIMessage, parseRetryAfterMs, providerMessages } from "../src/lib/aiErrors.js";
import { callGeminiWithSchema, callOpenAIWithSchema, runAnalysisPipeline } from "../src/lib/server-fns.js";

const okValidator = { safeParse: (d) => ({ success: true, data: d }) };
const baseArgs = { systemPrompt: "sys", userPrompt: "usr", schema: {}, zodValidator: okValidator };

test("AI Error Handling: 429 rate limit retries up to 3 attempts and respects Retry-After", async () => {
  const prevKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = "sk-test-key";
  try {
    let calls = 0;
    const sleeps = [];
    await assert.rejects(
      () =>
        callOpenAIWithSchema({
          ...baseArgs,
          sleepImpl: async (ms) => sleeps.push(ms),
          fetchImpl: async () => {
            calls += 1;
            return new Response(
              JSON.stringify({ error: { message: "Rate limit reached for requests", type: "requests", code: "rate_limit_exceeded" } }),
              { status: 429, headers: { "retry-after": "2" } },
            );
          },
        }),
      (err) => err.message === AI_USER_MESSAGES.RATE_LIMIT && err.retryable === true,
    );
    assert.equal(calls, 3);
    assert.deepEqual(sleeps, [2000, 2000]);
    assert.equal(isRetryableAIMessage(AI_USER_MESSAGES.RATE_LIMIT), true);
  } finally {
    if (prevKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = prevKey;
  }
});

test("AI Error Handling: 429 insufficient_quota does NOT retry and shows billing message", async () => {
  const prevKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = "sk-test-key";
  try {
    let calls = 0;
    await assert.rejects(
      () =>
        callOpenAIWithSchema({
          ...baseArgs,
          sleepImpl: async () => {},
          fetchImpl: async () => {
            calls += 1;
            return new Response(
              JSON.stringify({
                error: {
                  message: "You exceeded your current quota, please check your plan and billing details.",
                  type: "insufficient_quota",
                  code: "insufficient_quota",
                },
              }),
              { status: 429 },
            );
          },
        }),
      (err) => err.message === AI_USER_MESSAGES.INSUFFICIENT_QUOTA && err.retryable === false,
    );
    assert.equal(calls, 1);
    assert.equal(isRetryableAIMessage(AI_USER_MESSAGES.INSUFFICIENT_QUOTA), false);
  } finally {
    if (prevKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = prevKey;
  }
});

test("AI Error Handling: 401 invalid key and 403/404 model access do NOT retry", async () => {
  const prevKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = "sk-invalid";
  try {
    for (const status of [401, 403, 404]) {
      let calls = 0;
      await assert.rejects(
        () =>
          callOpenAIWithSchema({
            ...baseArgs,
            sleepImpl: async () => {},
            fetchImpl: async () => {
              calls += 1;
              return new Response(JSON.stringify({ error: { message: "bad key or model", code: "invalid_api_key" } }), {
                status,
              });
            },
          }),
        (err) => err.message === AI_USER_MESSAGES.INVALID_KEY && err.retryable === false,
      );
      assert.equal(calls, 1);
    }
    assert.equal(isRetryableAIMessage(AI_USER_MESSAGES.INVALID_KEY), false);
  } finally {
    if (prevKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = prevKey;
  }
});

test("AI Error Handling: 500, 503, network timeout, and successful retry on attempt 3", async () => {
  const prevKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = "sk-test-key";
  try {
    // 503 fails after 3 attempts
    let calls503 = 0;
    await assert.rejects(
      () =>
        callOpenAIWithSchema({
          ...baseArgs,
          sleepImpl: async () => {},
          fetchImpl: async () => {
            calls503 += 1;
            return new Response("service unavailable", { status: 503 });
          },
        }),
      (err) => err.message === AI_USER_MESSAGES.SERVER_ERROR && err.retryable === true,
    );
    assert.equal(calls503, 3);

    // Timeout retries 3 times
    let timeoutCalls = 0;
    await assert.rejects(
      () =>
        callOpenAIWithSchema({
          ...baseArgs,
          sleepImpl: async () => {},
          fetchImpl: async () => {
            timeoutCalls += 1;
            const err = new Error("aborted");
            err.name = "TimeoutError";
            throw err;
          },
        }),
      (err) => err.message === AI_USER_MESSAGES.SERVER_ERROR && err.retryable === true,
    );
    assert.equal(timeoutCalls, 3);

    // Successful retry: 429 -> 503 -> 200
    let retryCalls = 0;
    const result = await callOpenAIWithSchema({
      ...baseArgs,
      sleepImpl: async () => {},
      fetchImpl: async () => {
        retryCalls += 1;
        if (retryCalls === 1) {
          return new Response(JSON.stringify({ error: { code: "rate_limit_exceeded" } }), {
            status: 429,
            headers: { "retry-after": "1" },
          });
        }
        if (retryCalls === 2) {
          return new Response("bad gateway", { status: 503 });
        }
        return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ ok: true }) } }] }), {
          status: 200,
        });
      },
    });
    assert.equal(retryCalls, 3);
    assert.deepEqual(result, { ok: true });
    assert.equal(parseRetryAfterMs("3"), 3000);
  } finally {
    if (prevKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = prevKey;
  }
});

test("Duplicate request deduplication: concurrent identical analyze requests share one AI pipeline execution", async () => {
  const prevKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = "sk-test-key";
  try {
    let fetchCount = 0;
    const msg = "We need a B2B web app dashboard for our finance team before demo day in 5 weeks.";
    const mockFetch = async () => {
      fetchCount += 1;
      await new Promise((r) => setTimeout(r, 15));
      if (fetchCount === 1) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    summary: "Finance dashboard MVP.",
                    requirements: [
                      {
                        title: "Launch before demo day in 5 weeks",
                        detail: "Ship before demo day.",
                        status: "confirmed",
                        category: "timeline",
                        why: "Deadline.",
                        quotes: ["before demo day in 5 weeks"],
                      },
                    ],
                    optional_suggestions: [],
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  results: [
                    {
                      index: 0,
                      supported: true,
                      support_level: "strong",
                      recommended_status: "confirmed",
                      note: "Confirmed.",
                    },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200 },
      );
    };

    const [res1, res2] = await Promise.all([
      runAnalysisPipeline({ message: msg, projectType: "web_app", provider: "openai", userId: "usr_dedupe", fetchImpl: mockFetch }),
      runAnalysisPipeline({ message: msg, projectType: "web_app", provider: "openai", userId: "usr_dedupe", fetchImpl: mockFetch }),
    ]);

    // Only 2 OpenAI calls total (1 extraction + 1 verification), not 4
    assert.equal(fetchCount, 2);
    assert.deepEqual(res1, res2);
  } finally {
    if (prevKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = prevKey;
  }
});

test("Gemini primary provider: handles Gemini structured JSON, rate limits, quota, and invalid key errors", async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "AIza-test-key";
  const geminiMsgs = providerMessages("gemini");
  try {
    // Success
    const ok = await callGeminiWithSchema({
      ...baseArgs,
      sleepImpl: async () => {},
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ status: "ok" }) }] } }] }),
          { status: 200 },
        ),
    });
    assert.deepEqual(ok, { status: "ok" });

    // 429 rate limit -> retries 3 times, Gemini-specific message
    let rateCalls = 0;
    await assert.rejects(
      () =>
        callGeminiWithSchema({
          ...baseArgs,
          sleepImpl: async () => {},
          fetchImpl: async () => {
            rateCalls += 1;
            return new Response(
              JSON.stringify({ error: { status: "RESOURCE_EXHAUSTED", message: "Rate limit exceeded" } }),
              { status: 429 },
            );
          },
        }),
      (err) => err.message === geminiMsgs.RATE_LIMIT && err.retryable === true,
    );
    assert.equal(rateCalls, 3);

    // 400/401 API_KEY_INVALID -> no retry, Gemini-specific config message
    let keyCalls = 0;
    await assert.rejects(
      () =>
        callGeminiWithSchema({
          ...baseArgs,
          sleepImpl: async () => {},
          fetchImpl: async () => {
            keyCalls += 1;
            return new Response(
              JSON.stringify({ error: { status: "INVALID_ARGUMENT", message: "API key not valid", details: [{ reason: "API_KEY_INVALID" }] } }),
              { status: 400 },
            );
          },
        }),
      (err) => err.message === geminiMsgs.INVALID_KEY && err.retryable === false,
    );
    assert.equal(keyCalls, 1);

    // 503 high demand on primary gemini-3.5-flash-lite -> rotates to gemini-3.1-flash-lite on attempt 2
    const seenUrls = [];
    const rotated = await callGeminiWithSchema({
      ...baseArgs,
      sleepImpl: async () => {},
      fetchImpl: async (url) => {
        seenUrls.push(String(url));
        if (seenUrls.length === 1) {
          return new Response(
            JSON.stringify({ error: { code: 503, status: "UNAVAILABLE", message: "High demand" } }),
            { status: 503 },
          );
        }
        return new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ status: "recovered" }) }] } }] }),
          { status: 200 },
        );
      },
    });
    assert.deepEqual(rotated, { status: "recovered" });
    assert.equal(seenUrls[0].includes("gemini-3.5-flash-lite"), true);
    assert.equal(seenUrls[1].includes("gemini-3.1-flash-lite"), true);
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});
