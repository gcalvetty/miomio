# Paquete documental MÍO MÍO CRM

**Versión documental:** 1.4\
**Última actualización:** 29 de diciembre de 2026\
**Estado:** documentación reconstruida y conciliada con la evidencia
disponible. No representa auditoría independiente ni autorización de
despliegue. La versión 1.4 incorpora el estado y la evidencia de E2
(Seguridad y Acceso).

## Artefactos

Contiene cinco artefactos consolidados:

- DOCUMENTO_MAESTRO_REGLAS.md
- MATRIZ_DE_PERMISOS.md
- MATRIZ_DE_SEGURIDAD.md
- REGISTRO_DE_DECISIONES.md
- GUIA_PARA_OPENCODE.md

Este README actúa como índice y resume el estado documental.

## Estado del módulo de entregas

- Permisos aprobados e implementados técnicamente: `owner`, `superadmin`
  y `admin_general` tienen `deliveries.read` y `deliveries.write`;
  `sales_staff` únicamente `deliveries.read` y no tiene
  `deliveries.write`.
- Flujo aprobado e implementado: una entrega por orden; solo órdenes
  `paid` inician una entrega; estados `pending`, `preparing`,
  `dispatched` y `delivered`; despacho opcional; listado, detalle y
  seguimiento mediante bitácora de eventos inmutable; responsable,
  fecha/hora y observaciones internas; confirmar la entrega cambia la
  orden de `paid` a `fulfilled` con actualización atómica de entrega,
  evento y orden; notificaciones exclusivamente internas; integración
  dentro del módulo Ventas.
- Cancelaciones con entregas abiertas (D-34, 29/12/2026): el cliente no
  puede cancelar órdenes; `sales_staff` no tiene permisos para cancelar;
  `owner`, `superadmin` y `admin_general` pueden gestionar excepciones.
  Si una entrega ya fue despachada, no se permite cancelarla desde el CRM
  sin una política específica aprobada. No se elimina ni altera el
  historial de entregas.
- Endpoint `/fulfill` (D-35, 29/12/2026): se mantiene temporalmente por
  compatibilidad y no debe convertirse en una vía alternativa para
  confirmar entregas. La confirmación corresponde al flujo de entregas
  mediante el estado `delivered`; se mantienen los controles de permisos,
  auditoría y transacciones. Su posible eliminación se evaluará
  posteriormente, verificando primero que no existan dependencias.
- Límites: sin tarifas, transportistas, entregas parciales,
  reprogramaciones, devoluciones, comprobantes no aprobados, movimientos
  adicionales de inventario ni reconocimiento automático de ventas; no se
  modifican importes ni pagos; las observaciones internas no son visibles
  para clientes.
- Evidencia de la clausura del 28 de diciembre de 2026, no repetida el 29
  (reportada por OpenCode; no auditoría independiente):
  - SQL directo en D1 temporal aislada: 21/21 PASS (triggers append-only
    de bitácora, bloqueo de UPDATE y DELETE de eventos, transiciones
    inválidas, rollback atómico, rechazo de órdenes no `paid`, unicidad
    de entrega por orden, inmutabilidad de `order_id`, INSERT directo
    `delivered` y terminalidad de `delivered`).
  - API E2E en D1 temporal aislada: 94/94 PASS (incluye idempotencia y
    concurrencia).
  - Permisos/revocación en D1 temporal aislada: 10/10 PASS. Al revocar
    `deliveries.read` a `sales_staff`, `GET /api/deliveries` y
    `GET /api/deliveries/:id` responden 403; el detalle de orden y el
    detalle desde contexto de cliente devuelven `delivery = null`;
    con `deliveries.read`, el propietario ve la entrega.
  - UI de navegador: `admin_general` PASS, `superadmin` PASS y
    `sales_staff` solo lectura PASS (acceso, listado, detalle,
    seguimiento, acciones autorizadas, estado de carga, error recuperable
    y navegación a la orden).
  - Build y lint en `crm/web`: PASS.
- Evidencia previa a la clausura, no repetida: regresión de cambios de
  prendas 69/69 PASS (no se modificó código compartido); UI propietario
  PASS.

## Estado de E2 --- Seguridad y Acceso (29/12/2026)

E2 fue autorizada expresamente (incluido commit, push y merge) y se
implementó sin proveedor de autenticación de pago, sin dependencias con
facturación y sin credenciales reales.

- Implementado en backend (`crm/worker/src/auth.ts`, `mfa.ts`, `util.ts`,
  `index.ts`, `portal.ts`, `misc.ts`, `cash.ts`): autenticación
  administrativa con login en dos pasos, MFA TOTP RFC 6238 obligatoria
  para `owner`, `superadmin`, `admin_general` y roles con
  `users.manage`/`settings.manage`, códigos de recuperación de un solo
  uso, sesiones administrativas de 8 h absolutas y 60 min de
  inactividad con token almacenado solo como hash, listado/revocación de
  sesiones, cambio de contraseña con revocación, recuperación de
  contraseña con código de recuperación y recuperación de MFA con
  contraseña actual más código, bloqueo por intentos, anti-replay TOTP,
  cabeceras de seguridad/CSP/`no-store`, CSRF/Origin y Content-Type,
  auditoría append-only con redacción de secretos, y portal de clientes
  separado con respuesta OTP uniforme, rate-limit y `dev_code` solo en
  entorno `development`.
- Implementado en frontend (`crm/web/src/App.tsx`, `types.ts`,
  `modules/Settings.tsx`): login con paso MFA, recuperación de
  contraseña/MFA, enrolamiento MFA obligatorio con visualización única de
  códigos de recuperación, pantalla de Seguridad (sesiones, MFA,
  contraseña) y ocultamiento de `/api/settings` sin `settings.manage`.
- Migración `0007_security_e2.sql`: columnas MFA/sesión, `last_seen_at`
  en `customer_sessions`, tablas `mfa_challenges`,
  `user_recovery_codes` y `portal_otp_requests`, y triggers append-only
  de `audit_logs`. No altera los permisos de entregas (D-31).
- Evidencia en D1 temporal aislada (`crm/tests/e2/security-e2.test.mjs`):
  78/78 PASS, 0 FAIL (cabeceras/CSRF, bootstrap, MFA TOTP y códigos de
  recuperación, anti-replay, sesiones/revocación, RBAC/escalada de
  privilegios, recuperación y concurrencia, portal/anti-enumeración,
  auditoría/privacidad, integridad SQLite/triggers/matriz D-31 y
  aislamiento del entorno `test` sin `dev_code`). Log de la corrida final
  en `C:\Users\gcalv\AppData\Local\Temp\opencode\e2-security-test-run6.log`.
- Otros controles ejecutados: `npm run build` y `npm run lint` en
  `crm/web` PASS; `wrangler deploy --dry-run` en `crm/worker` PASS;
  `git diff --check` sin errores; revisión de secretos sin credenciales
  reales en el código ni en las pruebas.
- Límites y pendientes: no se desplegó a producción ni se consultó el
  estado remoto; `0007_security_e2.sql` solo se aplicó en D1 temporales
  aisladas de prueba (la D1 local persistente de desarrollo sigue en
  `0001`–`0006` y la de pruebas en `0001`–`0002`); no se modificó la D1
  local persistente. Quedan pendientes de decisión/acceso D-16 (proveedor
  de auth), D-18 (acceso de emergencia/recuperación operativa), D-29
  (retención/revisión jurídica) y D-30 (topología de entornos); los
  plazos de retención de auditoría no están automatizados. La prueba de
  E2 reportada por OpenCode no constituye auditoría independiente.

## Estado de migraciones (verificación de solo lectura al 28/12/2026)

| Migración | D1 local `mio-mio-crm-dev` (desarrollo, `9ba2b04...sqlite`) | D1 local `mio-mio-crm-test` (pruebas, `37202af...sqlite`) | D1 temporales aisladas de pruebas | Estado remoto |
| --- | --- | --- | --- | --- |
| `0005_order_exchanges.sql` | Aplicada | No aplicada (`0001`–`0002`) | Aplicada | No consultado |
| `0006_order_deliveries.sql` | Aplicada | No aplicada (`0001`–`0002`) | Aplicada | No consultado |
| `0007_security_e2.sql` | No aplicada (`0001`–`0006`) | No aplicada (`0001`–`0002`) | Aplicada | No consultado |

Identificación de bases: `crm/worker/wrangler.jsonc` define
`mio-mio-crm-dev` con ID local `00000000-0000-0000-0000-000000000000`
(entorno por defecto) y `mio-mio-crm-test` con ID local
`00000000-0000-4000-8000-000000000001` (`env.test`). Las consultas
`wrangler d1 execute DB --local` (sin `--env`, ID de desarrollo)
mostraron `0001`–`0004` en `9ba2b04...sqlite`; con `--env test` (ID de
pruebas) mostraron `0001`–`0002` en `37202af...sqlite`. Sobre la base de
desarrollo se aplicaron `0005` y `0006` en orden mediante
`wrangler d1 migrations apply mio-mio-crm-dev --local`; la lista de
desarrollo quedó sin migraciones pendientes y la de pruebas sigue
mostrando `0003`–`0006` pendientes.

Respaldo previo a las migraciones: directorio
`C:\Users\gcalv\AppData\Local\Temp\opencode\mio-crm-d1-dev-backup-20261228-212401\`
con base de 634 880 bytes, `metadata.sqlite` y `MANIFEST.json`; fecha
2026-12-28 21:24:01; método sqlite3 online backup API desde origen en
solo lectura más copia de metadatos; `PRAGMA integrity_check = ok`. Se
probó la restauración en una copia aislada sin restaurar la base de
desarrollo.

Verificación posterior de desarrollo: `PRAGMA integrity_check = ok`;
`PRAGMA foreign_key_check` sin filas; `d1_migrations` con `0001`–`0006`;
tablas `order_exchanges`, `order_exchange_items`, `order_deliveries` y
`order_delivery_events` presentes; 7 triggers del módulo de entregas;
permisos `deliveries.read` y `deliveries.write` asignados según D-31; sin
filas en las tablas nuevas ni datos ficticios; recuentos comerciales
previos preservados. La D1 local persistente de pruebas no cambió
(`0001`–`0002`; hash del archivo principal `1d859a...` sin cambios). El
estado remoto no se consultó por restricción expresa de esta tarea.

## Pendientes

No quedan pendientes de decisión sobre cancelaciones con entregas abiertas
ni sobre `/fulfill`: ambos puntos quedaron resueltos por D-34 y D-35 el 29
de diciembre de 2026. La eventual eliminación de `/fulfill` queda sujeta a
evaluar dependencias y a autorización posterior.

En la clausura del 28 de diciembre de 2026 no se modificó código ni
archivos de migración; se aplicaron `0005` y `0006` en la D1 local
persistente de desarrollo tras respaldo verificado y se actualizó esta
documentación. No se tocó producción, la tienda pública ni la D1
persistente de pruebas.

La actualización documental 1.3 del 29 de diciembre de 2026 solo modificó
los seis documentos oficiales; no tocó código, configuración, migraciones
ni bases de datos, y no ejecutó pruebas. La actualización 1.4 del 29 de
diciembre de 2026 documenta E2 e incorpora la evidencia reportada de las
pruebas E2 ejecutadas en D1 temporal aislada. El estado remoto no se
consultó y no se aplicó `0007` en bases persistentes.
