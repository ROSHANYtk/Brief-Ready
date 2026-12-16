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
    approved_dependency_edges_json TEXT NOT NULL DEFAULT '[]',
    approved_at TEXT,
    created_date TEXT NOT NULL,
    updated_date TEXT NOT NULL,
    FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS idx_briefs_owner_created ON briefs(created_by_id, created_date DESC)`,
  `CREATE TABLE IF NOT EXISTS brief_versions (
    id TEXT PRIMARY KEY,
    brief_id TEXT NOT NULL,
    created_by_id TEXT NOT NULL,
    version_number INTEGER NOT NULL,
    client_message TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    requirements_json TEXT NOT NULL DEFAULT '[]',
    risk_json TEXT NOT NULL DEFAULT '{}',
    diff_summary_json TEXT NOT NULL DEFAULT '{}',
    source_mode TEXT NOT NULL DEFAULT 'initial',
    created_date TEXT NOT NULL,
    FOREIGN KEY (brief_id) REFERENCES briefs(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS idx_brief_versions_brief_owner ON brief_versions(brief_id, created_by_id, version_number DESC)`,
  `CREATE TABLE IF NOT EXISTS clarification_resolutions (
    id TEXT PRIMARY KEY,
    brief_id TEXT NOT NULL,
    created_by_id TEXT NOT NULL,
    question_id TEXT NOT NULL,
    question_text TEXT NOT NULL,
    client_answer TEXT NOT NULL,
    affected_requirement_ids_json TEXT NOT NULL DEFAULT '[]',
    reassessment_json TEXT NOT NULL DEFAULT '[]',
    created_date TEXT NOT NULL,
    FOREIGN KEY (brief_id) REFERENCES briefs(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS idx_clarification_resolutions_brief_owner ON clarification_resolutions(brief_id, created_by_id, created_date DESC)`,
  `CREATE TABLE IF NOT EXISTS audit_events (
    id TEXT PRIMARY KEY,
    brief_id TEXT NOT NULL,
    created_by_id TEXT NOT NULL,
    actor_type TEXT NOT NULL DEFAULT 'human',
    event_type TEXT NOT NULL,
    target_type TEXT NOT NULL DEFAULT '',
    target_id TEXT NOT NULL DEFAULT '',
    previous_value_json TEXT,
    new_value_json TEXT,
    evidence_ref_json TEXT,
    reason TEXT NOT NULL DEFAULT '',
    created_date TEXT NOT NULL,
    FOREIGN KEY (brief_id) REFERENCES briefs(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS idx_audit_events_brief_owner ON audit_events(brief_id, created_by_id, created_date DESC)`,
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
    async batch(statements) {
      if (typeof d1.batch === "function") {
        const prepared = statements.map((s) => d1.prepare(s.sql).bind(...(s.params ?? [])));
        return d1.batch(prepared);
      }
      for (const s of statements) {
        await d1.prepare(s.sql).bind(...(s.params ?? [])).run();
      }
      return [];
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
    async batch(statements) {
      db.exec("BEGIN IMMEDIATE;");
      try {
        for (const s of statements) {
          db.prepare(s.sql).run(...(s.params ?? []));
        }
        db.exec("COMMIT;");
      } catch (err) {
        try {
          db.exec("ROLLBACK;");
        } catch {
          /* ignore rollback error */
        }
        throw err;
      }
      return [];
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
  const briefCols = db.prepare("PRAGMA table_info(briefs)").all().map((c) => c.name);
  if (!briefCols.includes("approved_dependency_edges_json")) {
    db.exec("ALTER TABLE briefs ADD COLUMN approved_dependency_edges_json TEXT NOT NULL DEFAULT '[]'");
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
    approved_dependency_edges: safeJsonParse(row.approved_dependency_edges_json, []),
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
      deliverables_json, questions_json, approved_dependency_edges_json, approved_at, created_date, updated_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
    JSON.stringify(data.approved_dependency_edges ?? []),
    data.approved_at ?? null,
    now,
    now,
  );
  const created = await getUserBrief(userId, id);
  await ensureInitialBriefVersion(userId, created);
  return created;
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
    approved_dependency_edges: patch.approved_dependency_edges ?? existing.approved_dependency_edges ?? [],
    approved_at: patch.approved_at !== undefined ? patch.approved_at : existing.approved_at,
  };

  const now = new Date().toISOString();
  const db = await getDb();
  await db.run(
    `UPDATE briefs SET
      project_type = ?, client_name = ?, client_message = ?, summary = ?, status = ?,
      requirements_json = ?, optional_suggestions_json = ?, risk_json = ?, brief_json = ?,
      deliverables_json = ?, questions_json = ?, approved_dependency_edges_json = ?, approved_at = ?, updated_date = ?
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
    JSON.stringify(next.approved_dependency_edges ?? []),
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

function hydrateBriefVersion(row) {
  if (!row) return null;
  return {
    id: row.id,
    brief_id: row.brief_id,
    created_by_id: row.created_by_id,
    version_number: Number(row.version_number) || 1,
    client_message: row.client_message,
    summary: row.summary || "",
    requirements: safeJsonParse(row.requirements_json, []),
    risk: safeJsonParse(row.risk_json, { score: 0, level: "low", factors: [] }),
    diff_summary: safeJsonParse(row.diff_summary_json, {}),
    source_mode: row.source_mode || "initial",
    created_date: row.created_date,
  };
}

function hydrateResolution(row) {
  if (!row) return null;
  return {
    id: row.id,
    brief_id: row.brief_id,
    created_by_id: row.created_by_id,
    question_id: row.question_id,
    question_text: row.question_text,
    client_answer: row.client_answer,
    affected_requirement_ids: safeJsonParse(row.affected_requirement_ids_json, []),
    reassessment: safeJsonParse(row.reassessment_json, []),
    created_date: row.created_date,
  };
}

function hydrateAuditEvent(row) {
  if (!row) return null;
  return {
    id: row.id,
    brief_id: row.brief_id,
    created_by_id: row.created_by_id,
    actor_type: row.actor_type || "human",
    event_type: row.event_type,
    target_type: row.target_type || "",
    target_id: row.target_id || "",
    previous_value: row.previous_value_json ? safeJsonParse(row.previous_value_json, null) : null,
    new_value: row.new_value_json ? safeJsonParse(row.new_value_json, null) : null,
    evidence_ref: row.evidence_ref_json ? safeJsonParse(row.evidence_ref_json, null) : null,
    reason: row.reason || "",
    created_date: row.created_date,
  };
}

export async function ensureInitialBriefVersion(userId, brief) {
  assertUserId(userId);
  if (!brief?.id) return null;
  const db = await getDb();
  const existing = await db.first(
    "SELECT id FROM brief_versions WHERE brief_id = ? AND created_by_id = ? LIMIT 1",
    brief.id,
    userId,
  );
  if (existing) return null;

  const id = newId("ver");
  const now = brief.created_date || new Date().toISOString();
  await db.run(
    `INSERT INTO brief_versions (
      id, brief_id, created_by_id, version_number, client_message, summary,
      requirements_json, risk_json, diff_summary_json, source_mode, created_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    brief.id,
    userId,
    1,
    brief.client_message || "",
    brief.summary || "",
    JSON.stringify(brief.requirements ?? []),
    JSON.stringify(brief.risk ?? {}),
    JSON.stringify({}),
    "initial",
    now,
  );
  return id;
}

export async function listBriefVersions(userId, briefId) {
  assertUserId(userId);
  const brief = await getUserBrief(userId, briefId);
  if (!brief) return null;
  await ensureInitialBriefVersion(userId, brief);
  const db = await getDb();
  const rows = await db.all(
    "SELECT * FROM brief_versions WHERE brief_id = ? AND created_by_id = ? ORDER BY version_number DESC",
    briefId,
    userId,
  );
  return rows.map(hydrateBriefVersion);
}

export async function createBriefVersion(userId, briefId, data) {
  assertUserId(userId);
  const brief = await getUserBrief(userId, briefId);
  if (!brief) return null;
  await ensureInitialBriefVersion(userId, brief);

  const db = await getDb();
  const latest = await db.first(
    "SELECT MAX(version_number) AS max_ver FROM brief_versions WHERE brief_id = ? AND created_by_id = ?",
    briefId,
    userId,
  );
  const nextVersion = (Number(latest?.max_ver) || 1) + 1;
  const id = newId("ver");
  const now = new Date().toISOString();

  await db.run(
    `INSERT INTO brief_versions (
      id, brief_id, created_by_id, version_number, client_message, summary,
      requirements_json, risk_json, diff_summary_json, source_mode, created_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    briefId,
    userId,
    nextVersion,
    data.client_message,
    data.summary ?? "",
    JSON.stringify(data.requirements ?? []),
    JSON.stringify(data.risk ?? {}),
    JSON.stringify(data.diff_summary ?? {}),
    data.source_mode ?? "deterministic",
    now,
  );
  const row = await db.first(
    "SELECT * FROM brief_versions WHERE id = ? AND created_by_id = ?",
    id,
    userId,
  );
  return hydrateBriefVersion(row);
}

export async function listClarificationResolutions(userId, briefId) {
  assertUserId(userId);
  const brief = await getUserBrief(userId, briefId);
  if (!brief) return null;
  const db = await getDb();
  const rows = await db.all(
    "SELECT * FROM clarification_resolutions WHERE brief_id = ? AND created_by_id = ? ORDER BY created_date DESC",
    briefId,
    userId,
  );
  return rows.map(hydrateResolution);
}

export async function createClarificationResolution(userId, briefId, data) {
  assertUserId(userId);
  const brief = await getUserBrief(userId, briefId);
  if (!brief) return null;
  const db = await getDb();
  const id = newId("res");
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO clarification_resolutions (
      id, brief_id, created_by_id, question_id, question_text, client_answer,
      affected_requirement_ids_json, reassessment_json, created_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    briefId,
    userId,
    data.question_id,
    data.question_text,
    data.client_answer,
    JSON.stringify(data.affected_requirement_ids ?? []),
    JSON.stringify(data.reassessment ?? []),
    now,
  );
  const row = await db.first(
    "SELECT * FROM clarification_resolutions WHERE id = ? AND created_by_id = ?",
    id,
    userId,
  );
  return hydrateResolution(row);
}

export async function listAuditEvents(userId, briefId, limit = 200) {
  assertUserId(userId);
  const brief = await getUserBrief(userId, briefId);
  if (!brief) return null;
  const db = await getDb();
  const rows = await db.all(
    "SELECT * FROM audit_events WHERE brief_id = ? AND created_by_id = ? ORDER BY created_date DESC LIMIT ?",
    briefId,
    userId,
    Math.max(1, Math.min(500, Number(limit) || 200)),
  );
  return rows.map(hydrateAuditEvent);
}

export async function createAuditEvent(userId, briefId, data) {
  assertUserId(userId);
  const brief = await getUserBrief(userId, briefId);
  if (!brief) return null;
  const db = await getDb();
  const id = newId("evt");
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO audit_events (
      id, brief_id, created_by_id, actor_type, event_type, target_type, target_id,
      previous_value_json, new_value_json, evidence_ref_json, reason, created_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    briefId,
    userId,
    data.actor_type ?? "human",
    data.event_type,
    data.target_type ?? "",
    data.target_id ?? "",
    data.previous_value !== undefined ? JSON.stringify(data.previous_value) : null,
    data.new_value !== undefined ? JSON.stringify(data.new_value) : null,
    data.evidence_ref !== undefined ? JSON.stringify(data.evidence_ref) : null,
    data.reason ?? "",
    now,
  );
  const row = await db.first(
    "SELECT * FROM audit_events WHERE id = ? AND created_by_id = ?",
    id,
    userId,
  );
  return hydrateAuditEvent(row);
}

const briefVersionLocks = new Map();

async function withBriefLock(key, fn) {
  const prev = briefVersionLocks.get(key) ?? Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  briefVersionLocks.set(key, prev.then(() => current));
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (briefVersionLocks.get(key) === current) {
      briefVersionLocks.delete(key);
    }
  }
}

export async function saveBriefVersionAtomic(userId, briefId, { versionData, briefPatch, auditData }) {
  assertUserId(userId);
  return withBriefLock(`${userId}:${briefId}`, async () => {
    const brief = await getUserBrief(userId, briefId);
    if (!brief) return null;
    await ensureInitialBriefVersion(userId, brief);

    const db = await getDb();
    const latest = await db.first(
      "SELECT * FROM brief_versions WHERE brief_id = ? AND created_by_id = ? ORDER BY version_number DESC LIMIT 1",
      briefId,
      userId,
    );
    if (latest && String(latest.client_message ?? "").trim() === String(versionData.client_message ?? "").trim()) {
      return { version: hydrateBriefVersion(latest), brief, duplicate: true };
    }

    const nextVersion = (Number(latest?.version_number) || 1) + 1;
    const verId = newId("ver");
    const evtId = newId("evt");
    const now = new Date().toISOString();

    await db.batch([
      {
        sql: `INSERT INTO brief_versions (
          id, brief_id, created_by_id, version_number, client_message, summary,
          requirements_json, risk_json, diff_summary_json, source_mode, created_date
        ) VALUES (
          ?, ?, ?,
          COALESCE((SELECT MAX(version_number) FROM brief_versions WHERE brief_id = ? AND created_by_id = ?), 0) + 1,
          ?, ?, ?, ?, ?, ?, ?
        )`,
        params: [
          verId,
          briefId,
          userId,
          briefId,
          userId,
          versionData.client_message,
          versionData.summary ?? "",
          JSON.stringify(versionData.requirements ?? []),
          JSON.stringify(versionData.risk ?? {}),
          JSON.stringify(versionData.diff_summary ?? {}),
          versionData.source_mode ?? "deterministic",
          now,
        ],
      },
      {
        sql: `UPDATE briefs SET
          client_message = ?, summary = ?, status = ?, requirements_json = ?, risk_json = ?, approved_dependency_edges_json = ?, updated_date = ?
          WHERE id = ? AND created_by_id = ?`,
        params: [
          briefPatch.client_message ?? brief.client_message,
          briefPatch.summary ?? brief.summary,
          briefPatch.status ?? brief.status,
          JSON.stringify(briefPatch.requirements ?? brief.requirements ?? []),
          JSON.stringify(briefPatch.risk ?? brief.risk ?? {}),
          JSON.stringify(briefPatch.approved_dependency_edges ?? brief.approved_dependency_edges ?? []),
          now,
          briefId,
          userId,
        ],
      },
      {
        sql: `INSERT INTO audit_events (
          id, brief_id, created_by_id, actor_type, event_type, target_type, target_id,
          previous_value_json, new_value_json, evidence_ref_json, reason, created_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          evtId,
          briefId,
          userId,
          auditData?.actor_type ?? "human",
          auditData?.event_type ?? "version_saved",
          "brief_version",
          verId,
          JSON.stringify(auditData?.previous_value ?? null),
          JSON.stringify({ ...(auditData?.new_value ?? {}), versionNumber: nextVersion }),
          JSON.stringify(auditData?.evidence_ref ?? null),
          auditData?.reason ?? `Saved client request v${nextVersion}.`,
          now,
        ],
      },
    ]);

    const versionRow = await db.first("SELECT * FROM brief_versions WHERE id = ? AND created_by_id = ?", verId, userId);
    const updatedBrief = await getUserBrief(userId, briefId);
    return { version: hydrateBriefVersion(versionRow), brief: updatedBrief, duplicate: false };
  });
}

export async function recordClarificationAnswerAtomic(userId, briefId, { resolutionData, briefPatch, auditData }) {
  assertUserId(userId);
  const brief = await getUserBrief(userId, briefId);
  if (!brief) return null;

  const db = await getDb();
  const latestRes = await db.first(
    "SELECT * FROM clarification_resolutions WHERE brief_id = ? AND created_by_id = ? AND question_id = ? ORDER BY created_date DESC LIMIT 1",
    briefId,
    userId,
    resolutionData.question_id,
  );
  if (
    latestRes &&
    String(latestRes.client_answer ?? "").trim() === String(resolutionData.client_answer ?? "").trim()
  ) {
    return { resolution: hydrateResolution(latestRes), brief, duplicate: true };
  }

  const resId = newId("res");
  const evtId = newId("evt");
  const now = new Date().toISOString();

  await db.batch([
    {
      sql: `UPDATE briefs SET
        requirements_json = ?, questions_json = ?, risk_json = ?, updated_date = ?
        WHERE id = ? AND created_by_id = ?`,
      params: [
        JSON.stringify(briefPatch.requirements ?? brief.requirements ?? []),
        JSON.stringify(briefPatch.questions ?? brief.questions ?? []),
        JSON.stringify(briefPatch.risk ?? brief.risk ?? {}),
        now,
        briefId,
        userId,
      ],
    },
    {
      sql: `INSERT INTO clarification_resolutions (
        id, brief_id, created_by_id, question_id, question_text, client_answer,
        affected_requirement_ids_json, reassessment_json, created_date
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        resId,
        briefId,
        userId,
        resolutionData.question_id,
        resolutionData.question_text,
        resolutionData.client_answer,
        JSON.stringify(resolutionData.affected_requirement_ids ?? []),
        JSON.stringify(resolutionData.reassessment ?? []),
        now,
      ],
    },
    {
      sql: `INSERT INTO audit_events (
        id, brief_id, created_by_id, actor_type, event_type, target_type, target_id,
        previous_value_json, new_value_json, evidence_ref_json, reason, created_date
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        evtId,
        briefId,
        userId,
        auditData?.actor_type ?? "human",
        auditData?.event_type ?? "clarification_answered",
        "question",
        resolutionData.question_id,
        JSON.stringify(auditData?.previous_value ?? null),
        JSON.stringify(auditData?.new_value ?? null),
        JSON.stringify(auditData?.evidence_ref ?? null),
        auditData?.reason ?? "",
        now,
      ],
    },
  ]);

  const resRow = await db.first(
    "SELECT * FROM clarification_resolutions WHERE id = ? AND created_by_id = ?",
    resId,
    userId,
  );
  const updatedBrief = await getUserBrief(userId, briefId);
  return { resolution: hydrateResolution(resRow), brief: updatedBrief, duplicate: false };
}

export async function correctDecisionAtomic(userId, briefId, { requirementId, newStatus, reason, evidenceQuote = "", nextRisk = null }) {
  assertUserId(userId);
  const brief = await getUserBrief(userId, briefId);
  if (!brief) return null;

  const target = (brief.requirements ?? []).find((r) => r.id === requirementId);
  if (!target) return null;

  const previousStatus = target.status;
  const nextRequirements = (brief.requirements ?? []).map((r) => {
    if (r.id !== requirementId) return r;
    const updated = {
      ...r,
      status: newStatus,
      verification: {
        ...(r.verification ?? {}),
        supported: newStatus === "confirmed",
        support_level: newStatus === "confirmed" ? "strong" : "partial",
        note: `Decision corrected by human reviewer (${previousStatus} -> ${newStatus}): ${reason}`,
      },
    };
    if (newStatus !== "needs_review") {
      delete updated.contradictsIds;
    }
    if (evidenceQuote) {
      updated.evidence = [...(r.evidence ?? []), { quote: evidenceQuote, verified: true }];
    }
    return updated;
  });

  const db = await getDb();
  const evtId = newId("evt");
  const now = new Date().toISOString();

  await db.batch([
    {
      sql: `UPDATE briefs SET requirements_json = ?, risk_json = ?, updated_date = ? WHERE id = ? AND created_by_id = ?`,
      params: [
        JSON.stringify(nextRequirements),
        JSON.stringify(nextRisk ?? brief.risk ?? {}),
        now,
        briefId,
        userId,
      ],
    },
    {
      sql: `INSERT INTO audit_events (
        id, brief_id, created_by_id, actor_type, event_type, target_type, target_id,
        previous_value_json, new_value_json, evidence_ref_json, reason, created_date
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        evtId,
        briefId,
        userId,
        "human",
        "decision_corrected",
        "requirement",
        requirementId,
        JSON.stringify({ status: previousStatus, title: target.title }),
        JSON.stringify({ status: newStatus, title: target.title }),
        JSON.stringify(evidenceQuote ? { quote: evidenceQuote } : target.evidence?.[0] ?? null),
        reason,
        now,
      ],
    },
  ]);

  const updatedBrief = await getUserBrief(userId, briefId);
  const evtRow = await db.first("SELECT * FROM audit_events WHERE id = ? AND created_by_id = ?", evtId, userId);
  return { brief: updatedBrief, event: hydrateAuditEvent(evtRow) };
}
