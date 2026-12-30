-- Smoke test migration (local verification only)
-- Safe technical check: verifies D1 migrations/wiring. No real business data.
CREATE TABLE IF NOT EXISTS _crm_smoke (
  id TEXT PRIMARY KEY,
  note TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO _crm_smoke (id, note)
VALUES ('smoke-local-0001', 'local D1 smoke test');
