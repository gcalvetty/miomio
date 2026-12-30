# Registro de decisiones --- MÍO MÍO CRM

**Versión:** 1.5\
**Última actualización:** 29 de diciembre de 2026\
**Base:** decisiones recuperadas del historial y Plan Maestro V1.4.1.\
**Regla:** una decisión antigua pendiente puede quedar resuelta por una
aprobación posterior demostrable; no se reescribe la historia del
documento anterior.

## 1. Decisiones D-01 a D-30

  ------------------------------------------------------------------------------------------------------------
  ID                Decisión                        Estado conciliado Tratamiento
  ----------------- ------------------------------- ----------------- ----------------------------------------
  D-01              Fuente de verdad por            Parcialmente      Sheets conserva autoridad inicial del
                    entidad/atributo                resuelta          catálogo; D1 es destino futuro sujeto a
                                                                      corte autorizado.

  D-02              Propagación de catálogo/stock a Pendiente         No se eligió integración definitiva; no
                    tienda                                            modificar tienda.

  D-03              Contrato definitivo CSV         Parcialmente      Regla 066 define
                                                    resuelta          validación/preview/auditoría/permisos;
                                                                      faltan mapeos/campos definitivos.

  D-04              Flujo manual de pedidos         Parcialmente      Canal y límites definidos; completar
                    WhatsApp                        resuelta          flujo y estados.

  D-05              Roles y permisos                Parcialmente      Roles principales definidos; matriz
                                                    resuelta          granular por acción/objeto pendiente.

  D-06              Estados y transiciones de       Pendiente         Completar catálogo de estados y
                    pedidos                                           transiciones permitidas.

  D-07              Momento de descuento de stock   Pendiente         No implementar descuento automático
                                                                      hasta definir el evento comercial.

  D-08              Existencia y funcionamiento de  Parcialmente      Condiciones comerciales de reserva
                    reservas                        resuelta          aprobadas; bloqueo/liberación técnica
                                                                      pendiente.

  D-09              Política de stock negativo      Resuelta como     No permitir stock negativo; validación
                                                    política          técnica pendiente.

  D-10              Mermas y daños                  Pendiente         Definir motivos, aprobación, evidencia y
                                                                      asiento de inventario.

  D-11              Devoluciones                    Parcialmente      Cambios comerciales definidos;
                                                    resuelta          devoluciones y excepciones requieren
                                                                      completar política.

  D-12              Reconocimiento de ventas        Pendiente         No importar regla del Intelligence Lab
                                                                      ni generar informes oficiales sin
                                                                      criterio CRM aprobado.

  D-13              Ventas parciales/divididas      Pendiente         Definir modelo y relaciones antes de
                                                                      implementar.

  D-14              Pagos parciales y abonos        Parcialmente      Efectivo/QR, abonos y verificación
                                                    resuelta          manual definidos; conciliación y
                                                                      asignación técnica pendiente.

  D-15              Cancelaciones y reembolsos      Parcialmente      No cancelación a pedido del cliente;
                                                    resuelta          excepciones administrativas/reembolsos
                                                                      por completar.

  D-16              Proveedor de identidad o auth   Pendiente         No seleccionar ni contratar proveedor
                    propia                                            sin evaluación y autorización.

  D-17              MFA administrativa              Resuelta como     TOTP y códigos de recuperación aprobados
                                                    política          en regla 069; configuración y pruebas
                                                                      pendientes.

  D-18              Recuperación del administrador  Parcialmente      Política aprobada; flujo operativo y
                                                    resuelta          pruebas pendientes.

  D-19              Almacenamiento de imágenes      Parcialmente      R2 es destino previsto; habilitación,
                                                    resuelta          cuotas, privacidad y migración
                                                                      pendientes.

  D-20              Cuotas y servicios Cloudflare   Pendiente de      Comprobar límites/costos vigentes antes
                                                    verificación      de habilitar recursos.

  D-21              RPO y RTO                       Resuelta por      RPO 24 h y RTO 8 h constan
                                                    decisión          posteriormente en reglas 080 y 109; no
                                                    posterior         atribuirlos al Plan V1.4.1 original.

  D-22              Responsable de restauración     Resuelta como     Superadministrador principal;
                                                    responsabilidad   procedimiento y pruebas siguen
                                                                      pendientes.

  D-23              Destino de PWA app/             Pendiente         No mover ni reutilizar sin auditoría y
                                                                      decisión.

  D-24              Ubicación/versionado documental Parcialmente      Se prevén cinco artefactos; su ubicación
                                                    resuelta          definitiva en repositorio requiere
                                                                      autorización.

  D-25              Migración y corte               Pendiente         Requiere ensayo, backup, conciliación,
                                                                      criterios de aborto, ventana y
                                                                      autorización expresa.

  D-26              Alcance contable/fiscal         Parcialmente      Recibos internos no fiscales; validación
                                                    resuelta          contable/fiscal y reconocimiento de
                                                                      ventas pendientes.

  D-27              Responsable y suplente de       Pendiente         Asignar por dominio antes de etapas que
                    conciliación                                      requieren conciliación.

  D-28              Aprobación del plan e inicio de Resuelta          Plan V1.4.1 aprobado como base oficial;
                    etapas                          parcialmente      E0 autorizado en alcance de
                                                                      análisis/preparación; E1 y siguientes
                                                                      requieren autorización específica.

  D-29              Privacidad/retención/revisión   Parcialmente      Principios y reglas aprobados; plazos
                    jurídica                        resuelta          por categoría y revisión jurídica
                                                                      pendientes.

  D-30              Topología de entornos y         Pendiente         Definir entornos, D1 separadas,
                    barreras de producción                            secretos, previews y barreras antes de
                                                                      crear recursos.
  ------------------------------------------------------------------------------------------------------------

## 2. Conflictos y recuperaciones de reglas

  -----------------------------------------------------------------------
  Regla                   Estado                  Acción
  ----------------------- ----------------------- -----------------------
  004                     Cotejo pendiente        Comparar texto original
                                                  del administrador
                                                  técnico con
                                                  superadministrador
                                                  principal.

  025                     Aprobada en registro    Conservar discrepancia
                          consolidado             histórica
                                                  propuesta/aprobada.

  028                     Pendiente               No elevar a aprobada
                                                  sin evidencia.

  031                     Excluida                Pertenece a
                                                  Intelligence Lab.

  032                     Conflicto               Recuperar evidencia de
                                                  aprobación.

  041                     Propuesta               No requisito aprobado.

  053                     Propuesta               No requisito aprobado.

  057                     Aprobada                Recuperar desarrollo
                                                  completo.

  062                     Conflicto               Recuperar evidencia de
                                                  aprobación.

  063--065                Pendientes              Recuperar aprobación.

  100--102 y 105          Aprobadas por           Recuperar título y
                          delegación              texto original.

  103, 104 y 106          Aprobadas por           Títulos y número de
                          delegación              puntos recuperados;
                                                  recuperar texto
                                                  íntegro.

  109--116                Aprobadas por           Mantener aprobación;
                          delegación              recuperar
                                                  transcripciones
                                                  originales completas.
  -----------------------------------------------------------------------

## 3. Riesgos residuales que bloquean fases

-   No usar datos reales hasta cerrar autenticación, MFA, permisos por
    objeto, privacidad y aislamiento.
-   No activar inventario autoritativo hasta cerrar política comercial,
    concurrencia, idempotencia, libro de movimientos y corte.
-   No emitir informes de ventas reconocidas hasta resolver D-12 y D-26.
-   No habilitar imágenes en producción hasta verificar D-19 y D-20.
-   No crear recursos ni entornos antes de cerrar topología y
    autorización.
-   No desplegar ni alterar la tienda pública sin autorización
    específica.

## 4. Registro de autorizaciones

-   Plan Maestro V1.4.1: aprobado como base oficial el 17 de diciembre
    de 2026; no equivale a aprobar todas las decisiones pendientes
    dentro del plan.
-   E0: autorizado en alcance de análisis y preparación.
-   E1--E8: no autorizadas automáticamente.
-   Cierre integral del módulo de entregas (28 de diciembre de 2026):
    autorización específica del usuario para corregir documentación y
    defectos puntuales, completar pruebas en D1 temporal aislada,
    ejecutar build y lint, probar la interfaz, identificar y respaldar la
    D1 local de desarrollo, aplicar `0005` y `0006` exclusivamente allí
    y actualizar los seis documentos. Sin producción, despliegue, Git ni
    gastos.
-   E3 (Catálogo, 29 de diciembre de 2026): autorización específica del
    usuario dentro de su alcance controlado, incluidos commit, push y
    merge en `main`, documentación y pruebas en D1 temporal aislada. Sin
    producción, despliegue, tienda pública, Google Sheets real,
    movimientos de inventario, datos reales ni gastos.
-   La aprobación delegada de reglas técnicas no autoriza gastos,
    contratos, cambios comerciales, migraciones, Git ni producción.

## 5. Decisiones del módulo de entregas (D-31 a D-35)

**Actualización:** 28 de diciembre de 2026; ampliación con D-34 y D-35 el
29 de diciembre de 2026. Decisiones aprobadas que amplían el registro sin
reescribir D-01 a D-30.

| ID | Decisión | Estado | Tratamiento |
| --- | --- | --- | --- |
| D-31 | Permisos del módulo de entregas | Aprobada explícitamente | `owner`, `superadmin` y `admin_general` tienen `deliveries.read` y `deliveries.write`; `sales_staff` únicamente `deliveries.read` y no tendrá `deliveries.write`. |
| D-32 | Flujo y alcance del módulo de entregas | Aprobada explícitamente | Una entrega por orden; solo órdenes `paid` inician una entrega; estados `pending`, `preparing`, `dispatched` y `delivered`; despacho opcional; bitácora de eventos inmutable; responsable, fecha/hora y observaciones internas; confirmar la entrega cambia la orden de `paid` a `fulfilled` con actualización atómica de entrega, evento y orden; notificaciones exclusivamente internas; integración dentro del módulo Ventas. |
| D-33 | Límites del módulo de entregas | Aprobada explícitamente | No incorpora tarifas, transportistas, entregas parciales, reprogramaciones, devoluciones, comprobantes no aprobados, movimientos adicionales de inventario ni reconocimiento automático de ventas; no modifica importes ni pagos; las observaciones internas no son visibles para clientes. |
| D-34 | Cancelaciones con entregas abiertas | Aprobada explícitamente (29/12/2026) | El cliente no puede cancelar órdenes. `sales_staff` no tiene permisos para cancelar órdenes. `owner`, `superadmin` y `admin_general` pueden gestionar excepciones. Si una entrega ya fue despachada, no se permite cancelarla desde el CRM sin una política específica aprobada. No eliminar ni alterar el historial de entregas. |
| D-35 | Endpoint `/fulfill` | Aprobada explícitamente (29/12/2026) | Se mantiene temporalmente por compatibilidad. No debe convertirse en una vía alternativa para confirmar entregas. La confirmación de entrega corresponde al flujo de entregas mediante el estado `delivered`. Se mantienen los controles de permisos, auditoría y transacciones. Su posible eliminación se evaluará posteriormente, verificando primero que no existan dependencias. |

D-31 quedó implementada técnicamente en `0006_order_deliveries.sql` y
verificada en backend y en la D1 local de desarrollo; no figura como
pendiente de traducción ni de decisión.

D-34 complementa D-15 en materia de cancelaciones sin reescribir su estado
histórico y sin decidir reembolsos. La actualización documental del 29 de
diciembre de 2026 no ejecutó pruebas ni re-verificó el estado técnico de
D-34 y D-35.

## 6. Pendientes del módulo de entregas

No quedan pendientes de decisión sobre cancelaciones con entregas abiertas
ni sobre `/fulfill`: ambos puntos quedaron resueltos por D-34 y D-35 el 29
de diciembre de 2026.

Queda como evaluación futura, no como decisión pendiente ni autorización
de cambio, revisar dependencias antes de una eventual eliminación de
`/fulfill`. Las pruebas de interfaz de `admin_general` y `superadmin`
quedaron completadas en la clausura del 28 de diciembre de 2026 y no
figuran como pendientes. No se registran otras decisiones comerciales
pendientes para este módulo.

## 7. Evidencia reportada, migraciones y respaldo

**Naturaleza de la evidencia:** resultados reportados por OpenCode; no
constituyen una auditoría independiente.

**Evidencia de la clausura del 28 de diciembre de 2026, no repetida el 29
(D1 temporal aislada):**

-   SQL directo: 21/21 PASS. Cubre triggers append-only, bloqueo de
    UPDATE y DELETE de eventos, transiciones inválidas, rollback atómico,
    rechazo de órdenes no pagadas, unicidad de entrega por orden,
    inmutabilidad de `order_id`, INSERT directo `delivered` y
    terminalidad de `delivered`.
-   API E2E: 94/94 PASS (incluye idempotencia y concurrencia).
-   Permisos/revocación: 10/10 PASS. Al revocar `deliveries.read` a
    `sales_staff`, `GET /api/deliveries` y `GET /api/deliveries/:id`
    responden 403; el detalle de orden y el detalle desde contexto de
    cliente devuelven `delivery = null`; con `deliveries.read`, el
    propietario ve la entrega.
-   UI de navegador: `admin_general` PASS, `superadmin` PASS y
    `sales_staff` solo lectura PASS. Se comprobaron acceso al módulo,
    listado, detalle, seguimiento, acciones autorizadas, estado de carga,
    error recuperable y navegación a la orden.
-   Build y lint en `crm/web`: PASS.

**Evidencia previa a la clausura, no repetida:**

-   Regresión de cambios de prendas: 69/69 PASS (no se modificó código
    compartido).
-   UI propietario: PASS.

**Identificación de bases y estado de migraciones (verificación de solo
lectura al 28 de diciembre de 2026):**

-   D1 local persistente de desarrollo: entorno por defecto de
    `crm/worker/wrangler.jsonc` (`mio-mio-crm-dev`, ID
    `00000000-0000-0000-0000-000000000000`), archivo
    `crm/worker/.wrangler/state/v3/d1/miniflare-D1DatabaseObject/9ba2b04bf514d9facfd57ed57d849e77241a7adc99d1c1545d06688b43d84248.sqlite`.
    Evidencia: `wrangler d1 execute DB --local` sin `--env` reportó el ID
    de desarrollo y las migraciones `0001`–`0004`; tras aplicar, la
    lectura muestra `0001`–`0006` y
    `wrangler d1 migrations list mio-mio-crm-dev --local` informa que no
    hay migraciones pendientes.
-   D1 local persistente de pruebas: entorno `env.test`
    (`mio-mio-crm-test`, ID `00000000-0000-4000-8000-000000000001`),
    archivo `37202af4a48e51a6f9bf1676145f85cdbaaf76a4a51b95f5120b328bf5460e72.sqlite`.
    Evidencia: `wrangler d1 execute DB --local --env test` reportó el ID
    de pruebas y `0001`–`0002`; permanece sin `0003`–`0006`, sin tablas
    del módulo y con el hash del archivo principal sin cambios
    (`1d859a...`).
-   Aplicación en desarrollo: el 28 de diciembre de 2026 se aplicaron en
    orden `0005_order_exchanges.sql` y `0006_order_deliveries.sql`
    mediante `wrangler d1 migrations apply mio-mio-crm-dev --local`.
    Verificación posterior: `integrity_check = ok`,
    `foreign_key_check` sin filas, tablas `order_exchanges`,
    `order_exchange_items`, `order_deliveries` y
    `order_delivery_events`, 7 triggers de entregas, permisos de
    entregas conforme a D-31, tablas nuevas sin filas, sin datos
    ficticios y recuentos comerciales previos preservados.
-   D1 temporales aisladas de pruebas: `mio-crm-deliveries-final-test` y
    las usadas en etapas previas tienen `0001`–`0006`; son las únicas
    bases donde se ejecutaron las pruebas con datos ficticios.
-   Estado remoto: no consultado ni verificado por la restricción expresa
    de no tocar producción.
-   La autorización documental no equivale por sí sola a ejecución; la
    aplicación en desarrollo se realizó al amparo de la autorización
    específica registrada en la sección 4.

**Respaldo previo a las migraciones de desarrollo:**

-   Ruta:
    `C:\Users\gcalv\AppData\Local\Temp\opencode\mio-crm-d1-dev-backup-20261228-212401\`
    (fuera del repositorio).
-   Contenido: copia de la base de desarrollo (`634 880` bytes,
    `sha256` `6dda6f...`), `metadata.sqlite` (`4 096` bytes) y
    `MANIFEST.json`.
-   Fecha: `2026-12-28T21:24:01` (hora local del sistema).
-   Método: sqlite3 online backup API desde origen en solo lectura más
    copia de metadatos con `copy2`.
-   Verificación: `PRAGMA integrity_check = ok`; migraciones `0001`–`0004`
    y recuentos previos de tablas comerciales. Se probó restauración en
    copia aislada (`mio-crm-restore-dryrun`) con integridad `ok`; no se
    restauró la base de desarrollo.

## 8. E2 --- Seguridad y Acceso (autorización y evidencia)

**Actualización:** 29 de diciembre de 2026 (versión documental 1.4).

-   Autorización: E2 fue autorizada expresamente por el usuario, incluido
    `git add`, commit, push y merge. La ejecución no incluyó proveedor de
    autenticación de pago, dependencias con facturación, credenciales
    reales, despliegue ni cambios en producción.
-   Decisiones: E2 no crea nuevas decisiones comerciales. Mantiene
    vigentes D-16 (proveedor de identidad pendiente), D-17 (MFA TOTP y
    códigos de recuperación aprobados), D-18 (recuperación parcial; flujo
    operativo/acceso de emergencia pendiente), D-29 (retención/revisión
    jurídica pendiente), D-30 (topología de entornos pendiente) y D-05
    (permisos granulares parcialmente resueltos). No se resolvió ningún
    pendiente por inferencia.
-   Diseño técnico implementado: TOTP RFC 6238 y códigos de recuperación
    propios con Web Crypto; secreto TOTP cifrado con AES-256-GCM y
    `AUTH_ENCRYPTION_KEY` (sin respaldo en producción); desafío MFA de
    5 min; sesiones administrativas de 8 h absolutas y 60 min de
    inactividad; 10 códigos de recuperación de un solo uso; MFA
    obligatoria para `owner`, `superadmin`, `admin_general` y roles con
    `users.manage`/`settings.manage`; restablecimiento de MFA de terceros
    solo por `superadmin` (no sobre `owner` ni cuentas `superadmin`);
    `dev_code` del portal solo en `development`.
-   Jerarquía RBAC: `owner` gestiona todos los roles; `superadmin` solo
    `admin_general`/`sales_staff`; `admin_general` y `sales_staff` no
    gestionan usuarios; sin autocambio de rol/estado/contraseña por
    endpoint administrativo; se protege al menos un `owner` activo. Los
    permisos de entregas de D-31 no cambian.
-   Migración: `0007_security_e2.sql` aplicada solo en D1 temporales
    aisladas de prueba. La D1 local persistente de desarrollo permanece
    en `0001`–`0006` y la de pruebas en `0001`–`0002`; no se consultó ni
    tocó producción.
-   Evidencia reportada (no auditoría independiente): suite
    `crm/tests/e2/security-e2.test.mjs` en D1 temporal aislada, 78/78
    PASS, 0 FAIL; `npm run build` y `npm run lint` en `crm/web` PASS;
    `wrangler deploy --dry-run` en `crm/worker` PASS; `git diff --check`
    sin errores; revisión de secretos sin credenciales reales.

## 9. E3 --- Catálogo (autorización, bloqueos y evidencia)

**Actualización:** 29 de diciembre de 2026 (versión documental 1.5).

-   Autorización: E3 fue autorizada expresamente dentro de su alcance
    controlado, incluidos `git add`, commit, push y merge en `main`,
    documentación y pruebas en D1 temporal aislada. Sin despliegue ni
    producción, sin tocar la tienda pública ni Google Sheets real, sin
    movimientos de inventario, sin datos comerciales reales y sin
    dependencias o servicios con facturación.
-   Decisiones rectoras: D-01, D-02 y D-03 no se modificaron ni se
    resolvieron por inferencia. D-01 mantiene a Google Sheets como
    autoridad inicial del catálogo; D-02 mantiene pendiente la integración
    con la tienda; D-03 mantiene incompleto el contrato definitivo CSV.
-   Definición concreta que falta para desbloquear importación/exportación
    CSV/JSON (regla 066 aprobada): (1) columnas obligatorias y opcionales
    con nombres y tipos exactos para producto, variante y categoría;
    (2) identificadores estables y claves externas (SKU, `variant_code`,
    ID interno y relación con Sheets/tienda); (3) mapeos y
    transformaciones de campos (códigos de categoría, tallas, precio,
    costo, color, descripción, URLs de imagen y agrupación
    producto-variantes); (4) regla de resolución de duplicados (clave de
    duplicado, acción skip/update/merge/reject, precedencia y conflictos);
    y (5) formato de archivo, codificación, delimitadores, límites y flujo
    de vista previa/confirmación y responsable de aprobar la importación.
    No se inventaron columnas, identificadores, mapeos ni reglas de
    duplicados; `/api/imports` no se implementó (404 verificado).
    Tampoco se implementó exportación definitiva por depender del mismo
    contrato.
-   Diseño técnico implementado: acceso por permisos `products.read`,
    `products.write` e `inventory.write`; imágenes solo autenticadas y
    bajo prefijo `products/`; validación de categoría, nombre, precio,
    costo y tallas; SKU y `variant_code` únicos; alta atómica de producto y
    variantes en lote D1 con conflicto 409 (incluida concurrencia);
    edición de producto con verificación de compatibilidad de tallas al
    cambiar de categoría; edición de variante con rechazo explícito de
    `stock_qty`/`product_id`; validación de URL de imagen; auditoría
    antes/después en altas y modificaciones; edición de variante en UI
    según `products.write`. Sin cambios de esquema ni migración nueva.
-   Decisiones y pendientes vigentes: D-05 (permisos granulares), D-16,
    D-18, D-29 y D-30; reglas 028 y 063–065 pendientes; 032 y 062 en
    conflicto documental; 004 con cotejo pendiente. No se resolvió ningún
    pendiente por inferencia.
-   Migraciones: E3 no agrega migración; se mantiene `0001`–`0007`. Las
    pruebas solo aplicaron migraciones en D1 temporales aisladas; no se
    modificaron la D1 persistente de desarrollo (`0001`–`0006`) ni la de
    pruebas (`0001`–`0002`). No se consultó ni tocó producción.
-   Evidencia reportada (no auditoría independiente): suite
    `crm/tests/e3/catalog-e3.test.mjs` en D1 temporal aislada, 27/27
    PASS, 0 FAIL; `npm run build` y `npm run lint` en `crm/web` PASS;
    `wrangler deploy --dry-run` en `crm/worker` PASS; `git diff --check`
    sin errores; sin dependencias nuevas ni credenciales reales. Log en
    `C:\Users\gcalv\AppData\Local\Temp\opencode\e3-catalog-test-run2.log`.
