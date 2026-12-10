import crypto from "node:crypto";

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    created_date TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_date TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS briefs (
    id TEXT PRIMARY KEY,
    created_by_id TEXT NOT NULL,
    project_type TEXT NOT NULL,
    client_name TEXT NOT NULL DEFAULT '',
    client_message TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'draft',
    requirements_json TEXT NOT NULL DEFAULT '[]',
    optional_suggestions_json TEXT NOT NULL DEFAULT '[]',
    risk_json TEXT NOT NULL DEFAULT '{}',
    brief_json TEXT,
    deliverables_json TEXT NOT NULL DEFAULT '[]',
    questions_json TEXT NOT NULL DEFAULT '[]',
    approved_at TEXT,
    created_date TEXT NOT NULL,
    updated_date TEXT NOT NULL,
    FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS idx_briefs_owner_created ON briefs(created_by_id, created_date DESC)`,
  `CREATE TABLE IF NOT EXISTS client_profiles (
    id TEXT PRIMARY KEY,
    created_by_id TEXT NOT NULL,
    name TEXT NOT NULL,
    company TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    preferred_contact TEXT NOT NULL DEFAULT 'Email',
    preferences TEXT NOT NULL DEFAULT '',
    created_date TEXT NOT NULL,
    updated_date TEXT NOT NULL,
    FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS idx_clients_owner_created ON client_profiles(created_by_id, created_date DESC)`,
  `CREATE TABLE IF NOT EXISTS intake_templates (
    id TEXT PRIMARY KEY,
    created_by_id TEXT NOT NULL,
    name TEXT NOT NULL,
    project_type TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    prompts_json TEXT NOT NULL DEFAULT '[]',
    created_date TEXT NOT NULL,
    updated_date TEXT NOT NULL,
    FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS idx_templates_owner_created ON intake_templates(created_by_id, created_date DESC)`,
];

let sqliteInstance = null;
let sqliteInstancePath = null;
let injectedD1ForTests = null;

function wrapD1(d1) {
  return {
    kind: "d1",
    async first(sql, ...params) {
      return (await d1.prepare(sql).bind(...params).first()) ?? null;
    },
    async all(sql, ...params) {
      const res = await d1.prepare(sql).bind(...params).all();
      return res?.results ?? [];
    },
    async run(sql, ...params) {
      const res = await d1.prepare(sql).bind(...params).run();
      return { changes: res?.meta?.changes ?? 0 };
    },
  };
}

function wrapSqlite(db) {
  return {
    kind: "sqlite",
    async first(sql, ...params) {
      return db.prepare(sql).get(...params) ?? null;
    },
    async all(sql, ...params) {
      return db.prepare(sql).all(...params);
    },
    async run(sql, ...params) {
      const res = db.prepare(sql).run(...params);
      return { changes: res?.changes ?? 0 };
    },
  };
}

async function resolveCloudflareD1() {
  if (injectedD1ForTests) return injectedD1ForTests;
  try {
    const cfWorkers = "cloudflare:workers";
    const mod = await import(/* @vite-ignore */ cfWorkers);
    return mod?.env?.DB ?? null;
  } catch {
    return null;
  }
}

export function setD1DatabaseForTests(d1) {
  injectedD1ForTests = d1;
}

export async function getDb() {
  const d1 = await resolveCloudflareD1();
  if (d1) {
    return wrapD1(d1);
  }

  const fsMod = "node:fs";
  const pathMod = "node:path";
  const sqliteMod = "node:sqlite";
  const fs = await import(/* @vite-ignore */ fsMod);
  const path = await import(/* @vite-ignore */ pathMod);
  const { DatabaseSync } = await import(/* @vite-ignore */ sqliteMod);

  const targetPath = process.env.BRIEFREADY_DB_PATH || path.resolve(process.cwd(), ".data", "briefready.db");
  if (sqliteInstance && sqliteInstancePath === targetPath) {
    return wrapSqlite(sqliteInstance);
  }
  if (sqliteInstance) {
    try {
      sqliteInstance.close();
    } catch {
      /* ignore close errors on rebind */
    }
  }
  if (targetPath !== ":memory:") {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }
  const db = new DatabaseSync(targetPath);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  for (const stmt of SCHEMA_STATEMENTS) {
    db.exec(stmt);
  }

  sqliteInstance = db;
  sqliteInstancePath = targetPath;
  return wrapSqlite(db);
}

export function resetDbForTests() {
  injectedD1ForTests = null;
  if (sqliteInstance) {
    try {
      sqliteInstance.close();
    } catch {
      /* ignore */
    }
    sqliteInstance = null;
    sqliteInstancePath = null;
  }
}

const newId = (prefix) => `${prefix}_${crypto.randomUUID()}`;

function safeJsonParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function assertUserId(userId) {
  if (!userId || typeof userId !== "string") {
    const err = new Error("Authentication required");
    err.status = 401;
    throw err;
  }
}

function hydrateBrief(row) {
  if (!row) return null;
  return {
    id: row.id,
    created_by_id: row.created_by_id,
    project_type: row.project_type,
    client_name: row.client_name,
    client_message: row.client_message,
    summary: row.summary,
    status: row.status,
    requirements: safeJsonParse(row.requirements_json, []),
    optional_suggestions: safeJsonParse(row.optional_suggestions_json, []),
    risk: safeJsonParse(row.risk_json, { score: 0, level: "low", factors: [] }),
    brief: row.brief_json ? safeJsonParse(row.brief_json, null) : null,
    deliverables: safeJsonParse(row.deliverables_json, []),
    questions: safeJsonParse(row.questions_json, []),
    approved_at: row.approved_at || null,
    created_date: row.created_date,
    updated_date: row.updated_date,
  };
}

export async function listUserBriefs(userId, limit = 100) {
  assertUserId(userId);
  const db = await getDb();
  const rows = await db.all(
    "SELECT * FROM briefs WHERE created_by_id = ? ORDER BY created_date DESC LIMIT ?",
    userId,
    Math.max(1, Math.min(200, Number(limit) || 100)),
  );
  return rows.map(hydrateBrief);
}

export async function getUserBrief(userId, briefId) {
  assertUserId(userId);
  const db = await getDb();
  const row = await db.first("SELECT * FROM briefs WHERE id = ? AND created_by_id = ?", briefId, userId);
  return hydrateBrief(row);
}

export async function createUserBrief(userId, data) {
  assertUserId(userId);
  const db = await getDb();
  const id = newId("brief");
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO briefs (
      id, created_by_id, project_type, client_name, client_message, summary, status,
      requirements_json, optional_suggestions_json, risk_json, brief_json,
      deliverables_json, questions_json, approved_at, created_date, updated_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    userId,
    data.project_type,
    data.client_name ?? "",
    data.client_message,
    data.summary ?? "",
    data.status ?? "draft",
    JSON.stringify(data.requirements ?? []),
    JSON.stringify(data.optional_suggestions ?? []),
    JSON.stringify(data.risk ?? { score: 0, level: "low", factors: [] }),
    data.brief ? JSON.stringify(data.brief) : null,
    JSON.stringify(data.deliverables ?? []),
    JSON.stringify(data.questions ?? []),
    data.approved_at ?? null,
    now,
    now,
  );
  return getUserBrief(userId, id);
}

export async function updateUserBrief(userId, briefId, patch) {
  assertUserId(userId);
  const existing = await getUserBrief(userId, briefId);
  if (!existing) return null;

  const next = {
    project_type: patch.project_type ?? existing.project_type,
    client_name: patch.client_name ?? existing.client_name,
    client_message: patch.client_message ?? existing.client_message,
    summary: patch.summary ?? existing.summary,
    status: patch.status ?? existing.status,
    requirements: patch.requirements ?? existing.requirements,
    optional_suggestions: patch.optional_suggestions ?? existing.optional_suggestions,
    risk: patch.risk ?? existing.risk,
    brief: patch.brief !== undefined ? patch.brief : existing.brief,
    deliverables: patch.deliverables ?? existing.deliverables,
    questions: patch.questions ?? existing.questions,
    approved_at: patch.approved_at !== undefined ? patch.approved_at : existing.approved_at,
  };

  const now = new Date().toISOString();
  const db = await getDb();
  await db.run(
    `UPDATE briefs SET
      project_type = ?, client_name = ?, client_message = ?, summary = ?, status = ?,
      requirements_json = ?, optional_suggestions_json = ?, risk_json = ?, brief_json = ?,
      deliverables_json = ?, questions_json = ?, approved_at = ?, updated_date = ?
    WHERE id = ? AND created_by_id = ?`,
    next.project_type,
    next.client_name,
    next.client_message,
    next.summary,
    next.status,
    JSON.stringify(next.requirements ?? []),
    JSON.stringify(next.optional_suggestions ?? []),
    JSON.stringify(next.risk ?? {}),
    next.brief ? JSON.stringify(next.brief) : null,
    JSON.stringify(next.deliverables ?? []),
    JSON.stringify(next.questions ?? []),
    next.approved_at ?? null,
    now,
    briefId,
    userId,
  );
  return getUserBrief(userId, briefId);
}

export async function deleteUserBrief(userId, briefId) {
  assertUserId(userId);
  const db = await getDb();
  const res = await db.run("DELETE FROM briefs WHERE id = ? AND created_by_id = ?", briefId, userId);
  return res.changes > 0;
}

export async function listUserClients(userId, limit = 100) {
  assertUserId(userId);
  const db = await getDb();
  return db.all(
    "SELECT * FROM client_profiles WHERE created_by_id = ? ORDER BY created_date DESC LIMIT ?",
    userId,
    Math.max(1, Math.min(200, Number(limit) || 100)),
  );
}

export async function getUserClient(userId, clientId) {
  assertUserId(userId);
  const db = await getDb();
  return db.first("SELECT * FROM client_profiles WHERE id = ? AND created_by_id = ?", clientId, userId);
}

export async function createUserClient(userId, data) {
  assertUserId(userId);
  const db = await getDb();
  const id = newId("client");
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO client_profiles (id, created_by_id, name, company, email, preferred_contact, preferences, created_date, updated_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    userId,
    data.name,
    data.company ?? "",
    data.email ?? "",
    data.preferred_contact ?? "Email",
    data.preferences ?? "",
    now,
    now,
  );
  return getUserClient(userId, id);
}

export async function updateUserClient(userId, clientId, patch) {
  assertUserId(userId);
  const existing = await getUserClient(userId, clientId);
  if (!existing) return null;
  const now = new Date().toISOString();
  const db = await getDb();
  await db.run(
    `UPDATE client_profiles SET name = ?, company = ?, email = ?, preferred_contact = ?, preferences = ?, updated_date = ?
    WHERE id = ? AND created_by_id = ?`,
    patch.name ?? existing.name,
    patch.company ?? existing.company,
    patch.email ?? existing.email,
    patch.preferred_contact ?? existing.preferred_contact,
    patch.preferences ?? existing.preferences,
    now,
    clientId,
    userId,
  );
  return getUserClient(userId, clientId);
}

export async function deleteUserClient(userId, clientId) {
  assertUserId(userId);
  const db = await getDb();
  const res = await db.run("DELETE FROM client_profiles WHERE id = ? AND created_by_id = ?", clientId, userId);
  return res.changes > 0;
}

function hydrateTemplate(row) {
  if (!row) return null;
  return {
    id: row.id,
    created_by_id: row.created_by_id,
    name: row.name,
    project_type: row.project_type,
    note: row.note,
    prompts: safeJsonParse(row.prompts_json, []),
    created_date: row.created_date,
    updated_date: row.updated_date,
  };
}

export async function listUserTemplates(userId, limit = 100) {
  assertUserId(userId);
  const db = await getDb();
  const rows = await db.all(
    "SELECT * FROM intake_templates WHERE created_by_id = ? ORDER BY created_date DESC LIMIT ?",
    userId,
    Math.max(1, Math.min(200, Number(limit) || 100)),
  );
  return rows.map(hydrateTemplate);
}

export async function getUserTemplate(userId, templateId) {
  assertUserId(userId);
  const db = await getDb();
  return hydrateTemplate(
    await db.first("SELECT * FROM intake_templates WHERE id = ? AND created_by_id = ?", templateId, userId),
  );
}

export async function createUserTemplate(userId, data) {
  assertUserId(userId);
  const db = await getDb();
  const id = newId("tpl");
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO intake_templates (id, created_by_id, name, project_type, note, prompts_json, created_date, updated_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    userId,
    data.name,
    data.project_type,
    data.note ?? "",
    JSON.stringify(data.prompts ?? []),
    now,
    now,
  );
  return getUserTemplate(userId, id);
}

export async function updateUserTemplate(userId, templateId, patch) {
  assertUserId(userId);
  const existing = await getUserTemplate(userId, templateId);
  if (!existing) return null;
  const now = new Date().toISOString();
  const db = await getDb();
  await db.run(
    `UPDATE intake_templates SET name = ?, project_type = ?, note = ?, prompts_json = ?, updated_date = ?
    WHERE id = ? AND created_by_id = ?`,
    patch.name ?? existing.name,
    patch.project_type ?? existing.project_type,
    patch.note ?? existing.note,
    JSON.stringify(patch.prompts ?? existing.prompts),
    now,
    templateId,
    userId,
  );
  return getUserTemplate(userId, templateId);
}

export async function deleteUserTemplate(userId, templateId) {
  assertUserId(userId);
  const db = await getDb();
  const res = await db.run("DELETE FROM intake_templates WHERE id = ? AND created_by_id = ?", templateId, userId);
  return res.changes > 0;
}
