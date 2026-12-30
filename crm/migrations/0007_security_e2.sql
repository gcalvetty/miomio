-- 0007_security_e2.sql
-- E2 (Seguridad y Acceso): MFA TOTP, codigos de recuperacion, sesiones
-- controladas/revocables, recuperacion auditada y endurecimiento del portal.
-- Local D1 only. No real business data. No altera permisos de entregas (D-31).
PRAGMA foreign_keys = ON;

-- --- ADMIN USERS: MFA ---
ALTER TABLE users ADD COLUMN mfa_enabled INTEGER NOT NULL DEFAULT 0 CHECK (mfa_enabled IN (0,1));
ALTER TABLE users ADD COLUMN mfa_secret TEXT NULL; -- cifrado AES-GCM (nunca en claro)
ALTER TABLE users ADD COLUMN mfa_enrolled_at TEXT NULL;
ALTER TABLE users ADD COLUMN mfa_last_used_step INTEGER NULL; -- anti-replay TOTP
ALTER TABLE users ADD COLUMN mfa_pending_secret TEXT NULL;
ALTER TABLE users ADD COLUMN mfa_pending_created_at TEXT NULL;
ALTER TABLE users ADD COLUMN password_changed_at TEXT NULL;

-- --- ADMIN SESSIONS: control y revocacion ---
ALTER TABLE sessions ADD COLUMN mfa_verified INTEGER NOT NULL DEFAULT 0 CHECK (mfa_verified IN (0,1));
ALTER TABLE sessions ADD COLUMN revoked_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE sessions ADD COLUMN revoke_reason TEXT NULL;
CREATE INDEX IF NOT EXISTS idx_sessions_user_active ON sessions(user_id, revoked_at, expires_at);
CREATE INDEX IF NOT EXISTS idx_sessions_last_seen ON sessions(last_seen_at);

-- --- MFA CHALLENGES (login en dos pasos) ---
CREATE TABLE IF NOT EXISTS mfa_challenges (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  token_hash TEXT NOT NULL UNIQUE,
  purpose TEXT NOT NULL DEFAULT 'login' CHECK (purpose IN ('login')),
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  consumed_at TEXT NULL,
  ip TEXT NULL,
  user_agent TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_mfa_challenges_user ON mfa_challenges(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mfa_challenges_expires ON mfa_challenges(expires_at);

-- --- RECOVERY CODES (un solo uso, hash + salt, nunca en claro) ---
CREATE TABLE IF NOT EXISTS user_recovery_codes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  batch_id TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  used_at TEXT NULL,
  used_ip TEXT NULL,
  revoked_at TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_recovery_codes_user ON user_recovery_codes(user_id, used_at, revoked_at);
CREATE INDEX IF NOT EXISTS idx_recovery_codes_batch ON user_recovery_codes(batch_id);

-- --- PORTAL CLIENTE: solicitudes OTP para limite uniforme y sesion ---
ALTER TABLE customer_sessions ADD COLUMN last_seen_at TEXT NULL;

CREATE TABLE IF NOT EXISTS portal_otp_requests (
  id TEXT PRIMARY KEY,
  phone_normalized TEXT NOT NULL,
  ip TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_portal_otp_requests_phone_created ON portal_otp_requests(phone_normalized, created_at);
CREATE INDEX IF NOT EXISTS idx_portal_otp_requests_ip_created ON portal_otp_requests(ip, created_at);
