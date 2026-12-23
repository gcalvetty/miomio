import { Hono } from "hono";

const app = new Hono();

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

app.get("/api/health", (c) => {
  return c.json({
    status: "ok",
    application: "MIO MIO CRM API",
    environment: "development",
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/modules", (c) => {
  return c.json({
    modules,
  });
});

export default app;
