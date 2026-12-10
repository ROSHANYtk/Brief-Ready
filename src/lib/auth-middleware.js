import { createMiddleware } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";

export const authMiddleware = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const { getSessionUser, parseSessionCookie } = await import("./auth.server.js");
  const token = parseSessionCookie(getRequestHeader("cookie"));
  const user = await getSessionUser(token);
  return next({ context: { user } });
});

export const base44RequestMiddleware = createMiddleware({ type: "request" }).server(async ({ next }) => next());

export const requireUser = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const { assertAuthenticatedFromCookieHeader } = await import("./auth.server.js");
  const user = await assertAuthenticatedFromCookieHeader(getRequestHeader("cookie"));
  return next({ context: { user } });
});

export const requireUserRoute = createMiddleware({ type: "request" }).server(async ({ request, next }) => {
  const { assertAuthenticatedFromCookieHeader } = await import("./auth.server.js");
  const user = await assertAuthenticatedFromCookieHeader(request.headers.get("cookie"));
  return next({ context: { user } });
});
