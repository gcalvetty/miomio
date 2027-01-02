# Paquete documental MÍO MÍO CRM

**Versión documental:** 1.11\
**Última actualización:** 1 de enero de 2027\
**Estado:** documentación reconstruida y conciliada con la evidencia
disponible. No representa auditoría independiente ni autorización de
despliegue. La versión 1.4 incorporó el estado y la evidencia de E2
(Seguridad y Acceso); la 1.5 agrega el estado y la evidencia de E3
(Catálogo) y explicita los bloqueos de D-01, D-02 y D-03; la 1.6 incorpora
la aprobación documental de D-03.1 a D-03.12 y el contrato consolidado
`CONTRATO_CATALOGO_CSV_JSON.md`; la 1.7 corrige la consolidación para
distinguir decisiones aprobadas, definiciones contractuales, propuestas
técnicas pendientes e implementación pendiente; la 1.8 registra la política
monetaria global A (D-36, 31/12/2026), alinea D-03.6 y `catalog.v1` en
tratamiento ALIGN y resuelve documentalmente la contradicción con el Plan
Maestro 6.4, sin cambios técnicos; la 1.9 registra la aprobación documental
de D-30 (Alternativa B: desarrollo y pruebas locales y producción remota
única, sin staging remoto), con implementación y verificación de producción
pendientes y sin cambios técnicos; la 1.10 consolida la Fase 1.2:
D-05 Alternativa C aceptada, política aprobada de cambios sensibles y doble
control, política conceptual aprobada de exportación de catálogo, D-18,
recomendación técnica de D-16 y controles de auditoría D-29, sin
implementación. La implementación de importación y exportación CSV/JSON
sigue pendiente.

## Artefactos

Contiene cinco artefactos consolidados y, desde la versión 1.6, el
contrato consolidado de catálogo:

- DOCUMENTO_MAESTRO_REGLAS.md
- MATRIZ_DE_PERMISOS.md
- MATRIZ_DE_SEGURIDAD.md
- REGISTRO_DE_DECISIONES.md
- GUIA_PARA_OPENCODE.md
- CONTRATO_CATALOGO_CSV_JSON.md (contrato `catalog.v1`, aprobado
  documentalmente; implementación pendiente)

`PROPUESTA_CONTRATO_CATALOGO_CSV_JSON.md` se conserva sin modificar como
antecedente del 29 de diciembre de 2026.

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
  local persistente. D-16, D-18 y D-29 conservan su estado parcial con la
  consolidación F1.2 (ver sección F1.2: D-16 recomendación técnica de
  mantener autenticación interna de E2; D-18 autoridad técnica y comercial
  separadas; D-29 controles de auditoría consolidados, plazo definitivo
  sujeto a revisión jurídica y de privacidad); D-30 (topología de entornos)
  quedó aprobada documentalmente el 31/12/2026 (ver estado D-30). Los
  plazos de retención de auditoría no están automatizados. La prueba de E2
  reportada por OpenCode no constituye auditoría independiente.

## Estado de E3 --- Catálogo (29/12/2026)

> Nota de la actualización 1.6 (30/12/2026): el bloqueo por D-03 descrito
> en esta sección corresponde al estado del 29/12/2026. D-03 fue aprobada
> documentalmente el 30/12/2026; la importación/exportación CSV/JSON sigue
> pendiente de implementación y autorización expresa. Ver "Estado de D-03".

E3 fue autorizada dentro de su alcance controlado (incluido commit, push
y merge en `main`) sin desplegar a producción, sin tocar la tienda
pública ni Google Sheets real, y sin modificar stock ni movimientos de
inventario.

- Reglas tomadas como referencia (aprobadas): 047 (gestión de inventario
  y almacenes), 048 (gestión de precios, tarifas y políticas comerciales)
  y 066 (importación/exportación CSV/JSON: validación, vista previa,
  auditoría y permisos). E3 respetó el límite de 047 de no agregar
  movimientos de inventario, mantuvo los campos de precio/costo existentes
  conforme a 048 y no implementó importación/exportación de 066 por el
  bloqueo de D-03. Decisiones rectoras: D-01, D-02 y D-03.
- Implementado en backend (`crm/worker/src/catalog.ts`):
  - Endurecimiento de acceso: `GET /api/images/*` exige autenticación y
    `products.read`, y solo sirve claves bajo el prefijo `products/`;
    `GET /api/categories` exige `products.read`; el resto de rutas de
    catálogo mantiene `requireAuth` y permisos `products.read`,
    `products.write` o `inventory.write` según la acción.
  - Validación y creación atómica: categoría activa, nombre, precio y
    costo; validación de tallas (lista permitida para ropa; talla libre
    para peluches); variantes normalizadas y con código único por
    producto; SKU único; rechazo de variantes duplicadas dentro de la
    solicitud; inserción de producto y variantes en un solo lote D1 y
    conflicto 409 ante unicidad (incluidas altas concurrentes).
  - Edición controlada: `PATCH /api/products/:id` valida SKU único,
    estado, precio, costo y categoría; un cambio de categoría verifica que
    las variantes existentes sean compatibles antes de modificar; audita
    antes/después con campos modificados. `PATCH /api/variants/:id`
    permite talla, color, `variant_code`, stock mínimo y estado activo,
    rechaza explícitamente `stock_qty` y `product_id`, y audita
    antes/después. `POST /api/products/:id/images` valida URLs
    `http(s)` o internas `/api/images/products/...` y audita el alta.
  - Las operaciones de edición del catálogo no alteran `stock_qty` ni
    crean movimientos de inventario; no se agregaron movimientos,
    descuentos automáticos de stock ni lógica de tienda.
- Implementado en frontend (`crm/web/src/modules/Catalog.tsx`): edición
  de variante (talla, color, stock mínimo y variante activa) visible solo
  con `products.write`; el ajuste de stock sigue separado y condicionado a
  `inventory.write`; la UI aclara que el stock disponible no se edita en
  esa pantalla.
- Pruebas (`crm/tests/e3/catalog-e3.test.mjs`) en D1 temporal aislada
  (`--persist-to`, `wrangler dev --local`, datos ficticios): 27/27 PASS,
  0 FAIL. Cubren bootstrap con MFA, denegación por defecto, RBAC de
  catálogo, consulta y filtros, creación/validación, rechazo de duplicados
  y concurrencia, edición con auditoría, variantes, imágenes por URL y
  multipart en R2 local, acceso autenticado a imágenes, integridad SQLite
  y llaves foráneas, migraciones `0001`–`0007`, stock/movimientos
  intactos y aislamiento de la D1 temporal. Log de la corrida final en
  `C:\Users\gcalv\AppData\Local\Temp\opencode\e3-catalog-test-run2.log`.
  La evidencia es reportada por OpenCode y no constituye auditoría
  independiente.
- Controles adicionales: `npm run build` y `npm run lint` en `crm/web`
  PASS; `npx wrangler deploy --dry-run --outdir <tmp>` en `crm/worker`
  PASS; `git diff --check` sin errores; sin dependencias nuevas ni
  credenciales reales.
- Migraciones: E3 no agrega migraciones nuevas ni requiere cambios de
  esquema; se mantiene `0001`–`0007`. Las pruebas E3 solo aplicaron las
  migraciones en D1 temporales aisladas; no se modificaron las D1
  persistentes de desarrollo ni de pruebas.
- Bloqueado por D-03 (contrato definitivo CSV pendiente): no se implementó
  importador CSV/JSON ni staging/deduplicación/idempotencia de importación
  porque faltan definiciones aprobadas: (1) columnas obligatorias y
  opcionales con nombres y tipos exactos para producto, variante y
  categoría en CSV/JSON; (2) identificadores estables y claves externas
  (rol de SKU, `variant_code`, ID interno y relación con Sheets/tienda);
  (3) mapeos y transformaciones de campos (códigos de categoría, tallas,
  formato de precio/costo, color, descripción, URLs de imagen y
  agrupación producto-variantes); (4) regla de resolución de duplicados
  (clave de duplicado, acción skip/update/merge/reject, precedencia y
  conflictos); y (5) formato de archivo, límites, flujo de vista
  previa/confirmación y responsable de aprobar la importación. No se
  inventaron columnas, identificadores, mapeos ni reglas de duplicados;
  `/api/imports` no existe (404 verificado en la suite).
- Bloqueado por D-01: D1 no se declara fuente de verdad del catálogo;
  Google Sheets conserva la autoridad inicial y no se realizó corte ni
  migración de datos comerciales reales. Bloqueado por D-02: no se
  implementó sincronización con la tienda ni se modificaron archivos de la
  tienda pública.
- Pendientes que condicionan alcance: D-16, D-18 y D-29 conservan su
  estado parcial con la consolidación F1.2; D-05 quedó con la Alternativa C
  aceptada en F1.2 (permisos granulares progresivos, sin aprobar la matriz
  de asignación); D-30 quedó aprobada documentalmente el 31/12/2026 (ver
  estado D-30); reglas 028, 063, 064 y 065 pendientes; 032 y 062 en
  conflicto documental; 004 con cotejo pendiente.

## Estado de D-03 --- Contrato de catálogo CSV/JSON (actualización 1.9, 31/12/2026)

**Actualización documental 1.7 (corrección de coherencia), 1.8 (alineación
monetaria) y 1.9 (consolidación F1.2).** El usuario aprobó el 30 de
diciembre de 2026 las doce decisiones D-03.1 a D-03.12. El contrato
consolidado está en `CONTRATO_CATALOGO_CSV_JSON.md` (documento 1.2;
documento 1.3 desde la alineación monetaria del 31/12/2026, documento 1.4
desde la coherencia D-30 y documento 1.5 desde la consolidación F1.2 del
31/12/2026, esquema `catalog.v1`); `PROPUESTA_CONTRATO_CATALOGO_CSV_JSON.md`
se conserva intacta como antecedente. La política monetaria global A
(D-36) alinea D-03.6 y el contrato en tratamiento ALIGN, sin excepción
monetaria independiente. La consolidación F1.2 acepta D-05 Alternativa C,
aprueba la política de cambios sensibles y el doble control, aprueba la
política conceptual de exportación (`catalog.export` para `owner`; los
demás sin permiso por defecto) y mantiene pendiente la asignación de
`catalog.import`, `catalog.import.review` y `catalog.import.approve`; la
matriz de F1.2-CATALOG-RBAC-04 sigue siendo propuesta no aprobada.

- **Aprobado documentalmente:** campos mínimos del origen `id`, `nombre`,
  `categoria`, `precio`, `activo`; IDs internos D1 como identidad
  principal y `external_id_map` futuro; verificación de estabilidad de
  `id`/`submission_id`; categorías de origen y comerciales diferenciadas
  sin mapeo automático; CSV con una fila por variante y agrupación bajo
  producto mediante identificadores externos verificados y reglas de
  consistencia; precios y costos enteros en BOB para `catalog.v1` (ALIGN
  a la política monetaria global A, D-03.6/D-36), sin redondeo,
  conversión, centavos ni inferencia de costo; importación sin tocar
  inventario; `url_imagen` como referencia externa sin descarga, copia ni
  eliminación automática; campos sin destino conservados en
  reporte/staging; clasificación de registros, duplicados y conflictos;
  vista previa y confirmación antes de actualizar, sin sobrescritura
  automática ni borrado por ausencia; idempotencia, atomicidad,
  concurrencia y auditoría; límites iniciales 5 MB, 1.000 registros, 60
  segundos y una importación simultánea por usuario; permisos
  `catalog.import`, `catalog.import.review`, `catalog.import.approve` y
  `catalog.export` con separación de funciones.
- **Propuestas técnicas pendientes de validación (no aprobadas):** nombres
  canónicos como `product_external_id`, `variant_code`, `product_name` o
  `product_status` y reglas concretas de obligatoriedad/unicidad;
  protocolo de URL de imágenes; correspondencia `activo`→estado interno;
  estrategia concreta de actualización (`create_only`, `stale`, hash, etc.);
  parámetros técnicos 10.000 filas/variantes, 5.000 productos, 64
  columnas, profundidad JSON 6, paginación 100–200 y longitudes de campo;
  representación CSV/JSON de imágenes. Nada de esto se presenta como
  decisión aprobada.
- **Implementación pendiente:** importador/exportador, endpoints, UI,
  tablas futuras (`external_id_map`, `integration_runs`,
  `integration_operations`, `data_conflicts`, `stock_mirror`), permisos
  en RBAC, asignación de roles, auditoría de importación/exportación,
  validaciones y pruebas. Nada de esto fue implementado ni autorizado por
  esta consolidación.
- **Pendientes de verificación:** estructura y contenido real de Google
  Sheets, Apps Script y Drive; unicidad, estabilidad e inmutabilidad de
  `id` y persistencia de `submission_id`; URLs reales de imagen; volumen
  real; cuotas Cloudflare/D1 (D-20).
- **Pendientes de decisión/definición:** tabla de correspondencia de
  categorías; ampliación de tallas D1 (`6-12M`, `1`); nombres canónicos y
  reglas de campo; correspondencia de `activo`; protocolo de URL;
  estrategia concreta de actualización; asignación de `catalog.import`,
  `catalog.import.review` y `catalog.import.approve` a roles; extensión de
  esquema para campos sin destino; nuevos `source_system`; retención de
  staging/reportes (D-29). La unidad menor y la política monetaria global
  ya no son pendientes: quedaron resueltas por la política A (D-36) el
  31/12/2026. El doble control y la política de cambios sensibles quedaron
  aprobados en F1.2; la política conceptual de exportación asigna
  `catalog.export` a `owner`.
- **Sin cambios:** D-01 (Sheets conserva la autoridad inicial), D-02
  (integración con la tienda pendiente), D-19, D-20, D-25 y D-27. D-05
  quedó con la Alternativa C aceptada en F1.2; D-29 conserva su estado
  parcial con los controles de auditoría consolidados en F1.2; D-30 quedó
  aprobada documentalmente el 31/12/2026 (ver estado D-30), sin implementar
  la topología. R2 sigue como destino previsto no implementado; E4 no está
  autorizada. No se modificó código, migraciones, configuración ni
  `.gitignore`.

### Política monetaria global A (D-36, 31/12/2026)

Autoridad vigente aprobada por el propietario el 31/12/2026: MÍO MÍO CRM
usa importes enteros en BOB, sin centavos en el modelo monetario, con
alcance monetario actual solo BOB y sin multimoneda ni conversión
automática. Seis confirmaciones comerciales aprobadas:

1. Los precios y costos fraccionarios se rechazan y se envían a revisión,
   sin redondeo automático.
2. Los precios y costos del negocio se expresan en enteros BOB, separando
   precio y costo y sin inferir el costo desde el precio.
3. El anticipo de reserva del 60 % se redondea hacia arriba al siguiente
   boliviano entero, equivalente a `Math.ceil(total * 60 / 100)`, con
   vigencia de 24 horas.
4. Los cupones, descuentos y premios fijos se expresan en enteros BOB; los
   descuentos porcentuales futuros requieren decisión independiente.
5. El alcance monetario actual es solo BOB, sin multimoneda ni conversión
   automática.
6. Los archivos `catalog.v1` con importes ambiguos, fraccionarios o moneda
   no identificada se rechazan o revisan sin convertir ni redondear
   automáticamente y sin asumir BOB si la moneda de origen no está
   identificada.

`catalog.v1` queda en tratamiento ALIGN sin excepción monetaria
independiente. La contradicción con el Plan Maestro V1.4.1, sección 6.4
(unidad menor con moneda explícita) quedó resuelta documentalmente a favor
de la política A; la sección 6.4 refleja la política vigente y conserva
la trazabilidad de la propuesta anterior desplazada. No se modificó
código, D1, API, UI, migraciones ni `.gitignore`; la implementación de
`catalog.v1` sigue pendiente y no autorizada.

## Estado de D-30 --- Topología de entornos y barreras de producción (actualización 1.9, 31/12/2026)

**Decisión aprobada documentalmente el 31/12/2026; implementación y
verificación en producción pendientes.** Se aprueba la Alternativa B:
desarrollo y pruebas exclusivamente locales, una única instancia remota de
producción, sin staging remoto, y separación estricta de configuraciones,
credenciales, secretos, bases de datos y recursos por entorno. La ausencia
de staging remoto se acepta como limitación consciente, compensada con
controles previos obligatorios y evidencia verificable.

- **Desarrollo y pruebas locales:** D1 independientes, datos ficticios
  aislados, R2 local simulado sin acceso a recursos productivos, sin
  secretos ni bindings productivos y sin posibilidad de modificar datos
  reales. Pruebas con `crons: []` o equivalente explícito; cada entorno
  sobrescribe explícitamente bindings, variables y triggers y no depende de
  la herencia del nivel superior de Wrangler.
- **Producción remota:** Worker y D1 productivos independientes; R2 solo si
  D-19 se resuelve y existe autorización expresa; secretos exclusivos;
  `ENVIRONMENT=production` explícito; dominio independiente de la tienda
  pública, pendiente de decisión. No se habilitan datos reales hasta
  cumplir seguridad y respaldo.
- **Fallo cerrado:** configuración productiva explícita; `ENVIRONMENT=production`
  obligatorio en despliegue; rechazo de operaciones productivas si falta,
  está vacío o es incorrecto; `AUTH_ENCRYPTION_KEY` obligatoria como
  secreto requerido de producción; prohibición absoluta de la clave local
  fija o fallback equivalente; bindings, variables y secretos
  independientes; validaciones en despliegue y ejecución; una configuración
  incompleta no se degrada a desarrollo. Debe demostrarse que falla de
  forma segura.
- **Barrera frente a la tienda pública:** despliegues del CRM solo desde
  `crm/worker/`, configuración Wrangler específica del CRM, credenciales de
  mínimo privilegio y prohibición de aplicar accidentalmente el
  `wrangler.jsonc` raíz. No se modifica ni despliega la tienda pública desde
  esta topología.
- **Dominio, frontend y API:** dominio pendiente; preferencia por frontend
  y API bajo el mismo origen del CRM (`/api` encaminada al Worker). Cualquier
  separación requiere propuesta específica de CORS, cookies, credenciales,
  CSRF, dominios permitidos y exposición de endpoints. No se autoriza
  registrar dominios, modificar DNS ni publicar rutas.
- **Evidencia mínima bloqueante antes de exponer producción:** D-16
  resuelto y D-18 cerrado en flujo operativo y acceso de emergencia, o
  controles equivalentes aprobados expresamente; inventario de hostnames,
  dominios, previews, `workers.dev` y versiones; pruebas negativas de acceso
  alternativo; ausencia de bindings y secretos productivos en desarrollo y
  pruebas; T2 definido, probado y con restauración aislada verificada;
  procedimiento de migración documentado con respaldo, autorización y
  registro; medición de cuotas, CPU y consumo con umbrales y alertas;
  custodia, acceso, rotación y revocación de secretos; configuración
  productiva explícita y fallo cerrado verificados; separación comprobada
  del despliegue del CRM respecto de la tienda pública. La falta de
  cualquiera impide considerar autorizada la exposición.
- **Respaldos:** regla 080 —copias diarias, retención de 30 días, copia
  semanal independiente, cifrado, acceso restringido, pruebas de
  restauración aislada, RPO 24 h y RTO 8 h—. Time Travel gratuito de D1
  (7 días) no sustituye T2. No se expondrá producción con datos reales hasta
  que T2 esté definido, verificado y probado, salvo excepción expresa del
  propietario. Cualquier pago, suscripción o contratación requiere
  autorización previa; retención y eliminación sujetas a D-29.
- **Cron:** solo en producción cuando su función esté aprobada; pruebas con
  `crons: []` o equivalente explícito; sin herencia accidental. La
  configuración actual `* * * * *` debe revisarse antes de cualquier
  despliegue.
- **Migraciones:** validación local, revisión de compatibilidad y riesgos,
  respaldo previo, autorización expresa, ejecución controlada, registro de
  versión/resultado/evidencia, verificación posterior y recuperación
  documentada. No se ejecutan migraciones por esta decisión.
- **Costos:** solo servicios y cuotas gratuitas; no se autoriza activar
  planes Paid, contratar servicios o suscripciones, incorporar dependencias
  pagas, habilitar facturación automática ni aceptar checkout sin
  autorización. D-20 (Cuotas y servicios Cloudflare) sigue pendiente de
  verificación. Si un requisito no puede cumplirse con coste cero, se
  documenta y se solicita decisión sin reducir silenciosamente el requisito.
- **Limitaciones de Alternativa B:** sin staging remoto no se valida
  previamente configuración remota, DNS, Access, previews, bindings,
  migraciones remotas ni límites y consumo real; la compatibilidad
  local-producción debe verificarse explícitamente y los riesgos documentarse
  antes de cada exposición o cambio relevante. No se autoriza crear staging
  ni recursos adicionales.
- **Dependencias que no se cierran:** D-19, D-20, D-25 y D-27 conservan su
  estado. D-05 cuenta con la Alternativa C aceptada en F1.2; D-16, D-18 y
  D-29 conservan su estado parcial con la consolidación F1.2. D-30 no
  cierra ninguna de ellas.
- **Alcance:** exclusivamente arquitectónico y documental. No autoriza
  modificar código o configuración, Wrangler o variables de entorno, crear o
  modificar Workers, D1, R2, dominios o recursos Cloudflare, configurar
  secretos o credenciales, migrar o modificar bases de datos, desplegar o
  publicar servicios, cambiar la tienda pública o su PWA, implementar
  importación/exportación de catálogo, ni iniciar E4, E5 u otra etapa o
  decisión pendiente.

La aprobación no implica topología implementada, producción habilitada,
recursos creados, respaldos T2 disponibles, seguridad productiva verificada
ni autorización para E4/E5. El Plan Maestro local en `docs/plan-trabajo/`
permanece ignorado por Git y fuera de esta consolidación.

## Consolidación F1.2 --- RBAC y seguridad (actualización 1.10, 31/12/2026)

**Alcance documental; no implementa permisos, endpoints, migraciones ni
controles y no inicia E4/E5.** Consolida las decisiones del propietario de
la Fase 1.2 en los siete documentos oficiales (detalle en
`REGISTRO_DE_DECISIONES.md`, sección 13):

- **D-05 --- Alternativa C aceptada:** RBAC fijo y extensible por fases.
  Mantener los roles fijos actuales; corregir primero las brechas y
  contradicciones; permisos granulares por acción y objeto progresivos;
  alcance por objeto, sucursal u otras dimensiones solo con necesidad de
  negocio definida; administración configurable de roles únicamente en
  fase posterior si se justifica; no implementar ahora RBAC configurable
  completo. No aprueba matrices ni asignaciones concretas.
- **D-03.12 --- Permisos de catálogo:** cuatro códigos aprobados
  (`catalog.import`, `catalog.import.review`, `catalog.import.approve`,
  `catalog.export`); separación preparar / revisar / aprobar / ejecutar /
  exportar; preparar no equivale a aprobar; aprobar no equivale a ejecutar;
  la ejecución respeta permisos de escritura y controles D-03. Asignación
  de los tres primeros a `owner`, `superadmin`, `admin_general` y
  `sales_staff` pendiente de aprobación expresa; la matriz de
  F1.2-CATALOG-RBAC-04 sigue siendo propuesta no aprobada.
- **Cambios sensibles manuales (aprobada):** ordinarios con
  `products.write`; sensibles requieren aprobación previa del propietario;
  aprobación y ejecución registradas por separado; sin aprobación
  disponible no se ejecuta; inventario mantiene su circuito independiente
  con `inventory.write`. Sensibles como mínimo: precio de venta, costo,
  estados comerciales de productos y variantes, stock mínimo y parámetros
  comerciales equivalentes, creación de productos o variantes con precios y
  costos.
- **Doble control (aprobado):** quien aprueba no puede ejecutar su propia
  aprobación; aprobador y ejecutor usuarios distintos; cuentas
  individuales; registro de solicitud, aprobación, ejecución, identidad,
  fecha, hora y motivo; sin segundo usuario disponible la operación queda
  pendiente; sin excepciones automáticas ni aprobaciones retroactivas. No
  se exige que solicitante, aprobador y ejecutor sean siempre tres personas
  distintas.
- **D-18 (aprobado):** `superadmin` mantiene autoridad técnica y de
  recuperación, que no concede aprobación comercial; `admin_general` sin
  facultades comerciales de aprobación por defecto; sin propietario
  disponible las aprobaciones comerciales quedan pendientes; suplencia
  comercial requiere designación expresa del propietario con identidad
  individual, alcance y vigencia definidos; la recuperación técnica no es
  vía alternativa de aprobación comercial. Flujo operativo y acceso de
  emergencia pendientes.
- **Exportación (política conceptual aprobada):** `owner` puede exportar
  mediante `catalog.export`; `superadmin`, `admin_general` y `sales_staff`
  sin permiso por defecto; toda exportación registrada en auditoría; no
  modifica Google Sheets, tienda pública ni catálogo; excluye secretos,
  datos internos y registros de demostración; neutraliza fórmulas CSV.
  Implementación no autorizada.
- **D-16 (recomendación técnica):** mantener la autenticación interna de E2
  para cuentas administrativas; no introducir ahora proveedor externo de
  identidad administrativa; no rehacer MFA, sesiones, recuperación ni
  controles ya implementados; mantener acceso de clientes separado del
  personal; proveedor real de WhatsApp OTP para clientes sujeto a
  evaluación específica de coste, privacidad, disponibilidad y condiciones
  de uso. No contratar ni integrar proveedores; D-16 sigue pendiente en lo
  formal.
- **D-29 (controles consolidados):** auditorías append-only; sin
  modificación ni eliminación ordinaria; acceso restringido por permisos
  autorizados; consultas sensibles trazadas; no habilitar eliminación
  automática por antigüedad mientras no exista política de conservación
  aprobada; plazo definitivo y disposición documental sujetos a revisión
  jurídica y de privacidad; no inventar 12 meses ni declarar conservación
  indefinida; regla 080 de respaldos separada de la retención de
  auditorías. D-29 no está cerrada en aspectos jurídicos.
- **Límites:** no autoriza implementar funcionalidades, modificar código,
  Worker, frontend, backend ni migraciones, ni tocar D1, R2, Cloudflare,
  dominios, secretos, cuentas o proveedores; no modifica la tienda pública
  ni Intelligence Lab.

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

La actualización 1.5 del 29 de diciembre de 2026 documenta E3 (Catálogo)
e incorpora la evidencia reportada de la suite E3 en D1 temporal aislada.
No se agregó migración ni se modificaron las D1 persistentes; no se
consultó el estado remoto ni se desplegó a producción. La importación
CSV/JSON y la sincronización con la tienda permanecen bloqueadas por
D-03, D-01 y D-02, respectivamente.

La actualización 1.6 del 30 de diciembre de 2026 registra la aprobación
documental de D-03 (D-03.1–D-03.12) y el contrato consolidado; la
importación/exportación CSV/JSON sigue pendiente de implementación y
autorización expresa. D-01 y D-02 conservan su estado. No se modificó
código, migraciones, configuración ni bases de datos.

La actualización 1.7 del 30 de diciembre de 2026 corrige la consolidación
documental de D-03 en los siete documentos de `docs/mio-mio-crm/` para
distinguir decisiones aprobadas, definiciones contractuales, propuestas
técnicas pendientes e implementación pendiente, sin modificar código,
migraciones, configuración, `.gitignore`, la propuesta original ni
ejecutar operaciones Git. D-01, D-02, D-05, D-19, D-20, D-25, D-27, D-29
y D-30 conservan su estado; E4/E5 no se autorizan.

La actualización 1.8 del 31 de diciembre de 2026 registra la política
monetaria global A (D-36) aprobada por el propietario, alinea D-03.6 y
`catalog.v1` en tratamiento ALIGN y resuelve documentalmente la
contradicción con el Plan Maestro 6.4 conservando trazabilidad de la
propuesta anterior. Modifica cinco documentos oficiales (`README.md`,
`REGISTRO_DE_DECISIONES.md`, `DOCUMENTO_MAESTRO_REGLAS.md`,
`GUIA_PARA_OPENCODE.md` y `CONTRATO_CATALOGO_CSV_JSON.md`, documento 1.3);
`MATRIZ_DE_PERMISOS.md` y `MATRIZ_DE_SEGURIDAD.md` no contienen
referencias monetarias que requieran cambio y se preservan. Actualiza
localmente el Plan Maestro V1.4.1 (sección 6.4) en `docs/plan-trabajo/`,
ruta ignorada por Git; no la versiona ni fuerza su inclusión. No modifica
código, D1, API, UI, migraciones, configuración, `.gitignore`, la
propuesta original ni decisiones comerciales ajenas; no ejecuta pruebas
funcionales ni despliegues ni inicia etapas posteriores. D-01, D-02, D-05,
D-19, D-20, D-25, D-27, D-29 y D-30 conservan su estado; E4/E5 no se
autorizan.

La actualización 1.9 del 31 de diciembre de 2026 registra la aprobación
documental de D-30 (Alternativa B: desarrollo y pruebas locales y una única
instancia remota de producción, sin staging remoto) y la integra en los
documentos oficiales afectados (`README.md`, `REGISTRO_DE_DECISIONES.md`,
`DOCUMENTO_MAESTRO_REGLAS.md`, `GUIA_PARA_OPENCODE.md`,
`MATRIZ_DE_SEGURIDAD.md` y `CONTRATO_CATALOGO_CSV_JSON.md`, documento 1.4
por coherencia de referencias). `MATRIZ_DE_PERMISOS.md` no se modifica
porque D-30 no altera permisos y su única referencia es histórica de E2.
Registra que la topología no está implementada ni verificada en producción,
que no se crearon recursos ni respaldos T2 y que el Plan Maestro local en
`docs/plan-trabajo/` permanece ignorado por Git y fuera de la consolidación.
No modifica código, configuración, migraciones, D1, R2, recursos Cloudflare,
secretos, cuentas, dominios ni tienda pública; no ejecuta pruebas
funcionales, builds, despliegues ni inicia E4/E5 o D-05. D-19, D-20, D-25,
D-27 y D-29 conservan su estado.

La actualización 1.10 del 31 de diciembre de 2026 consolida la Fase 1.2 en
los siete documentos oficiales (`README.md`, `REGISTRO_DE_DECISIONES.md`,
`MATRIZ_DE_PERMISOS.md`, `MATRIZ_DE_SEGURIDAD.md`,
`DOCUMENTO_MAESTRO_REGLAS.md`, `GUIA_PARA_OPENCODE.md` y
`CONTRATO_CATALOGO_CSV_JSON.md`, documento 1.5): D-05 Alternativa C
aceptada; separación funcional de los permisos de catálogo con asignación
de `catalog.import`, `catalog.import.review` y `catalog.import.approve`
pendiente y matriz de F1.2-CATALOG-RBAC-04 como propuesta no aprobada;
política aprobada de cambios sensibles y doble control; política conceptual
aprobada de exportación (`catalog.export` para `owner`; los demás sin
permiso por defecto); D-18 con autoridad técnica y comercial separadas;
D-16 como recomendación técnica; controles de auditoría D-29. No modifica
código, configuración, migraciones, D1, R2, Cloudflare, dominios, secretos,
cuentas ni proveedores; no modifica la tienda pública, Intelligence Lab,
`PROPUESTA_CONTRATO_CATALOGO_CSV_JSON.md`, el Plan Maestro local ni los
informes históricos; no ejecuta builds, pruebas funcionales ni
despliegues, no inicia E4/E5 y no implementa funcionalidad alguna.

## Implementación local F1.2-RBAC-IMPL-01 --- doble control (actualización 1.11, 01/01/2027)

**Estado:** implementación local y pruebas aisladas superadas; no
desplegada, no aplicada a bases persistentes y no declarada lista para
producción. Consolida la traducción técnica de las decisiones ya
aprobadas en F1.2 (cambios sensibles y doble control); no modifica el
estado de D-05, D-03.12, D-16, D-18, D-29 ni D-30, no asigna `catalog.*`
y mantiene la matriz F1.2-CATALOG-RBAC-04 como propuesta no aprobada.

-   **Cambios de código:** migración nueva no destructiva
    `crm/migrations/0008_rbac_double_control.sql`; módulo
    `crm/worker/src/approvals.ts`; endurecimiento de `catalog.ts`
    (`409 APPROVAL_REQUIRED` en altas sensibles); trazabilidad
    `audit.read` en `misc.ts`; ajustes en `util.ts`, `auth.ts` e
    `index.ts`; UI de aprobaciones y adaptación de catálogo en
    `crm/web/src`; pruebas nuevas `crm/tests/f12/double-control.test.mjs`
    y adaptación de `crm/tests/e3/catalog-e3.test.mjs`.
-   **Flujo:** aprobación previa por `owner` activo con MFA verificada;
    ejecución por otro usuario activo con `products.write`; sin
    autoejecución; sin caducidad automática en MVP; cancelación manual con
    motivo; verificación de hash y del estado actual del objeto antes de
    ejecutar; estados `pending`, `approved`, `rejected`, `cancelled`,
    `executed` sin reactivación ni reejecución. Stock inicial fuera de la
    aprobación comercial, solo por inventario (`inventory.write`).
-   **Atomicidad y auditoría:** transición, mutación y eventos
    `approval.request|approve|reject|cancel|execute` + evento de catálogo
    en un batch D1 con guarda condicional (`approval_guard`); fallo de
    auditoría o mutación revierte todo; append-only por triggers; sin
    secretos; `/api/audit` registra `audit.read`.
-   **Evidencia de pruebas (solo D1 temporal aislada, datos ficticios):**
    F12 doble control 24/24 PASS (22 pruebas obligatorias 1–22 + 2 de
    preparación); E2 regresión RBAC/jerarquía/auditoría 78/78 PASS; E3
    catálogo adaptado al flujo de aprobación 28/28 PASS; build y lint de
    `crm/web` sin errores; migración `0008` aplicada correctamente en D1
    temporal aislada.
-   **Migraciones persistentes:** `0008_rbac_double_control.sql` no se
    aplicó a las D1 locales persistentes de desarrollo o pruebas ni a
    ninguna base remota; la tabla histórica de la sección "Estado de
    migraciones" (28/12/2026) permanece como registro de esa verificación.
-   **Fuera de alcance:** importación/exportación, permisos `catalog.*`,
    RBAC configurable, suplencia, doble control de inventario/usuarios/
    configuración, tienda pública, Intelligence Lab, D1/R2/Cloudflare
    productivos, dominios, secretos, cuentas, proveedores, despliegues y
    exposición pública; no se inició E4.
