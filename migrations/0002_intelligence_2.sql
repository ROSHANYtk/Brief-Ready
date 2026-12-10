-- BriefReady Intelligence 2.0 backward-compatible migration

ALTER TABLE briefs ADD COLUMN approved_dependency_edges_json TEXT NOT NULL DEFAULT '[]';

CREATE TABLE IF NOT EXISTS brief_versions (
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
);

CREATE INDEX IF NOT EXISTS idx_brief_versions_brief_owner
  ON brief_versions(brief_id, created_by_id, version_number DESC);

CREATE TABLE IF NOT EXISTS clarification_resolutions (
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
);

CREATE INDEX IF NOT EXISTS idx_clarification_resolutions_brief_owner
  ON clarification_resolutions(brief_id, created_by_id, created_date DESC);

CREATE TABLE IF NOT EXISTS audit_events (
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
);

CREATE INDEX IF NOT EXISTS idx_audit_events_brief_owner
  ON audit_events(brief_id, created_by_id, created_date DESC);
