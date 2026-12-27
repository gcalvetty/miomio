-- 0003_mvp_core.sql
-- MVP CRM core: auth sessions, products/inventory, sales/payments/reservations/coupons,
-- cashbox, club, notifications. Local D1 only. No real business data.
PRAGMA foreign_keys = ON;

-- --- AUTH / USERS EXTENSIONS ---
ALTER TABLE users ADD COLUMN email TEXT NULL;
ALTER TABLE users ADD COLUMN email_normalized TEXT NULL;
ALTER TABLE users ADD COLUMN password_hash TEXT NULL; -- PBKDF2 hash (webcrypto), null until set
ALTER TABLE users ADD COLUMN password_salt TEXT NULL;
ALTER TABLE users ADD COLUMN password_iterations INTEGER NULL;
ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 1 CHECK (must_change_password IN (0,1));
ALTER TABLE users ADD COLUMN failed_login_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN locked_until TEXT NULL;
ALTER TABLE users ADD COLUMN last_login_at TEXT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_users_email_normalized ON users(email_normalized) WHERE email_normalized IS NOT NULL;

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at TEXT NOT NULL,
  revoked_at TEXT NULL,
  ip TEXT NULL,
  user_agent TEXT NULL,
  last_seen_at TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

-- --- CATEGORIES / PRODUCTS / INVENTORY ---
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE, -- ropa_seleccionada, ropa_nueva, peluches
  name TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT OR IGNORE INTO categories (id, code, name, active) VALUES
  ('cat_ropa_seleccionada','ropa_seleccionada','Ropa seleccionada',1),
  ('cat_ropa_nueva','ropa_nueva','Ropa nueva',1),
  ('cat_peluches','peluches','Peluches',1);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  sku TEXT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  description TEXT NULL,
  price_bob INTEGER NOT NULL CHECK (price_bob >= 0), -- entero Bs
  cost_bob INTEGER NULL CHECK (cost_bob IS NULL OR cost_bob >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0,1)),
  demo_batch_id TEXT NULL REFERENCES demo_seed_batches(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK ((is_demo = 0 AND demo_batch_id IS NULL) OR (is_demo = 1 AND demo_batch_id IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_products_sku ON products(sku) WHERE sku IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);

CREATE TABLE IF NOT EXISTS product_images (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  file_key TEXT NOT NULL, -- R2 key or local path key
  url TEXT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_product_images_product ON product_images(product_id);

CREATE TABLE IF NOT EXISTS product_variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  size_label TEXT NULL, -- e.g. 2,4,0-3m; NULL for no-size items
  color TEXT NULL,
  variant_code TEXT NOT NULL, -- unique per product
  stock_qty INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  min_stock INTEGER NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(product_id, variant_code)
);
CREATE INDEX IF NOT EXISTS idx_variants_product ON product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_variants_stock ON product_variants(stock_qty);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id TEXT PRIMARY KEY,
  variant_id TEXT NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('IN','OUT','ADJUSTMENT','SALE','SALE_CANCEL','RESERVE_HOLD','RESERVE_RELEASE','RETURN_IN','EXCHANGE_IN','EXCHANGE_OUT')),
  quantity INTEGER NOT NULL CHECK (quantity > 0), -- always positive; type indicates direction
  signed_quantity INTEGER NOT NULL, -- +in / -out
  previous_stock INTEGER NOT NULL,
  new_stock INTEGER NOT NULL CHECK (new_stock >= 0),
  reason TEXT NULL,
  reference_type TEXT NULL, -- order/payment/reservation/manual/etc
  reference_id TEXT NULL,
  actor_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_inv_mov_variant ON inventory_movements(variant_id, created_at);
CREATE INDEX IF NOT EXISTS idx_inv_mov_ref ON inventory_movements(reference_type, reference_id);

-- --- SALES / PAYMENTS / RESERVATIONS / COUPONS ---
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending_payment','reserved','partially_paid','paid','fulfilled','cancelled','expired')),
  channel TEXT NOT NULL DEFAULT 'in_store' CHECK (channel IN ('in_store','whatsapp','portal')),
  subtotal_bob INTEGER NOT NULL DEFAULT 0 CHECK (subtotal_bob >= 0),
  discount_bob INTEGER NOT NULL DEFAULT 0 CHECK (discount_bob >= 0),
  total_bob INTEGER NOT NULL DEFAULT 0 CHECK (total_bob >= 0),
  amount_paid_verified_bob INTEGER NOT NULL DEFAULT 0 CHECK (amount_paid_verified_bob >= 0),
  amount_pending_bob INTEGER NOT NULL DEFAULT 0 CHECK (amount_pending_bob >= 0),
  notes TEXT NULL,
  created_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0,1)),
  demo_batch_id TEXT NULL REFERENCES demo_seed_batches(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  cancelled_at TEXT NULL,
  cancellation_reason TEXT NULL,
  CHECK ((is_demo = 0 AND demo_batch_id IS NULL) OR (is_demo = 1 AND demo_batch_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  variant_id TEXT NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  product_name_snapshot TEXT NOT NULL,
  variant_label_snapshot TEXT NULL,
  unit_price_bob INTEGER NOT NULL CHECK (unit_price_bob >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total_bob INTEGER NOT NULL CHECK (line_total_bob >= 0)
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  method TEXT NOT NULL CHECK (method IN ('cash','qr')),
  amount_bob INTEGER NOT NULL CHECK (amount_bob > 0),
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received','verified','rejected','refunded')),
  is_verified INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0,1)),
  verified_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  verified_at TEXT NULL,
  reference_code TEXT NULL,
  notes TEXT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0,1)),
  demo_batch_id TEXT NULL REFERENCES demo_seed_batches(id) ON DELETE RESTRICT,
  created_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK ((is_demo = 0 AND demo_batch_id IS NULL) OR (is_demo = 1 AND demo_batch_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

CREATE TABLE IF NOT EXISTS reservations (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','fulfilled','expired','cancelled')),
  deposit_min_bob INTEGER NOT NULL CHECK (deposit_min_bob >= 0),
  deposit_paid_bob INTEGER NOT NULL DEFAULT 0 CHECK (deposit_paid_bob >= 0),
  expires_at TEXT NOT NULL,
  expired_at TEXT NULL,
  resolved_at TEXT NULL,
  coupon_id TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_reservations_status_expires ON reservations(status, expires_at);

CREATE TABLE IF NOT EXISTS coupons (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  source_reservation_id TEXT NULL REFERENCES reservations(id) ON DELETE SET NULL,
  original_amount_bob INTEGER NOT NULL CHECK (original_amount_bob >= 0),
  remaining_amount_bob INTEGER NOT NULL CHECK (remaining_amount_bob >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','used','expired','void')),
  expires_at TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  used_at TEXT NULL,
  notes TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_coupons_customer ON coupons(customer_id, status);

-- --- CASHBOX ---
CREATE TABLE IF NOT EXISTS cash_sessions (
  id TEXT PRIMARY KEY,
  opened_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  closed_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  opening_amount_bob INTEGER NOT NULL DEFAULT 0 CHECK (opening_amount_bob >= 0),
  closing_counted_bob INTEGER NULL CHECK (closing_counted_bob IS NULL OR closing_counted_bob >= 0),
  expected_amount_bob INTEGER NULL,
  difference_bob INTEGER NULL,
  notes TEXT NULL,
  opened_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  closed_at TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_cash_sessions_status ON cash_sessions(status, opened_at DESC);

CREATE TABLE IF NOT EXISTS cash_movements (
  id TEXT PRIMARY KEY,
  cash_session_id TEXT NOT NULL REFERENCES cash_sessions(id) ON DELETE RESTRICT,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('income','expense')),
  category TEXT NOT NULL DEFAULT 'general',
  amount_bob INTEGER NOT NULL CHECK (amount_bob > 0),
  method TEXT NOT NULL DEFAULT 'cash' CHECK (method IN ('cash','qr')),
  description TEXT NULL,
  reference_type TEXT NULL,
  reference_id TEXT NULL,
  created_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_cash_movements_session ON cash_movements(cash_session_id, created_at);

-- --- MIO MIO CLUB ---
CREATE TABLE IF NOT EXISTS club_members (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL UNIQUE REFERENCES customers(id) ON DELETE RESTRICT,
  public_code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  joined_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS club_tickets (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES club_members(id) ON DELETE RESTRICT,
  order_id TEXT NULL REFERENCES orders(id) ON DELETE SET NULL,
  source TEXT NOT NULL DEFAULT 'purchase' CHECK (source IN ('purchase','manual_adjustment')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','redeemed','expired','void')),
  earned_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at TEXT NULL,
  redeemed_at TEXT NULL,
  notes TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_club_tickets_member ON club_tickets(member_id, status);

CREATE TABLE IF NOT EXISTS club_rewards (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES club_members(id) ON DELETE RESTRICT,
  order_id TEXT NULL REFERENCES orders(id) ON DELETE SET NULL,
  reward_type TEXT NOT NULL CHECK (reward_type IN ('free_item_30bs','other')),
  description TEXT NOT NULL,
  value_bob INTEGER NOT NULL DEFAULT 30,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  created_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS club_family_links (
  id TEXT PRIMARY KEY,
  primary_member_id TEXT NOT NULL REFERENCES club_members(id) ON DELETE RESTRICT,
  related_customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  relation_label TEXT NULL,
  share_balance INTEGER NOT NULL DEFAULT 1 CHECK (share_balance IN (0,1)),
  share_authorized_by_member INTEGER NOT NULL DEFAULT 0 CHECK (share_authorized_by_member IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(primary_member_id, related_customer_id)
);

-- --- NOTIFICATIONS ---
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info','important','warning')),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','read','archived')),
  entity_type TEXT NULL,
  entity_id TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  read_at TEXT NULL,
  archived_at TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_status ON notifications(status, created_at DESC);

-- --- PORTAL CLIENT OTP (secure storage; delivery integration pending) ---
CREATE TABLE IF NOT EXISTS customer_otp_challenges (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  phone_normalized TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  consumed_at TEXT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  request_ip TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_otp_customer ON customer_otp_challenges(customer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS customer_sessions (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at TEXT NOT NULL,
  revoked_at TEXT NULL,
  ip TEXT NULL,
  user_agent TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_customer_sessions_customer ON customer_sessions(customer_id);

-- --- SETTINGS / COUNTERS ---
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_by_user_id TEXT NULL REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS counters (
  name TEXT PRIMARY KEY,
  value INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO counters(name, value) VALUES ('order_number', 0);
