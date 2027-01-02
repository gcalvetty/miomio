-- 0008_rbac_double_control.sql
-- F1.2-RBAC-IMPL-01: aprobacion previa y doble control para cambios sensibles
-- manuales de productos y variantes. Local D1 only. No datos reales.
-- No crea permisos ni roles nuevos; mantiene el RBAC fijo existente.
PRAGMA foreign_keys = ON;

-- 1) Solicitudes de aprobacion de cambios sensibles.
CREATE TABLE IF NOT EXISTS approval_requests (
  id TEXT PRIMARY KEY,
  operation_type TEXT NOT NULL CHECK (operation_type IN ('product.create', 'product.update', 'variant.create', 'variant.update')),
  target_type TEXT NOT NULL CHECK (target_type IN ('products', 'product_variants')),
  target_id TEXT NULL,
  payload_json TEXT NOT NULL CHECK (length(trim(payload_json)) > 0),
  payload_hash TEXT NOT NULL CHECK (length(payload_hash) = 64),
  before_json TEXT NULL,
  before_hash TEXT NULL CHECK (before_hash IS NULL OR length(before_hash) = 64),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled', 'executed')),
  requested_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  requested_at TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
  updated_at TEXT NOT NULL,
  cancelled_by_user_id TEXT NULL REFERENCES users(id) ON DELETE RESTRICT,
  cancelled_at TEXT NULL,
  cancel_reason TEXT NULL,
  CHECK (
    (operation_type IN ('product.create', 'product.update', 'variant.create') AND target_type = 'products')
    OR (operation_type = 'variant.update' AND target_type = 'product_variants')
  ),
  CHECK (
    (operation_type = 'product.create' AND target_id IS NULL)
    OR (operation_type IN ('product.update', 'variant.create', 'variant.update') AND target_id IS NOT NULL)
  ),
  CHECK ((before_json IS NULL) = (before_hash IS NULL)),
  CHECK (
    (status = 'cancelled' AND cancelled_at IS NOT NULL AND cancelled_by_user_id IS NOT NULL AND cancel_reason IS NOT NULL AND length(trim(cancel_reason)) > 0)
    OR
    (status <> 'cancelled' AND cancelled_at IS NULL AND cancelled_by_user_id IS NULL AND cancel_reason IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_approval_requests_status ON approval_requests(status, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_approval_requests_requester ON approval_requests(requested_by_user_id, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_approval_requests_target ON approval_requests(target_type, target_id);

-- Campos nucleo inmutables de la solicitud (payload y vinculos aprobados).
CREATE TRIGGER IF NOT EXISTS trg_approval_requests_immutable_core
BEFORE UPDATE OF id, operation_type, target_type, target_id, payload_json, payload_hash, before_json, before_hash, requested_by_user_id, requested_at, reason
ON approval_requests
BEGIN
  SELECT RAISE(ABORT, 'approval_requests core fields are immutable');
END;

-- Maquina de estados explicita: pending -> approved|rejected|cancelled;
-- approved -> cancelled|executed. Sin reactivacion ni reejecucion.
CREATE TRIGGER IF NOT EXISTS trg_approval_requests_valid_transition
BEFORE UPDATE OF status ON approval_requests
WHEN NOT (
  (OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected', 'cancelled'))
  OR (OLD.status = 'approved' AND NEW.status IN ('cancelled', 'executed'))
)
BEGIN
  SELECT RAISE(ABORT, 'approval_requests invalid status transition');
END;

CREATE TRIGGER IF NOT EXISTS trg_approval_requests_no_delete
BEFORE DELETE ON approval_requests
BEGIN
  SELECT RAISE(ABORT, 'approval_requests is append-only: DELETE not allowed');
END;

-- 2) Decisiones de aprobacion o rechazo (una por solicitud, inmutables).
CREATE TABLE IF NOT EXISTS approval_decisions (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE REFERENCES approval_requests(id) ON DELETE RESTRICT,
  decision TEXT NOT NULL CHECK (decision IN ('approved', 'rejected')),
  actor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  decided_at TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_approval_decisions_actor ON approval_decisions(actor_user_id, decided_at DESC);

CREATE TRIGGER IF NOT EXISTS trg_approval_decisions_no_update
BEFORE UPDATE ON approval_decisions
BEGIN
  SELECT RAISE(ABORT, 'approval_decisions is append-only: UPDATE not allowed');
END;

CREATE TRIGGER IF NOT EXISTS trg_approval_decisions_no_delete
BEFORE DELETE ON approval_decisions
BEGIN
  SELECT RAISE(ABORT, 'approval_decisions is append-only: DELETE not allowed');
END;

-- 3) Ejecuciones (una por solicitud, inmutables, aprobador <> ejecutor).
CREATE TABLE IF NOT EXISTS approval_executions (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE REFERENCES approval_requests(id) ON DELETE RESTRICT,
  approver_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  executed_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  executed_at TEXT NOT NULL,
  result TEXT NOT NULL CHECK (result IN ('success')),
  result_entity_type TEXT NOT NULL CHECK (result_entity_type IN ('products', 'product_variants')),
  result_entity_id TEXT NOT NULL CHECK (length(trim(result_entity_id)) > 0),
  CHECK (approver_user_id <> executed_by_user_id)
);

CREATE INDEX IF NOT EXISTS idx_approval_executions_actor ON approval_executions(executed_by_user_id, executed_at DESC);

CREATE TRIGGER IF NOT EXISTS trg_approval_executions_no_update
BEFORE UPDATE ON approval_executions
BEGIN
  SELECT RAISE(ABORT, 'approval_executions is append-only: UPDATE not allowed');
END;

CREATE TRIGGER IF NOT EXISTS trg_approval_executions_no_delete
BEFORE DELETE ON approval_executions
BEGIN
  SELECT RAISE(ABORT, 'approval_executions is append-only: DELETE not allowed');
END;

-- 4) Guardia tecnica de atomicidad para batches transaccionales D1.
-- Cada batch del flujo incluye al final una sentencia que actualiza ok a 0 si
-- alguna precondicion/efecto no se cumplio; el CHECK (ok = 1) aborta el batch
-- y D1 revierte toda la transaccion. No es un motor generico de workflows.
CREATE TABLE IF NOT EXISTS approval_guard (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  ok INTEGER NOT NULL DEFAULT 1 CHECK (ok = 1)
);
INSERT OR IGNORE INTO approval_guard (id, ok) VALUES (1, 1);
