-- 0005_order_exchanges.sql
-- Cambios de prendas (postventa): un cambio por compra, reemplazo de igual o mayor
-- valor, diferencia y segundo envio a cargo del comprador.
-- Local D1 only. No real business data.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS order_exchanges (
  id TEXT PRIMARY KEY,
  exchange_number TEXT NOT NULL UNIQUE,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','completed','rejected')),
  price_difference_bob INTEGER NOT NULL DEFAULT 0 CHECK (price_difference_bob >= 0),
  shipping_fee_bob INTEGER NOT NULL DEFAULT 0 CHECK (shipping_fee_bob >= 0),
  total_due_bob INTEGER NOT NULL DEFAULT 0 CHECK (total_due_bob >= 0),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','received','verified','rejected','not_required')),
  payment_method TEXT NULL CHECK (payment_method IS NULL OR payment_method IN ('cash','qr')),
  payment_amount_bob INTEGER NULL CHECK (payment_amount_bob IS NULL OR payment_amount_bob >= 0),
  payment_reference TEXT NULL,
  payment_notes TEXT NULL,
  payment_received_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  payment_received_at TEXT NULL,
  payment_verified_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  payment_verified_at TEXT NULL,
  payment_rejected_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  payment_rejected_at TEXT NULL,
  payment_rejection_reason TEXT NULL,
  reason TEXT NULL,
  rejection_reason TEXT NULL,
  created_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  completed_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  rejected_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  completed_at TEXT NULL,
  rejected_at TEXT NULL
);

-- Un cambio por compra: solo puede existir un cambio pendiente o completado por orden.
-- Los intentos rechazados quedan trazados pero no consumen el cambio.
CREATE UNIQUE INDEX IF NOT EXISTS ux_order_exchanges_one_active_per_order
  ON order_exchanges(order_id) WHERE status IN ('pending','completed');
CREATE INDEX IF NOT EXISTS idx_order_exchanges_status ON order_exchanges(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_exchanges_order ON order_exchanges(order_id, created_at DESC);

CREATE TABLE IF NOT EXISTS order_exchange_items (
  id TEXT PRIMARY KEY,
  exchange_id TEXT NOT NULL REFERENCES order_exchanges(id) ON DELETE CASCADE,
  line_order INTEGER NOT NULL DEFAULT 0,
  order_item_id TEXT NOT NULL REFERENCES order_items(id) ON DELETE RESTRICT,
  original_variant_id TEXT NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  original_product_name TEXT NOT NULL,
  original_variant_label TEXT NULL,
  original_unit_price_bob INTEGER NOT NULL CHECK (original_unit_price_bob >= 0),
  replacement_variant_id TEXT NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  replacement_product_name TEXT NOT NULL,
  replacement_variant_label TEXT NULL,
  replacement_unit_price_bob INTEGER NOT NULL CHECK (replacement_unit_price_bob >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  price_difference_bob INTEGER NOT NULL CHECK (price_difference_bob >= 0)
);

CREATE INDEX IF NOT EXISTS idx_order_exchange_items_exchange ON order_exchange_items(exchange_id);
CREATE INDEX IF NOT EXISTS idx_order_exchange_items_order_item ON order_exchange_items(order_item_id);

INSERT OR IGNORE INTO counters(name, value) VALUES ('exchange_number', 0);
