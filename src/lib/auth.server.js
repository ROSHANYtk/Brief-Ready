import crypto from "node:crypto";
import { getDb } from "./db.server.js";

export const SESSION_COOKIE_NAME = "briefready_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function toPublicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    full_name: row.full_name,
    role: row.role,
    is_admin: row.role === "admin",
  };
}

export async function registerAccount({ email, password, fullName = "" }) {
  const normalizedEmail = String(email ?? "").trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes("@")) {
    throw new Error("Valid email is required");
  }
  if (typeof password !== "string" || password.length < 8) {
    throw new Error("Password must be at least 8 characters");
  }

  const db = await getDb();
  const existing = await db.first("SELECT id FROM users WHERE email = ?", normalizedEmail);
  if (existing) {
    throw new Error("An account with this email already exists");
  }

  const id = `usr_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const passwordHash = hashPassword(password);
  const cleanName = String(fullName ?? "").trim().slice(0, 120);

  await db.run(
    `INSERT INTO users (id, email, full_name, password_hash, role, created_date)
    VALUES (?, ?, ?, ?, 'user', ?)`,
    id,
    normalizedEmail,
    cleanName,
    passwordHash,
    now,
  );

  const row = await db.first("SELECT id, email, full_name, role FROM users WHERE id = ?", id);
  return toPublicUser(row);
}

export async function createAnonymousWorkspaceUser() {
  const db = await getDb();
  const id = `usr_${crypto.randomUUID()}`;
  const short = id.slice(4, 12);
  const email = `workspace_${short}@local.briefready`;
  const now = new Date().toISOString();
  const passwordHash = hashPassword(crypto.randomBytes(32).toString("hex"));

  await db.run(
    `INSERT INTO users (id, email, full_name, password_hash, role, created_date)
    VALUES (?, ?, 'Workspace', ?, 'user', ?)`,
    id,
    email,
    passwordHash,
    now,
  );

  const row = await db.first("SELECT id, email, full_name, role FROM users WHERE id = ?", id);
  return toPublicUser(row);
}

export async function authenticateAccount({ email, password }) {
  const normalizedEmail = String(email ?? "").trim().toLowerCase();
  if (!normalizedEmail || typeof password !== "string" || !password) {
    throw new Error("Invalid email or password");
  }

  const db = await getDb();
  const row = await db.first("SELECT id, email, full_name, password_hash, role FROM users WHERE email = ?", normalizedEmail);

  if (!row || !verifyPassword(password, row.password_hash)) {
    throw new Error("Invalid email or password");
  }

  return toPublicUser(row);
}

export async function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000);
  const db = await getDb();
  await db.run(
    `INSERT INTO sessions (token_hash, user_id, expires_at, created_date)
    VALUES (?, ?, ?, ?)`,
    tokenHash,
    userId,
    expiresAt.toISOString(),
    now.toISOString(),
  );

  return { token, maxAge: SESSION_TTL_SECONDS };
}

export async function getSessionUser(rawToken) {
  if (!rawToken || typeof rawToken !== "string") return null;
  const tokenHash = hashToken(rawToken);
  const db = await getDb();
  const row = await db.first(
    `SELECT u.id, u.email, u.full_name, u.role, s.expires_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?`,
    tokenHash,
  );

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await db.run("DELETE FROM sessions WHERE token_hash = ?", tokenHash);
    return null;
  }
  return toPublicUser(row);
}

export async function revokeSession(rawToken) {
  if (!rawToken || typeof rawToken !== "string") return;
  const db = await getDb();
  await db.run("DELETE FROM sessions WHERE token_hash = ?", hashToken(rawToken));
}

export function parseSessionCookie(cookieHeader) {
  if (!cookieHeader || typeof cookieHeader !== "string") return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === SESSION_COOKIE_NAME) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function buildSessionCookie(token, maxAge = SESSION_TTL_SECONDS) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function buildClearSessionCookie() {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export async function assertAuthenticatedFromCookieHeader(cookieHeader) {
  const token = parseSessionCookie(cookieHeader);
  const user = await getSessionUser(token);
  if (!user) {
    const err = new Error("Authentication required");
    err.status = 401;
    throw err;
  }
  return user;
}
