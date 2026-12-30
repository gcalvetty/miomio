-- 0006_order_deliveries.sql
-- Seguimiento y trazabilidad de entregas (regla 52 aprobada en alcance general).
-- Alcance tecnico: una entrega por orden, preparacion, despacho opcional,
-- confirmacion de entrega, responsable/fecha por operacion y bitacora append-only.
-- Sin modalidades, tarifas, direcciones ni politicas comerciales no aprobadas.
-- Local D1 only. No real business data.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS order_deliveries (
  id TEXT PRIMARY KEY,
  delivery_number TEXT NOT NULL UNIQUE,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','preparing','dispatched','delivered')),
  observations TEXT NULL,
  has_incident INTEGER NOT NULL DEFAULT 0 CHECK (has_incident IN (0,1)),
  created_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  prepared_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  dispatched_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  delivered_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  prepared_at TEXT NULL,
  dispatched_at TEXT NULL,
  delivered_at TEXT NULL
);

-- Una sola entrega por orden: evita duplicados y conserva la trazabilidad.
CREATE UNIQUE INDEX IF NOT EXISTS ux_order_deliveries_order ON order_deliveries(order_id);
CREATE INDEX IF NOT EXISTS idx_order_deliveries_status ON order_deliveries(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_deliveries_created ON order_deliveries(created_at DESC);

CREATE TABLE IF NOT EXISTS order_delivery_events (
  id TEXT PRIMARY KEY,
  delivery_id TEXT NOT NULL REFERENCES order_deliveries(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL CHECK (event_type IN ('registered','preparing','dispatched','delivered','observation','incident')),
  status_before TEXT NULL,
  status_after TEXT NULL,
  actor_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_order_delivery_events_delivery ON order_delivery_events(delivery_id, created_at ASC);
-- Cada hito de estado deja un unico evento por entrega; las observaciones e
-- incidencias si pueden repetirse.
CREATE UNIQUE INDEX IF NOT EXISTS ux_order_delivery_events_transition
  ON order_delivery_events(delivery_id, event_type)
  WHERE event_type IN ('registered','preparing','dispatched','delivered');

-- Bitacora append-only: impedir UPDATE/DELETE ordinarios en eventos de entrega.
CREATE TRIGGER IF NOT EXISTS trg_order_delivery_events_no_update
BEFORE UPDATE ON order_delivery_events
BEGIN
  SELECT RAISE(ABORT, 'order_delivery_events is append-only: UPDATE not allowed');
END;

CREATE TRIGGER IF NOT EXISTS trg_order_delivery_events_no_delete
BEFORE DELETE ON order_delivery_events
BEGIN
  SELECT RAISE(ABORT, 'order_delivery_events is append-only: DELETE not allowed');
END;

-- Integridad de la entrega y de la orden asociada.
-- Solo una orden pagada puede iniciar una entrega.
CREATE TRIGGER IF NOT EXISTS trg_order_deliveries_insert_paid
BEFORE INSERT ON order_deliveries
WHEN (SELECT status FROM orders WHERE id = NEW.order_id) IS NOT 'paid'
BEGIN
  SELECT RAISE(ABORT, 'order_deliveries requires a paid order');
END;

CREATE TRIGGER IF NOT EXISTS trg_order_deliveries_order_immutable
BEFORE UPDATE OF order_id ON order_deliveries
WHEN NEW.order_id <> OLD.order_id
BEGIN
  SELECT RAISE(ABORT, 'order_deliveries.order_id is immutable');
END;

-- Maquina de estados: pending -> preparing -> dispatched -> delivered,
-- con despacho opcional (preparing -> delivered). delivered es terminal.
CREATE TRIGGER IF NOT EXISTS trg_order_deliveries_status_transition
BEFORE UPDATE OF status ON order_deliveries
WHEN NEW.status <> OLD.status AND NOT (
  (OLD.status = 'pending' AND NEW.status = 'preparing') OR
  (OLD.status = 'preparing' AND NEW.status IN ('dispatched','delivered')) OR
  (OLD.status = 'dispatched' AND NEW.status = 'delivered')
)
BEGIN
  SELECT RAISE(ABORT, 'invalid order_deliveries status transition');
END;

-- Confirmar la entrega actualiza la orden a fulfilled en la misma sentencia.
-- Si la orden no esta pagada o no pudo actualizarse, aborta toda la transaccion.
CREATE TRIGGER IF NOT EXISTS trg_order_deliveries_confirm_fulfills_order
AFTER UPDATE OF status ON order_deliveries
WHEN NEW.status = 'delivered' AND OLD.status <> 'delivered'
BEGIN
  UPDATE orders
  SET status = 'fulfilled', updated_at = NEW.updated_at
  WHERE id = NEW.order_id AND status = 'paid';

  SELECT CASE
    WHEN (SELECT status FROM orders WHERE id = NEW.order_id) <> 'fulfilled'
    THEN RAISE(ABORT, 'order must be paid to confirm delivery')
  END;
END;

-- Compatibilidad con el flujo legado: una entrega creada ya como delivered
-- tambien exige orden pagada y la marca fulfilled atomicamente.
CREATE TRIGGER IF NOT EXISTS trg_order_deliveries_insert_delivered_fulfills_order
AFTER INSERT ON order_deliveries
WHEN NEW.status = 'delivered'
BEGIN
  UPDATE orders
  SET status = 'fulfilled', updated_at = NEW.updated_at
  WHERE id = NEW.order_id AND status = 'paid';

  SELECT CASE
    WHEN (SELECT status FROM orders WHERE id = NEW.order_id) <> 'fulfilled'
    THEN RAISE(ABORT, 'order must be paid to confirm delivery')
  END;
END;

INSERT OR IGNORE INTO counters(name, value) VALUES ('delivery_number', 0);

INSERT OR IGNORE INTO permissions (id, code, resource, action, description) VALUES
 ('perm_deliveries_read','deliveries.read','deliveries','read','Consultar entregas y su trazabilidad'),
 ('perm_deliveries_write','deliveries.write','deliveries','write','Registrar, preparar, despachar y confirmar entregas');

-- Owner y superadmin: lectura y escritura.
INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT 'role_owner', id FROM permissions WHERE code IN ('deliveries.read','deliveries.write');
INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT 'role_superadmin', id FROM permissions WHERE code IN ('deliveries.read','deliveries.write');

-- admin_general: lectura y escritura para operacion diaria.
INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT 'role_admin_general', id FROM permissions WHERE code IN ('deliveries.read','deliveries.write');

-- sales_staff: solo lectura. El alcance aprobado no concede deliveries.write
-- hasta que se defina y apruebe quien prepara, despacha y confirma.
INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT 'role_sales_staff', id FROM permissions WHERE code = 'deliveries.read';
