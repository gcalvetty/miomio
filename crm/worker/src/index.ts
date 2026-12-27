import { Hono } from "hono";
import { ApiError, AppEnv } from "./util";
import { authRoutes, userRoutes } from "./auth";
import { customerRoutes } from "./customers";
import { catalogRoutes } from "./catalog";
import { salesRoutes, processExpirations } from "./sales";
import { cashRoutes, reportRoutes, processCashAutoClose } from "./cash";
import { clubRoutes } from "./club";
import { portalRoutes } from "./portal";
import { notificationRoutes, auditRoutes, settingsRoutes, dashboardRoutes } from "./misc";

const app = new Hono<AppEnv>();

app.onError((err, c) => {
  if (err instanceof ApiError) {
    return c.json({ error: err.message }, err.status as any);
  }
  console.error("unhandled_error", err);
  return c.json({ error: "Error interno del servidor" }, 500);
});

app.notFound((c) => {
  if (c.req.path.startsWith("/api/")) return c.json({ error: "Ruta no encontrada" }, 404);
  return c.text("Not found", 404);
});

app.get("/api/health", async (c) => {
  let database = { connected: false, smokeRowFound: false, coreSchemaReady: false, mvpSchemaReady: false };
  try {
    const row = await c.env.DB.prepare(
      `SELECT
         (SELECT id FROM _crm_smoke WHERE id = ? LIMIT 1) AS smoke_id,
         (SELECT count(*) FROM d1_migrations WHERE name = ?) AS core_migration_count,
         (SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name = 'roles') AS roles_table_count,
         (SELECT count(*) FROM sqlite_master WHERE type = 'trigger'
            AND name IN ('trg_audit_logs_no_update', 'trg_audit_logs_no_delete')) AS core_trigger_count,
         (SELECT count(*) FROM sqlite_master WHERE type = 'table'
            AND name IN ('orders','payments','cash_sessions','club_members','notifications')) AS mvp_table_count`,
    )
      .bind("smoke-local-0001", "0002_core_business_schema.sql")
      .first<any>();
    database = {
      connected: true,
      smokeRowFound: row?.smoke_id === "smoke-local-0001",
      coreSchemaReady:
        Number(row?.core_migration_count) === 1 &&
        Number(row?.roles_table_count) === 1 &&
        Number(row?.core_trigger_count) === 2,
      mvpSchemaReady: Number(row?.mvp_table_count) === 5,
    };
  } catch {
    database = { connected: false, smokeRowFound: false, coreSchemaReady: false, mvpSchemaReady: false };
  }
  return c.json({
    status: "ok",
    application: "MIO MIO CRM API",
    environment: c.env.ENVIRONMENT ?? "development",
    timestamp: new Date().toISOString(),
    database,
  });
});

app.get("/api/modules", (c) => {
  return c.json({
    modules: [
      { id: "dashboard", name: "Inicio", description: "Resumen operativo del CRM.", status: "active" },
      { id: "customers", name: "Clientes", description: "Registro, edicion y busqueda por CI.", status: "active" },
      { id: "products", name: "Productos e inventario", description: "Catalogo, variantes, stock y movimientos.", status: "active" },
      { id: "sales", name: "Ventas y pagos", description: "Ventas, abonos, verificacion, reservas y cupones.", status: "active" },
      { id: "cash", name: "Caja y reportes", description: "Apertura/cierre, gastos y reportes.", status: "active" },
      { id: "club", name: "MIO MIO CLUB", description: "Miembros, tickets, premios y familiares.", status: "active" },
      { id: "notifications", name: "Notificaciones", description: "Centro interno de notificaciones.", status: "active" },
      { id: "settings", name: "Configuracion", description: "Usuarios, roles, auditoria y ajustes.", status: "active" },
    ],
  });
});

app.route("/api/auth", authRoutes);
app.route("/api/users", userRoutes);
app.route("/api/customers", customerRoutes);
app.route("/api", catalogRoutes);
app.route("/api", salesRoutes);
app.route("/api/cash", cashRoutes);
app.route("/api/reports", reportRoutes);
app.route("/api/club", clubRoutes);
app.route("/api/portal", portalRoutes);
app.route("/api/notifications", notificationRoutes);
app.route("/api/audit", auditRoutes);
app.route("/api/settings", settingsRoutes);
app.route("/api/dashboard", dashboardRoutes);

export default {
  fetch: app.fetch,
  scheduled: async (_event: ScheduledEvent, env: { DB: D1Database }, _ctx: ExecutionContext) => {
    await processExpirations(env.DB);
    await processCashAutoClose(env.DB);
  },
};
