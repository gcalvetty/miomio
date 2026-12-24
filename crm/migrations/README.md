# DB local D1 (Wrangler)

- Local por defecto: `wrangler` persiste el estado en `crm/worker/.wrangler/state` (ignorado por Git) y NO requiere Cloudflare remoto.
- NO ejecutar comandos con `--remote`.
- NO usar `wrangler deploy` en esta etapa.
- NO copiar bases SQLite copiando únicamente el archivo `.sqlite`: el estado puede estar en `.sqlite-wal` / `.sqlite-shm`. Si se requiere preservar o respaldar una base, usar el procedimiento seguro de SQLite (p. ej. `.backup`) o copiar el conjunto completo con la base inactiva.

## Aislamiento dev / test

Miniflare identifica cada base D1 local por el `database_id` del binding (no por `database_name`), y crea un archivo `<hash-del-id>.sqlite` dentro de `.wrangler/state/v3/d1/miniflare-D1DatabaseObject/`. Por eso **dev y test deben tener `database_id` distintos** en `crm/worker/wrangler.jsonc`; dos nombres distintos con el mismo ID comparten físicamente la misma base.

Identificadores **locales y estables** (solo para `--local`; no son identificadores de producción ni habilitan operaciones remotas):

| Entorno | `database_name` | `database_id` local |
| --- | --- | --- |
| dev (raíz) | `mio-mio-crm-dev` | `00000000-0000-0000-0000-000000000000` |
| `env.test` | `mio-mio-crm-test` | `00000000-0000-4000-8000-000000000001` |

Cada entorno posee su propio historial de `d1_migrations` y sus propias tablas. Los identificadores anteriores son marcadores locales: para cualquier operación remota se requieren IDs reales creados expresamente en Cloudflare, lo cual está fuera del alcance de esta etapa.

## Ejecución secuencial (evitar `SQLITE_BUSY`)

Los comandos D1 locales sobre la misma base deben ejecutarse **secuencialmente**. Ejecutar varios `wrangler d1 execute --local` en paralelo, o tener un `wrangler dev` activo mientras se escribe, puede producir `database is locked: SQLITE_BUSY` por contención sobre el archivo SQLite en modo WAL. Antes de migrar o escribir, asegurarse de que no haya otra sesión activa sobre la misma base.

## Comandos locales (desde `crm/worker`)

### dev
```powershell
npx wrangler d1 migrations list mio-mio-crm-dev --local
npx wrangler d1 migrations apply mio-mio-crm-dev --local
npx wrangler d1 execute mio-mio-crm-dev --local --command "SELECT id, note, created_at FROM _crm_smoke;"
```

### test (`--env test`)
```powershell
npx wrangler d1 migrations list mio-mio-crm-test --local --env test
npx wrangler d1 migrations apply mio-mio-crm-test --local --env test
npx wrangler d1 execute mio-mio-crm-test --local --env test --command "SELECT id, note, created_at FROM _crm_smoke;"
```

## Notas de auditoría

`audit_logs` es append-only: los triggers `trg_audit_logs_no_update` y `trg_audit_logs_no_delete` (definidos en `0002_core_business_schema.sql`) abortan cualquier `UPDATE` o `DELETE` ordinario con `SQLITE_CONSTRAINT_TRIGGER`. No desactivar ni eliminar estos triggers.
