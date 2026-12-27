-- 0004_mvp_refinements.sql
-- MVP refinements: customer secondary phone, order expiry/hold/coupon, permissions seed.
PRAGMA foreign_keys = ON;

ALTER TABLE customers ADD COLUMN phone_secondary TEXT NULL;
ALTER TABLE customers ADD COLUMN phone_secondary_normalized TEXT NULL;
CREATE INDEX IF NOT EXISTS idx_customers_phone2 ON customers(phone_secondary_normalized);

ALTER TABLE orders ADD COLUMN expires_at TEXT NULL;
ALTER TABLE orders ADD COLUMN hold_type TEXT NOT NULL DEFAULT 'selection' CHECK (hold_type IN ('selection','reservation'));
ALTER TABLE orders ADD COLUMN coupon_id TEXT NULL REFERENCES coupons(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_orders_expires ON orders(status, expires_at);

INSERT OR IGNORE INTO permissions (id, code, resource, action, description) VALUES
 ('perm_customers_read','customers.read','customers','read','Consultar clientes'),
 ('perm_customers_write','customers.write','customers','write','Crear y editar clientes'),
 ('perm_products_read','products.read','products','read','Consultar productos e inventario'),
 ('perm_products_write','products.write','products','write','Crear y editar productos'),
 ('perm_inventory_write','inventory.write','inventory','write','Registrar movimientos de inventario'),
 ('perm_sales_read','sales.read','sales','read','Consultar ventas'),
 ('perm_sales_write','sales.write','sales','write','Crear y gestionar ventas'),
 ('perm_payments_read','payments.read','payments','read','Consultar pagos'),
 ('perm_payments_create','payments.create','payments','create','Registrar pagos recibidos'),
 ('perm_payments_verify','payments.verify','payments','verify','Verificar pagos'),
 ('perm_cash_read','cash.read','cash','read','Consultar caja'),
 ('perm_cash_write','cash.write','cash','write','Abrir/cerrar caja y registrar movimientos'),
 ('perm_reports_read','reports.read','reports','read','Consultar reportes'),
 ('perm_club_read','club.read','club','read','Consultar club'),
 ('perm_club_write','club.write','club','write','Gestionar club'),
 ('perm_users_manage','users.manage','users','manage','Gestionar usuarios y roles'),
 ('perm_settings_manage','settings.manage','settings','manage','Gestionar configuracion'),
 ('perm_audit_read','audit.read','audit','read','Consultar auditoria'),
 ('perm_notifications_read','notifications.read','notifications','read','Consultar notificaciones'),
 ('perm_notifications_write','notifications.write','notifications','write','Gestionar notificaciones');

-- Owner and superadmin: all permissions
INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT 'role_owner', id FROM permissions;
INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT 'role_superadmin', id FROM permissions;

-- admin_general: operational (all except users/settings manage)
INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT 'role_admin_general', id FROM permissions WHERE code NOT IN ('users.manage','settings.manage');

-- sales_staff: limited commercial
INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT 'role_sales_staff', id FROM permissions WHERE code IN (
 'customers.read','customers.write','products.read','sales.read','sales.write',
 'payments.read','payments.create','club.read','notifications.read','notifications.write'
);
