import { Hono } from "hono";

type Bindings = {
  DB: D1Database;
  ENVIRONMENT?: string;
};

type DatabaseHealth = {
  connected: boolean;
  smokeRowFound: boolean;
  coreSchemaReady: boolean;
};

const app = new Hono<{ Bindings: Bindings }>();

const modules = [
  {
    id: "dashboard",
    name: "Inicio",
    description: "Resumen general y estado del sistema.",
    status: "active",
  },
  {
    id: "catalog",
    name: "Catálogo",
    description: "Consulta y gestión de productos cuando el módulo esté habilitado.",
    status: "planned",
  },
  {
    id: "orders",
    name: "Pedidos",
    description: "Registro manual de pedidos recibidos por WhatsApp (MVP-A).",
    status: "planned",
  },
  {
    id: "customers",
    name: "Clientes",
    description: "Directorio de clientes para seguimiento comercial.",
    status: "planned",
  },
  {
    id: "settings",
    name: "Configuración",
    description: "Usuarios, roles y ajustes del sistema.",
    status: "planned",
  },
] as const;

app.get("/api/health", async (c) => {
  let database: DatabaseHealth = {
    connected: false,
    smokeRowFound: false,
    coreSchemaReady: false,
  };

  try {
    // Solo lectura: 0001 aporta _crm_smoke; 0002 aporta d1_migrations,
    // las tablas de negocio y los triggers append-only de audit_logs.
    const row = await c.env.DB.prepare(
      `SELECT
         (SELECT id FROM _crm_smoke WHERE id = ? LIMIT 1) AS smoke_id,
         (SELECT count(*) FROM d1_migrations WHERE name = ?) AS core_migration_count,
         (SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name = 'roles') AS roles_table_count,
         (SELECT count(*) FROM sqlite_master
            WHERE type = 'trigger'
              AND name IN ('trg_audit_logs_no_update', 'trg_audit_logs_no_delete')) AS core_trigger_count`
    )
      .bind("smoke-local-0001", "0002_core_business_schema.sql")
      .first<{
        smoke_id: string | null;
        core_migration_count: number;
        roles_table_count: number;
        core_trigger_count: number;
      }>();
    database = {
      connected: true,
      smokeRowFound: row?.smoke_id === "smoke-local-0001",
      coreSchemaReady:
        Number(row?.core_migration_count) === 1 &&
        Number(row?.roles_table_count) === 1 &&
        Number(row?.core_trigger_count) === 2,
    };
  } catch {
    // Local DB may exist but migrations may not have been applied yet.
    database = { connected: false, smokeRowFound: false, coreSchemaReady: false };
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
    modules,
  });
});

export default app;
