import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";

export const getCurrentUser = createServerFn({ method: "GET" }).handler(async () => {
  const {
    buildSessionCookie,
    createAnonymousWorkspaceUser,
    createSession,
    getSessionUser,
    parseSessionCookie,
  } = await import("./auth.server.js");
  const token = parseSessionCookie(getRequestHeader("cookie"));
  let user = await getSessionUser(token);
  if (!user) {
    user = await createAnonymousWorkspaceUser();
    const session = await createSession(user.id);
    setResponseHeader("Set-Cookie", buildSessionCookie(session.token, session.maxAge));
  }
  return { user };
});

export const registerUser = createServerFn({ method: "POST" })
  .validator(
    z.object({
      email: z.string().trim().email().max(200),
      password: z.string().min(8).max(200),
      fullName: z.string().trim().max(120).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { buildSessionCookie, createSession, registerAccount } = await import("./auth.server.js");
    const user = await registerAccount({
      email: data.email,
      password: data.password,
      fullName: data.fullName ?? "",
    });
    const session = await createSession(user.id);
    setResponseHeader("Set-Cookie", buildSessionCookie(session.token, session.maxAge));
    return { user };
  });

export const loginUser = createServerFn({ method: "POST" })
  .validator(
    z.object({
      email: z.string().trim().email().max(200),
      password: z.string().min(1).max(200),
    }),
  )
  .handler(async ({ data }) => {
    const { authenticateAccount, buildSessionCookie, createSession } = await import("./auth.server.js");
    const user = await authenticateAccount({
      email: data.email,
      password: data.password,
    });
    const session = await createSession(user.id);
    setResponseHeader("Set-Cookie", buildSessionCookie(session.token, session.maxAge));
    return { user };
  });

export const logoutUser = createServerFn({ method: "POST" }).handler(async () => {
  const { buildClearSessionCookie, parseSessionCookie, revokeSession } = await import("./auth.server.js");
  const token = parseSessionCookie(getRequestHeader("cookie"));
  if (token) await revokeSession(token);
  setResponseHeader("Set-Cookie", buildClearSessionCookie());
  return { ok: true };
});
