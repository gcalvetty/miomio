-- 0002_core_business_schema.sql
-- Etapa 02: núcleo de datos (diseño aprobado) - SOLO esquema local.
-- Tablas: demo_seed_batches, users, roles, permissions, role_permissions, user_roles, customers, audit_logs
-- Sin datos de negocio reales. Sin auth/sesiones/MFA/intentos de acceso.

PRAGMA foreign_keys = ON;

-- 1) Lotes de datos ficticios (trazabilidad / retirada controlada)
CREATE TABLE IF NOT EXISTS demo_seed_batches (
  id TEXT PRIMARY KEY,
  environment TEXT NOT NULL CHECK (environment IN ('dev', 'test')),
  purpose TEXT NOT NULL CHECK (purpose IN ('demo', 'test', 'qa', 'smoke')),
  description TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'removed', 'failed')),
  created_by_user_id TEXT NULL, -- opcional; sin FK para evitar ciclo innecesario (usuarios pueden pertenecer a lote)
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  removed_at TEXT NULL,
  removal_audit_log_id TEXT NULL, -- referencia lógica a audit_logs.id (sin FK para evitar ciclo)
  CHECK (removed_at IS NULL OR status = 'removed')
);

CREATE INDEX IF NOT EXISTS idx_demo_seed_batches_status ON demo_seed_batches(status);
CREATE INDEX IF NOT EXISTS idx_demo_seed_batches_env_created ON demo_seed_batches(environment, created_at);

-- 2) Usuarios internos
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  first_name TEXT NOT NULL CHECK (length(trim(first_name)) > 0),
  last_name TEXT NOT NULL CHECK (length(trim(last_name)) > 0),
  phone TEXT NOT NULL CHECK (length(trim(phone)) > 0),
  phone_normalized TEXT NOT NULL CHECK (length(trim(phone_normalized)) > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('active', 'inactive', 'blocked', 'pending')),
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  demo_batch_id TEXT NULL REFERENCES demo_seed_batches(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT NULL,
  CHECK ((is_demo = 0 AND demo_batch_id IS NULL) OR (is_demo = 1 AND demo_batch_id IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_users_phone_normalized ON users(phone_normalized);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
CREATE INDEX IF NOT EXISTS idx_users_demo_batch ON users(is_demo, demo_batch_id);
CREATE INDEX IF NOT EXISTS idx_users_name ON users(last_name, first_name);

-- 3) Roles (catálogo)
CREATE TABLE IF NOT EXISTS roles (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE CHECK (code IN ('owner', 'admin_general', 'superadmin', 'sales_staff')),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  description TEXT NOT NULL DEFAULT '',
  is_system INTEGER NOT NULL DEFAULT 1 CHECK (is_system IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_roles_code ON roles(code);

-- 4) Permisos (catálogo) - matriz por rol NO asignada todavía
CREATE TABLE IF NOT EXISTS permissions (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE CHECK (length(trim(code)) > 0),
  resource TEXT NOT NULL CHECK (length(trim(resource)) > 0),
  action TEXT NOT NULL CHECK (length(trim(action)) > 0),
  description TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_permissions_code ON permissions(code);
CREATE INDEX IF NOT EXISTS idx_permissions_resource_action ON permissions(resource, action);

-- 5) Relación rol-permiso (sin asignaciones iniciales)
CREATE TABLE IF NOT EXISTS role_permissions (
  role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  permission_id TEXT NOT NULL REFERENCES permissions(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  created_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  PRIMARY KEY (role_id, permission_id)
);

CREATE INDEX IF NOT EXISTS idx_role_permissions_permission ON role_permissions(permission_id);

-- 6) Asignación de roles a usuarios (historial)
CREATE TABLE IF NOT EXISTS user_roles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  assigned_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  revoked_at TEXT NULL,
  assigned_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  CHECK (revoked_at IS NULL OR is_active = 0)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user ON user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role ON user_roles(role_id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_user_roles_one_active_per_user ON user_roles(user_id) WHERE is_active = 1;

-- 7) Clientes
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  ci TEXT NOT NULL CHECK (length(trim(ci)) > 0),
  ci_normalized TEXT NOT NULL CHECK (length(trim(ci_normalized)) > 0),
  first_name TEXT NOT NULL CHECK (length(trim(first_name)) > 0),
  last_name TEXT NOT NULL CHECK (length(trim(last_name)) > 0),
  phone TEXT NOT NULL CHECK (length(trim(phone)) > 0),
  phone_normalized TEXT NOT NULL CHECK (length(trim(phone_normalized)) > 0),
  email TEXT NULL,
  email_normalized TEXT NULL,
  nit TEXT NULL,
  nit_normalized TEXT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'blocked')),
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  demo_batch_id TEXT NULL REFERENCES demo_seed_batches(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT NULL,
  CHECK ((is_demo = 0 AND demo_batch_id IS NULL) OR (is_demo = 1 AND demo_batch_id IS NOT NULL)),
  CHECK (email IS NULL OR length(trim(email)) > 0),
  CHECK (nit IS NULL OR length(trim(nit)) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_customers_ci_normalized ON customers(ci_normalized);
CREATE INDEX IF NOT EXISTS idx_customers_phone_normalized ON customers(phone_normalized);
CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(last_name, first_name);
CREATE INDEX IF NOT EXISTS idx_customers_status ON customers(status);
CREATE INDEX IF NOT EXISTS idx_customers_demo_batch ON customers(is_demo, demo_batch_id);
CREATE INDEX IF NOT EXISTS idx_customers_email_normalized ON customers(email_normalized) WHERE email_normalized IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_customers_nit_normalized ON customers(nit_normalized) WHERE nit_normalized IS NOT NULL;

-- 8) Auditoría (append-only)
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL CHECK (length(trim(action)) > 0),
  entity_type TEXT NOT NULL CHECK (length(trim(entity_type)) > 0),
  entity_id TEXT NOT NULL CHECK (length(trim(entity_id)) > 0),
  request_id TEXT NULL,
  before_json TEXT NULL, -- JSON redactado; sin secretos
  after_json TEXT NULL,  -- JSON redactado; sin secretos
  metadata_json TEXT NULL, -- JSON; sin secretos
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  demo_batch_id TEXT NULL REFERENCES demo_seed_batches(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK ((is_demo = 0 AND demo_batch_id IS NULL) OR (is_demo = 1 AND demo_batch_id IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_created ON audit_logs(actor_user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_demo_batch ON audit_logs(is_demo, demo_batch_id);

-- Append-only: impedir UPDATE/DELETE ordinarios en audit_logs
CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
BEFORE UPDATE ON audit_logs
BEGIN
  SELECT RAISE(ABORT, 'audit_logs is append-only: UPDATE not allowed');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
BEFORE DELETE ON audit_logs
BEGIN
  SELECT RAISE(ABORT, 'audit_logs is append-only: DELETE not allowed');
END;

-- Catálogo inicial de roles (4). Sin usuarios, sin lotes demo, sin permisos asignados.
INSERT OR IGNORE INTO roles (id, code, name, description, is_system)
VALUES
  ('role_owner', 'owner', 'Propietario', 'Acceso total del negocio (sujeto a políticas y auditoría).', 1),
  ('role_admin_general', 'admin_general', 'Administrador general', 'Administración operativa general.', 1),
  ('role_superadmin', 'superadmin', 'Superadministrador', 'Administración técnica y de seguridad.', 1),
  ('role_sales_staff', 'sales_staff', 'Personal de ventas', 'Operación comercial/ventas con permisos limitados.', 1);
