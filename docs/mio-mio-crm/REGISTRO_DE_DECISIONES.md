# Registro de decisiones --- MÍO MÍO CRM

**Versión:** 1.11\
**Última actualización:** 1 de enero de 2027\
**Base:** decisiones recuperadas del historial y Plan Maestro V1.4.1.\
**Regla:** una decisión antigua pendiente puede quedar resuelta por una
aprobación posterior demostrable; no se reescribe la historia del
documento anterior.\
**Actualización 1.10:** consolida las decisiones de la Fase 1.2 en la
sección 13: D-05 Alternativa C aceptada (RBAC fijo extensible por fases);
separación funcional de los permisos de catálogo D-03.12 con asignación de
roles pendiente y matriz propuesta no aprobada; política aprobada de
cambios sensibles en catálogo; doble control aprobado por identidad de
usuario; separación de autoridad técnica y comercial en D-18; política
conceptual aprobada de exportación (`catalog.export` para `owner`, sin
permiso por defecto para los demás); recomendación técnica de D-16 y
controles de auditoría de D-29. Actualiza las referencias desactualizadas
de D-05, D-16, D-18, D-29 y D-03.12. Sin implementación ni cambios de
código.\
**Actualización 1.9:** registra la aprobación formal de D-30 — Topología de
entornos y barreras de producción (sección 12), Alternativa B: desarrollo
y pruebas locales y una única instancia remota de producción, sin staging
remoto. Actualiza el estado de D-30 y mantiene las condiciones,
restricciones, dependencias y el alcance exclusivamente documental, sin
implementación ni verificación en producción.\
**Actualización 1.8:** registra la política monetaria global A aprobada por
el propietario el 31/12/2026 como D-36 (sección 11), actualiza D-03.6 y
`catalog.v1` en tratamiento ALIGN, y documenta la resolución de la
contradicción con el Plan Maestro 6.4 conservando la trazabilidad de la
propuesta anterior. Sin cambios de código, D1, API, UI, migraciones ni
implementación.\
**Actualización 1.7:** corrige la consolidación documental de D-03.1 a
D-03.12 (sección 10) para distinguir decisiones aprobadas, definiciones
contractuales, propuestas técnicas pendientes e implementación pendiente.
La actualización 1.6 había registrado la aprobación documental y el
contrato `CONTRATO_CATALOGO_CSV_JSON.md`; la implementación de importación
y exportación sigue pendiente.

## 1. Decisiones D-01 a D-30

  ------------------------------------------------------------------------------------------------------------
  ID                Decisión                        Estado conciliado Tratamiento
  ----------------- ------------------------------- ----------------- ----------------------------------------
  D-01              Fuente de verdad por            Parcialmente      Sheets conserva autoridad inicial del
                    entidad/atributo                resuelta          catálogo; D1 es destino futuro sujeto a
                                                                      corte autorizado.

  D-02              Propagación de catálogo/stock a Pendiente         No se eligió integración definitiva; no
                    tienda                                            modificar tienda.

  D-03              Contrato definitivo CSV         Aprobada          D-03.1–D-03.12 aprobadas el
                                                    documentalmente   30/12/2026; contrato catalog.v1
                                                                      e importación/exportación;
                                                                      implementación pendiente.

  D-04              Flujo manual de pedidos         Parcialmente      Canal y límites definidos; completar
                    WhatsApp                        resuelta          flujo y estados.

  D-05              Roles y permisos                Aceptada          Alternativa C aceptada (F1.2): RBAC
                                                    (Alternativa C)   fijo extensible por fases; permisos
                                                                      granulares progresivos y alcance por
                                                                      objeto pendientes de definición.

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
                    propia                                            sin evaluación y autorización. F1.2
                                                                      recomienda mantener la autenticación
                                                                      interna de E2 y no introducir ahora
                                                                      proveedor externo administrativo.

  D-17              MFA administrativa              Resuelta como     TOTP y códigos de recuperación aprobados
                                                    política          en regla 069; configuración y pruebas
                                                                      pendientes.

  D-18              Recuperación del administrador  Parcialmente      F1.2: autoridad técnica y comercial
                                                    resuelta          separadas (superadmin no aprueba);
                                                                      flujo operativo y acceso de
                                                                      emergencia pendientes.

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

  D-29              Privacidad/retención/revisión   Parcialmente      F1.2 consolida controles de auditoría
                    jurídica                        resuelta          (append-only, sin eliminación
                                                                      automática por antigüedad); plazos
                                                                      definitivos sujetos a revisión
                                                                      jurídica y de privacidad.

  D-30              Topología de entornos y         Aprobada          Alternativa B aprobada
                    barreras de producción          documentalmente   documentalmente el 31/12/2026:
                                                                      desarrollo y pruebas locales,
                                                                      producción remota única; sin staging
                                                                      remoto; implementación pendiente.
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
-   Consolidación documental D-03 (30 de diciembre de 2026): autorización
    específica del usuario para aprobar y consolidar las decisiones
    D-03.1 a D-03.12 en `CONTRATO_CATALOGO_CSV_JSON.md` y actualizar la
    documentación oficial. Sin cambios de código, migraciones, conexiones
    externas, datos comerciales, Git ni despliegue.
-   Consolidación documental F1.2 (31 de diciembre de 2026): autorización
    específica del propietario para consolidar en los documentos oficiales
    existentes las decisiones RBAC y de seguridad de la Fase 1.2 y
    registrar los cambios con commit, push y merge en las ramas
    correspondientes. Sin implementación de funcionalidades, cambios de
    código, migraciones, pruebas que alteren datos, D1, R2, Cloudflare,
    dominios, secretos, cuentas ni proveedores; sin inicio de E4/E5.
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
    vigentes D-17 (MFA TOTP y códigos de recuperación aprobados) y D-30
    (topología de entornos, entonces pendiente; aprobada posteriormente el
    31/12/2026, sección 12). D-16, D-18 y D-29 conservan su estado parcial
    con la consolidación F1.2 (sección 13: D-16 recomendación técnica,
    D-18 autoridad técnica y comercial separadas, D-29 controles de
    auditoría consolidados); D-05 cuenta con la Alternativa C aceptada en
    F1.2 (sección 13.1). No se resolvió ningún pendiente por inferencia.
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
-   Decisiones y pendientes vigentes: D-16, D-18 y D-29 conservan su estado
    parcial con la consolidación F1.2 (sección 13); D-05 cuenta con la
    Alternativa C aceptada en F1.2 (sección 13.1); D-30 quedó aprobada
    posteriormente el 31/12/2026 (sección 12); reglas 028 y 063–065
    pendientes; 032 y 062 en conflicto documental; 004 con cotejo
    pendiente. No se resolvió ningún pendiente por inferencia.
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

## 10. D-03 --- Contrato de catálogo CSV/JSON (30/12/2026)

**Actualización:** 30 de diciembre de 2026 (versión documental 1.7;
corrección de coherencia) y 31 de diciembre de 2026 (versión documental
1.8; alineación monetaria). El usuario aprobó expresamente las doce
decisiones D-03.1 a D-03.12 y su consolidación en
`CONTRATO_CATALOGO_CSV_JSON.md` (documento 1.2; documento 1.3 desde la
alineación monetaria del 31/12/2026 y documento 1.4 desde la coherencia
D-30 del 31/12/2026, esquema `catalog.v1`). La política monetaria global A (D-36)
alinea D-03.6 y el contrato en tratamiento ALIGN sin excepción monetaria
independiente. La propuesta `PROPUESTA_CONTRATO_CATALOGO_CSV_JSON.md` se
conserva intacta como antecedente. La aprobación es **documental**: no implementa
importadores, exportadores, endpoints, tablas, permisos RBAC ni
integraciones, y no modifica D-01, D-02 ni la sección 9 (histórica de E3).
Las propuestas técnicas, los nombres de campo no aprobados y las
definiciones pendientes se marcan como tales.

| ID | Decisión | Estado | Alcance aprobado |
| --- | --- | --- | --- |
| D-03.1 | Campos obligatorios mínimos | Aprobada documentalmente; nombres canónicos pendientes de validación | Campos mínimos aprobados del origen: `id`, `nombre`, `categoria`, `precio`, `activo`. El contrato `catalog.v1` queda definido documentalmente; los nombres canónicos del CSV/JSON (incluidos `product_external_id`, `product_name`, `category_code`, `price_bob`, `product_status`, `variant_code`), metadatos y opcionales son propuesta de contrato pendiente de validación. |
| D-03.2 | Identificadores internos y externos | Aprobada documentalmente; nombres de campo pendientes de validación | IDs internos D1 (`prd_`, `var_`, `pim_`) como identidad principal; `external_id_map` futuro con unicidad por `(system, entity_type, external_id)`; `sku` comercial secundario no universal; identificación de variante dentro del producto según reglas que se validen (el nombre `variant_code` es propuesta); coincidencia exacta por ID externo verificado, sin similitud; correspondencia registrada atómicamente; IDs internos no se aceptan salvo restauración controlada con `source_system=crm`. |
| D-03.3 | Estabilidad de identificadores del origen | Aprobada; verificación pendiente | No asumir que `id` de Sheets ni `submission_id` sean únicos, estables o inmutables. Verificar en inspección autorizada antes de aprobar actualizaciones; hasta entonces solo carga inicial en creación con revisión humana y sin actualizaciones automáticas, o acordar otro identificador estable. |
| D-03.4 | Categorías y correspondencias | Aprobada; tabla de correspondencia pendiente de decisión | Importación solo referencia `categories.code` existente y activa; no crea, renombra, activa ni desactiva categorías; no acepta `category_id` interno; no inventa correspondencia desde `niñas`/`niños`/`bebés`; se requiere tabla explícita aprobada por el negocio; `subcategoria`/`temporada` no se convierten en categorías; `categories` en JSON es referencia de solo lectura. |
| D-03.5 | Productos y variantes | Aprobada documentalmente; nombres y reglas de campo pendientes de validación | CSV una fila por variante; agrupación de filas bajo un producto requiere identificadores externos verificados y reglas de consistencia; JSON `variants[]` anidado (propuesta); al menos una variante; tallas canónicas D1 para ropa y texto libre <=60 para peluches; normalización `0-3M`→`0-3`, `3-6M`→`3-6`; `6-12M` y `1` requieren cambio de código separado; no derivar identificador de variante en silencio; no importar `product_id`; atributos cambiables solo con actualización confirmada. Los nombres `product_external_id` y `variant_code` y sus reglas concretas son propuesta de contrato pendiente de validación. |
| D-03.6 | Precios, costos y moneda | Aprobada documentalmente; alineada a la política A (D-36); contradicción superior resuelta | Importes CRM enteros en BOB para `catalog.v1`, en tratamiento ALIGN a la política monetaria global A (D-36) sin excepción monetaria independiente; sin centavos; no redondear ni convertir automáticamente; no asumir BOB si la moneda de origen no está identificada; no inferir el costo a partir del precio de venta; `cost_bob` nullable; rechazo o revisión de ambiguos, fraccionarios, decimales, coma, símbolos o moneda no identificada/distinta conservando valor original; separación precio/costo. La contradicción con el Plan Maestro 6.4 quedó resuelta el 31/12/2026 a favor de la política A, con trazabilidad de la propuesta anterior. |
| D-03.7 | Stock e inventario | Aprobada documentalmente | La importación no modifica `stock_qty` ni crea/actualiza `inventory_movements`; la observación de stock de origen (campo propuesto `source_stock_qty`) no es stock vendible ni autoritativo; `stock_mirror` es tabla futura no creada; mientras no exista, el valor se reporta y no se persiste; D-01, D-07, D-25 y E5 no cambian. |
| D-03.8 | Imágenes y almacenamiento | Aprobada; protocolo y almacenamiento pendientes | `url_imagen` es referencia externa; la importación no descarga, copia ni elimina imágenes (incluido Drive→R2); conservar validación de acceso, legitimidad, formato y tamaño; R2 es destino previsto D-19 no implementado; sin borrado de imágenes por ausencia; protocolo permitido, límite de URL y representación CSV/JSON quedan como definición técnica pendiente; copia a R2 sujeta a D-19 y decisión separada. |
| D-03.9 | Campos sin destino y fechas | Aprobada; correspondencia de `activo` pendiente | `activo` permanece entre los campos mínimos del origen; su correspondencia exacta con el estado interno del CRM está pendiente de definición (no se presenta `true`→`active`/`false`→`archived` como aprobado); `variant_active` es propuesta técnica; `subcategoria`, `temporada`, `destacado`, `es_novedad`, `fecha_ingreso` y `fecha_publicacion` se conservan en reporte/staging como columnas de origen no aplicadas, sin descartarse; extensión de esquema requiere decisión separada; `moneda` se rige por D-03.6; `source_updated_at` es propuesta técnica opcional y sin él no hay actualización automática; no confundir fechas con `created_at`/`updated_at`. |
| D-03.10 | Duplicados, conflictos y actualizaciones | Aprobada; estrategia concreta pendiente | Clasificación de registros y de duplicados/conflictos; vista previa de datos actuales y previstos; confirmación antes de actualizar; no sobrescribir automáticamente; no eliminar por ausencia; idempotencia, atomicidad y controles de concurrencia; auditoría de quién autoriza y ejecuta. La estrategia predeterminada `create_only`, `unchanged`, `update_candidate`, `stale`, hash normalizado, SKU en conflicto y cuarentena son propuesta técnica pendiente de validación, no decisiones aprobadas. |
| D-03.11 | Formatos, validaciones y límites | Aprobada; validación técnica pendiente | CSV RFC 4180 y JSON UTF-8, sin compresión ni multicarga; metadatos `schema_version=catalog.v1` y `source_system` aprobado; `Idempotency-Key` obligatoria en confirmación; límites iniciales aprobados: 5 MB por archivo, máximo 1.000 registros por importación, tiempo máximo de procesamiento 60 segundos y una importación simultánea por usuario; rechazo previo; retención según D-29. Límites iniciales sujetos a validación técnica D-20. Otros parámetros (10.000 filas/variantes, 5.000 productos, 64 columnas, profundidad JSON 6, paginación 100–200) son propuesta técnica pendiente de evaluación, no límites aprobados. |
| D-03.12 | Responsables, permisos y autorizaciones | Aprobada; asignación de roles (salvo política de exportación F1.2) e implementación pendientes | Permisos `catalog.import`, `catalog.import.review`, `catalog.import.approve` y `catalog.export`; separación entre preparar, importar, revisar conflictos, aprobar, ejecutar y consultar auditoría; asignación concreta de permisos a roles pendiente de definición y aprobación (no se asigna automáticamente a `owner`, `superadmin`, `admin_general` ni `sales_staff`; la política conceptual de exportación aprobada en F1.2 §13.6 asigna `catalog.export` a `owner` y deja sin permiso por defecto a los demás, sin implementación); no ampliar `products.read`/`products.write` por inferencia; doble control aprobado en F1.2 §13.4 (aprobador y ejecutor, usuarios distintos por identidad); implementación en RBAC pendiente; D-05: Alternativa C aceptada en F1.2 (RBAC fijo extensible por fases). |

**Pendientes registrados:**

-   **Verificación:** estructura y contenido real de Google Sheets, Apps
    Script y Drive; unicidad, estabilidad e inmutabilidad de `id`;
    persistencia de `submission_id`; URLs reales de imagen; volumen real;
    cuotas Cloudflare/D1 (D-20) para validar 5 MB, 1.000 registros, 60
    segundos y una importación simultánea por usuario.
-   **Decisión/definición pendiente:** tabla de correspondencia de
    categorías; ampliación de tallas D1 (`6-12M`, `1`); nombres canónicos
    y reglas de campo (`product_external_id`, `variant_code`, etc.);
    correspondencia de `activo` con el estado interno; protocolo de URL de
    imágenes; estrategia concreta de actualización; parámetros técnicos
    propuestos; asignación de `catalog.import`, `catalog.import.review` y
    `catalog.import.approve` a roles; extensión de esquema para campos sin
    destino; nuevos `source_system`; retención de staging/reportes (D-29).
    La unidad menor y la política monetaria global ya no son pendientes:
    quedaron resueltas por la política A (D-36) el 31/12/2026. El doble
    control y la política de cambios sensibles quedaron aprobados en F1.2
    (sección 13); la política conceptual de exportación aprobada en F1.2
    asigna `catalog.export` a `owner`. La matriz de F1.2-CATALOG-RBAC-04
    sigue siendo propuesta no aprobada.
-   **Implementación (no autorizada por esta consolidación):** importador
    y exportador, endpoints, UI, tablas futuras (`external_id_map`,
    `integration_runs`, `integration_operations`/staging, `data_conflicts`,
    `stock_mirror`), permisos `catalog.import`,
    `catalog.import.review`, `catalog.import.approve` y `catalog.export`
    en RBAC, auditoría de importación/exportación, validaciones y flujos;
    R2 de producción.
-   **Sin cambios:** D-01 (Sheets conserva la autoridad inicial), D-02
    (integración con la tienda pendiente), D-19, D-20, D-25 y D-27. D-05
    quedó con la Alternativa C aceptada en F1.2 (sección 13.1), sin que
    ello apruebe la matriz de asignación de permisos; D-29 conserva su
    estado parcial con los controles de auditoría consolidados en F1.2
    (sección 13.8). D-30 quedó aprobada documentalmente el 31/12/2026
    (sección 12), sin implementar la topología. R2 sigue como destino
    previsto no implementado; E4 no se autoriza. El contrato completo y las
    contradicciones documentales constan en
    `CONTRATO_CATALOGO_CSV_JSON.md`.

## 11. Política monetaria global A --- D-36 (31/12/2026)

**Decisión aprobada por el propietario el 31 de diciembre de 2026.**
MÍO MÍO CRM adopta la política monetaria global A: importes enteros
expresados en bolivianos (BOB), sin centavos en el modelo monetario y con
alcance monetario actual solo BOB. No se admite multimoneda ni conversión
automática ni una escala monetaria alternativa. Esta decisión es autoridad
vigente y no reabre decisiones comerciales ajenas.

| ID | Decisión | Estado | Alcance aprobado |
| --- | --- | --- | --- |
| D-36 | Política monetaria global A | Aprobada explícitamente (31/12/2026) | Importes enteros en BOB, sin centavos, para todo el CRM; las seis confirmaciones comerciales del apartado siguiente; `catalog.v1` en tratamiento ALIGN; resolución de la contradicción con el Plan Maestro 6.4. |

**Seis confirmaciones comerciales aprobadas:**

1. **Precios y costos fraccionarios:** se rechazan y se envían a revisión;
   no se redondean automáticamente.
2. **Precios y costos del negocio:** se expresan en importes enteros BOB;
   se mantiene la separación entre precio y costo y no se infiere el costo
   desde el precio.
3. **Anticipo de reserva:** se conserva el anticipo mínimo del 60 % con
   vigencia de 24 horas; el anticipo se redondea hacia arriba al siguiente
   boliviano entero, equivalente a `Math.ceil(total * 60 / 100)`.
4. **Cupones, descuentos y premios:** los importes fijos se expresan en
   enteros BOB; los descuentos porcentuales futuros requieren decisión
   independiente y no quedan aprobados por esta política.
5. **Alcance monetario:** solo BOB; sin multimoneda ni conversión
   automática.
6. **Archivos `catalog.v1`:** los importes ambiguos, fraccionarios o con
   moneda no identificada se rechazan o se envían a revisión, sin
   convertir ni redondear automáticamente; no se asume BOB cuando la
   moneda de origen no está identificada.

**Efectos documentales:** D-03.6 queda alineada a la política A y el
contrato `catalog.v1` en tratamiento ALIGN, sin excepción monetaria
independiente. La redacción anterior del Plan Maestro V1.4.1, sección 6.4
(importes enteros en unidad menor con código de moneda explícito), era una
propuesta consolidada pendiente de aprobación y queda desplazada en
representación monetaria por la política A; la sección 6.4 actual refleja
la política vigente y conserva la trazabilidad de la propuesta anterior.
Las versiones históricas del Plan y la propuesta original del contrato no
se modifican. No se modifica código, D1, API, UI, migraciones,
importación/exportación ni despliegues; no se ejecutaron pruebas
funcionales ni se inició una etapa posterior.

## 12. D-30 --- Topología de entornos y barreras de producción (31/12/2026)

**Decisión aprobada documentalmente por el propietario el 31 de
diciembre de 2026.** Se aprueba la Alternativa B: desarrollo y pruebas
exclusivamente locales, una única instancia remota de producción, sin
staging remoto, y separación estricta de configuraciones, credenciales,
secretos, bases de datos y recursos por entorno. La ausencia de staging
remoto se acepta como limitación consciente, compensada con controles
previos obligatorios y evidencia verificable.

| ID | Decisión | Estado | Alcance aprobado |
| --- | --- | --- | --- |
| D-30 | Topología de entornos y barreras de producción | Aprobada documentalmente (31/12/2026); implementación pendiente | Alternativa B: desarrollo y pruebas locales; producción remota única e independiente; sin staging remoto; D1 independiente por entorno; R2 remoto condicionado a D-19 y autorización expresa; secretos y credenciales separados; coste cero; dominio independiente de la tienda pendiente; frontend y API preferentemente bajo el mismo origen del CRM. |

**Condiciones aprobadas:**

1. **Desarrollo y pruebas locales:** D1 de desarrollo y D1 de pruebas
   independientes, datos ficticios identificados y aislados, R2 local
   simulado sin acceso implícito a recursos productivos, sin secretos ni
   bindings productivos y sin posibilidad de modificar datos reales.
   Pruebas con `crons: []` o equivalente explícito. Los entornos pueden
   heredar claves del nivel superior de Wrangler; cada entorno debe
   sobrescribir explícitamente bindings, variables y triggers y no puede
   depender de la configuración de nivel superior.
2. **Producción remota:** Worker y D1 productivos independientes; R2 solo
   si D-19 se resuelve y existe autorización expresa; secretos exclusivos;
   `ENVIRONMENT=production` explícito; dominio independiente del sitio
   público, pendiente de decisión. No se habilitan datos reales hasta
   cumplir seguridad y respaldo.
3. **Fallo cerrado por entorno:** configuración productiva explícita y
   verificable; `ENVIRONMENT=production` obligatorio en despliegue; rechazo
   de operaciones productivas si falta, está vacío o es incorrecto;
   `AUTH_ENCRYPTION_KEY` obligatoria como secreto requerido de producción;
   prohibición absoluta de la clave local fija o cualquier fallback
   equivalente; bindings, variables y secretos independientes; validaciones
   en despliegue y ejecución, sin asumir evento de arranque tradicional; una
   configuración incompleta no se degrada silenciosamente a desarrollo ni
   permite operaciones sensibles. Debe demostrarse que una configuración
   productiva incompleta falla de forma segura.
4. **Barrera frente a la tienda pública:** despliegues del CRM solo desde
   `crm/worker/`, con configuración Wrangler específica del CRM y
   credenciales/tokens de mínimo privilegio; prohibición de aplicar
   accidentalmente el `wrangler.jsonc` raíz de la tienda; no se modifica ni
   despliega la tienda pública desde esta topología; dominio, Worker,
   recursos y credenciales permanecen separados. Verificación mediante
   revisión de configuración y pruebas negativas antes de habilitar
   producción.
5. **Dominio, frontend y API:** dominio definitivo pendiente; arquitectura
   preferida con frontend y API bajo el mismo origen del CRM (`/api` hacia
   el Worker). Cualquier separación exige propuesta específica con CORS,
   cookies, credenciales, CSRF, dominios permitidos y exposición de
   endpoints. No se autoriza registrar dominios, modificar DNS ni publicar
   rutas.
6. **Evidencia mínima obligatoria antes de exponer producción (bloqueante):**
   (1) D-16 resuelto y D-18 cerrado en su flujo operativo y acceso de
   emergencia, o controles equivalentes aprobados expresamente;
   (2) inventario completo de hostnames, dominios, previews, `workers.dev` y
   versiones desplegadas; (3) pruebas negativas de que hostnames y
   mecanismos alternativos no permiten acceso no autorizado; (4) evidencia
   de que desarrollo y pruebas carecen de bindings y secretos productivos;
   (5) respaldo T2 definido, compatible con coste cero, probado y con
   restauración aislada verificada; (6) procedimiento de migración
   documentado con respaldo previo, autorización y registro; (7) medición de
   cuotas, CPU y consumo con umbrales y alertas; (8) procedimiento de
   custodia, acceso, rotación y revocación de secretos; (9) configuración
   productiva explícita y validaciones de fallo cerrado verificadas;
   (10) separación comprobada entre despliegue del CRM y configuración de la
   tienda pública. La falta de cualquiera impide considerar autorizada la
   exposición de producción.
7. **Respaldos y continuidad:** se mantiene la regla 080 —copias diarias,
   retención de 30 días, copia semanal independiente, cifrado, acceso
   restringido, pruebas de restauración aislada, RPO 24 horas y RTO
   8 horas—. Time Travel gratuito de D1 (7 días) no sustituye el respaldo
   T2. Barrera obligatoria: no exponer producción con datos reales hasta que
   T2 esté definido, verificado y probado, salvo excepción expresa del
   propietario. Destino y mecanismo compatibles con coste cero; cualquier
   pago, suscripción o contratación requiere autorización expresa previa.
   Retención y eliminación sujetas a D-29 y requisitos jurídicos.
8. **Cron y tareas programadas:** triggers solo en producción cuando su
   función esté aprobada; desarrollo local sin cron productivo; pruebas con
   `crons: []` o equivalente explícito; producción con cron declarado
   expresamente. No se permite herencia accidental del cron. La configuración
   actual `* * * * *` debe revisarse antes de cualquier despliegue.
9. **Migraciones:** preparación y validación local; revisión de
   compatibilidad y riesgos; respaldo productivo previo; autorización
   expresa; ejecución controlada; registro de versión, resultado y
   evidencia; verificación posterior y recuperación documentada. No se
   autoriza ejecutar migraciones ni modificar D1 por esta decisión.
10. **Costos y límites:** solo servicios y cuotas gratuitas. No se autoriza
    activar planes Paid, contratar servicios o suscripciones, incorporar
    dependencias pagas, habilitar facturación automática ni aceptar checkout
    o facturación sin autorización. Verificar condiciones vigentes de
    Cloudflare antes de activar recursos. D-20 (Cuotas y servicios
    Cloudflare) sigue pendiente de verificación. Si una exigencia de
    seguridad, respaldo o continuidad no puede cumplirse con coste cero, se
    documenta la limitación y se solicita decisión del propietario sin
    reducir silenciosamente el requisito.
11. **Limitaciones de la Alternativa B:** sin staging remoto no se valida
    previamente una réplica completa de configuración remota, DNS, Access,
    previews, bindings, migraciones remotas ni límites y consumo real; la
    compatibilidad local-producción debe verificarse explícitamente y los
    riesgos documentarse antes de cada exposición o cambio relevante. Estas
    limitaciones no autorizan crear staging ni recursos adicionales.
12. **Dependencias que no se cierran:** D-16 (proveedor de autenticación),
    D-18 (acceso de emergencia; política parcialmente resuelta, flujo
    operativo y pruebas pendientes), D-19 (política y destino de
    almacenamiento de imágenes), D-20 (cuotas y servicios Cloudflare), D-25
    y D-27 (decisiones pendientes relacionadas) y D-29 (retención y
    revisión jurídica) conservan su estado y se tramitan por separado.
    D-05 cuenta con la Alternativa C aceptada en F1.2 (sección 13.1); D-16,
    D-18 y D-29 conservan su estado parcial con la consolidación F1.2.
13. **Alcance exclusivamente arquitectónico y documental:** no autoriza
    modificar código o configuración, cambiar Wrangler o variables de
    entorno, crear o modificar Workers, D1, R2, dominios o recursos
    Cloudflare, configurar secretos o credenciales, ejecutar migraciones o
    modificar bases de datos, desplegar o publicar servicios, cambiar la
    tienda pública o su PWA, implementar importación/exportación de catálogo
    ni iniciar E4, E5 ni implementar D-05 u otra etapa o decisión
    pendiente.

**Efectos documentales:** D-30 pasa de pendiente a aprobada documentalmente
e integrada; la topología no está implementada ni verificada en producción,
no se crearon recursos, no hay respaldos T2 disponibles y no se autoriza
E4/E5 ni la implementación de D-05. No se modificó código, configuración, migraciones, D1, R2,
recursos Cloudflare, secretos, cuentas, dominios ni tienda pública. El Plan
Maestro local en `docs/plan-trabajo/` permanece ignorado por Git y fuera de
esta consolidación.

## 13. Consolidación F1.2 --- RBAC, cambios sensibles, exportación y seguridad (31/12/2026)

**Actualización:** 31 de diciembre de 2026 (versión documental 1.10).
Consolida las decisiones del propietario adoptadas durante la Fase 1.2.
Su alcance es exclusivamente documental: no implementa permisos,
endpoints, migraciones ni controles, no modifica D-03, D-30 ni otras
decisiones aprobadas y no inicia E4/E5.

### 13.1 D-05 --- Alternativa C aceptada

El propietario aceptó la Alternativa C: **RBAC fijo y extensible por
fases**. Criterios aprobados:

- Mantener los roles fijos actuales.
- Corregir primero las brechas y contradicciones existentes.
- Incorporar permisos granulares por acción y objeto de forma progresiva.
- Añadir alcance por objeto, sucursal u otras dimensiones solo cuando
  exista una necesidad de negocio definida.
- Evaluar administración configurable de roles únicamente en una fase
  posterior, si la operación lo justifica.
- No implementar ahora un sistema RBAC configurable completo.

La aceptación de la Alternativa C no aprueba por sí sola matrices ni
asignaciones de permisos posteriores; en particular, no aprueba la matriz
propuesta en F1.2-CATALOG-RBAC-04.

### 13.2 D-03.12 --- Permisos de catálogo y matriz propuesta

Los cuatro códigos `catalog.import`, `catalog.import.review`,
`catalog.import.approve` y `catalog.export` permanecen aprobados como
códigos desde D-03.12. Se conserva la separación de funciones:
preparar/cargar/validar; revisar conflictos y diferencias; aprobar dentro
del alcance autorizado; exportar. Preparar no equivale a aprobar; aprobar
no equivale a ejecutar; la ejecución respeta los permisos de escritura
correspondientes y los controles de D-03.

La asignación concreta de `catalog.import`, `catalog.import.review` y
`catalog.import.approve` a `owner`, `superadmin`, `admin_general` y
`sales_staff` sigue **pendiente de aprobación expresa** del propietario.
La matriz propuesta en F1.2-CATALOG-RBAC-04 conserva su naturaleza de
propuesta no aprobada y no se deriva de la aceptación de D-05. La única
asignación con aprobación expresa es la política conceptual de exportación
(sección 13.6).

### 13.3 Política de cambios sensibles en catálogo (aprobada)

El propietario aprobó la política de cambios sensibles en catálogo:

- Los cambios ordinarios se ejecutan mediante `products.write`.
- Los cambios sensibles requieren aprobación previa del propietario.
- La aprobación y la ejecución quedan registradas por separado.
- Sin aprobación disponible, el cambio no se ejecuta.
- El inventario mantiene su circuito independiente mediante
  `inventory.write`; la política no se amplía a operaciones de inventario.

Se consideran sensibles, como mínimo: precio de venta, costo, estados
comerciales de productos y variantes, stock mínimo y parámetros
comerciales equivalentes, y creación de productos o variantes con sus
precios y costos. La política rige los cambios sensibles manuales; las
actualizaciones sensibles importadas conservan además la aprobación previa
y los controles de D-03.10 y D-03.12. Su implementación técnica queda
pendiente y no autorizada por esta consolidación.

### 13.4 Doble control (aprobado)

El propietario aprobó expresamente:

- Quien aprueba no puede ejecutar su propia aprobación.
- El aprobador y el ejecutor deben ser usuarios distintos.
- Las cuentas son individuales.
- Se registra solicitud, aprobación, ejecución, identidad, fecha, hora y
  motivo.
- Si no hay un segundo usuario disponible, la operación queda pendiente.
- No hay excepciones automáticas ni aprobaciones retroactivas.

No se exige que solicitante, aprobador y ejecutor sean siempre tres
personas diferentes; la separación aprobador-ejecutor es el requisito
aprobado. Su implementación técnica queda pendiente.

### 13.5 D-18 --- Continuidad y emergencia

El propietario aprobó la separación entre autoridad técnica y autoridad
comercial:

- El superadministrador mantiene la autoridad técnica y de recuperación;
  esa autoridad no concede aprobación comercial.
- `admin_general` no recibe facultades comerciales de aprobación por
  defecto.
- Si el propietario no está disponible, las aprobaciones comerciales
  quedan pendientes.
- Una suplencia comercial requiere designación expresa del propietario,
  identidad individual, alcance y vigencia definidos.

La recuperación técnica no constituye una vía alternativa de aprobación
comercial. El flujo operativo y el acceso de emergencia de D-18 siguen
pendientes.

### 13.6 Exportación de catálogo (política conceptual aprobada)

- `owner` puede exportar mediante `catalog.export`.
- `superadmin`, `admin_general` y `sales_staff` no tienen permiso por
  defecto.
- Toda exportación debe quedar registrada en auditoría.
- La exportación no modifica Google Sheets, la tienda pública ni el
  catálogo.
- Se excluyen secretos, datos internos y registros de demostración.
- Se neutralizan fórmulas CSV para evitar ejecución no deseada al abrir
  los archivos.

La implementación de exportación no está autorizada por esta decisión
documental. La asignación de los demás permisos de catálogo permanece
pendiente.

### 13.7 D-16 --- Autenticación (recomendación técnica)

Criterio técnico recomendado para consolidación, no aprobación formal de
proveedor:

- Mantener la autenticación interna implementada en E2 para cuentas
  administrativas.
- No introducir ahora un proveedor externo de identidad administrativa.
- No rehacer MFA, sesiones, recuperación ni controles de autenticación ya
  implementados.
- Mantener el acceso de clientes separado del acceso del personal.
- El proveedor real de envío de WhatsApp OTP para clientes sigue sujeto a
  evaluación específica de coste, privacidad, disponibilidad y condiciones
  de uso.

No se contrata ni integra ningún proveedor; D-16 sigue pendiente en lo
formal.

### 13.8 D-29 --- Retención y revisión de auditorías

Controles consolidados en F1.2:

- Los registros de auditoría son append-only.
- No se permite modificación ni eliminación ordinaria.
- El acceso está restringido mediante permisos autorizados.
- Las consultas sensibles deben quedar trazadas.
- No se habilita eliminación automática por antigüedad mientras no exista
  una política de conservación aprobada.
- El plazo definitivo y la disposición documental quedan sujetos a
  revisión jurídica y de privacidad.
- No se inventa un plazo de 12 meses ni se declara conservación
  indefinida.
- La regla 080 de respaldos permanece separada de la política de retención
  de auditorías.

D-29 no queda cerrada en sus aspectos jurídicos y de privacidad.

### 13.9 Límites de la consolidación

Esta consolidación no autoriza implementar funcionalidades, modificar
código, Worker, frontend, backend ni migraciones, ni tocar D1, R2,
Cloudflare, dominios, secretos, cuentas o proveedores. No inicia E4, E5
ni etapas posteriores y no modifica la tienda pública ni Intelligence Lab.

## 14. Implementación local F1.2-RBAC-IMPL-01 --- doble control (01/01/2027)

**Actualización documental 1.11 (01/01/2027).** Registra la implementación
técnica local autorizada de la política de cambios sensibles y doble
control ya aprobada en las secciones 13.3, 13.4 y 13.5, sin crear
decisiones comerciales nuevas ni modificar el estado de las decisiones
existentes.

### 14.1 Decisiones vigentes (sin cambio)

Siguen vigentes las decisiones aprobadas en F1.2 (sección 13): D-05
Alternativa C; D-03.12 con `catalog.import`, `catalog.import.review`,
`catalog.import.approve` y `catalog.export` como códigos aprobados y
asignación de los tres primeros pendiente de aprobación expresa; política
aprobada de cambios sensibles; doble control aprobado; D-18 con autoridad
técnica y comercial separadas; D-16 como recomendación técnica; D-29 con
controles de auditoría consolidados y revisión jurídica/de privacidad
pendiente. La matriz de F1.2-CATALOG-RBAC-04 sigue siendo propuesta no
aprobada. Esta implementación no asigna `catalog.*` a ningún rol ni
modifica la matriz de roles. Importación/exportación, suplencia, RBAC
configurable y doble control de inventario/usuarios/configuración quedan
fuera de alcance.

### 14.2 Detalles técnicos implementados (no son nuevas decisiones)

-   **Migración `0008_rbac_double_control.sql`:** tablas
    `approval_requests`, `approval_decisions` y `approval_executions`
    separadas, con unicidad por solicitud, integridad referencial,
    restricciones de estado/operación/objetivo y triggers append-only e
    inmutabilidad; tabla técnica `approval_guard` para la guarda
    transaccional del batch D1. Aplicada solo en D1 temporal aislada de
    pruebas; no aplicada a D1 persistente ni remota.
-   **Autoridad de aprobación:** solo `owner` activo con
    `mfa_enabled = true` y sesión con MFA verificada puede aprobar o
    rechazar; `superadmin`, `admin_general` y `sales_staff` reciben 403
    `OWNER_APPROVAL_REQUIRED`. No se introduce un permiso nuevo de
    aprobación. Sin `owner` disponible las solicitudes quedan `pending`.
-   **Ejecución:** usuario activo con `products.write` distinto por
    `user_id` del aprobador; el aprobador no puede autoejecutar
    (`403 SELF_EXECUTION_FORBIDDEN`). El solicitante puede ser el mismo
    que aprueba o ejecuta; no se exigen tres personas.
-   **Cobertura de cambios sensibles:** precio (`price_bob`), costo
    (`cost_bob`) y estado de producto; `min_stock` y `active` de variante;
    creación de productos y variantes. Los intentos directos reciben
    `409 APPROVAL_REQUIRED`. Campos ordinarios siguen directos con
    `products.write`. El stock inicial no se aprueba por vía comercial:
    solo se gestiona con movimientos e `inventory.write`.
-   **Integridad:** hash canónico encadena operación, objetivo, payload y
    hash del estado previo; la ejecución usa solo el payload persistido
    aprobado e ignora cualquier payload nuevo del cliente; si el objeto
    cambió tras la aprobación se rechaza con `409 APPROVAL_OBJECT_CHANGED`
    y si el payload persistido no coincide con el hash, con
    `409 APPROVAL_TAMPERED`. La aprobación no es reutilizable y la
    solicitud ejecutada no se reejecuta.
-   **Estados:** `pending`, `approved`, `rejected`, `cancelled`,
    `executed`; rechazada o cancelada no se reactivan. Sin caducidad
    automática en el MVP; cancelación manual con identidad, fecha, hora y
    motivo.
-   **Atomicidad y auditoría:** cada transición (solicitud, aprobación,
    rechazo, cancelación, ejecución) y la mutación comercial se confirman
    en un único batch D1 con guarda condicional; eventos separados
    `approval.request`, `approval.approve`, `approval.reject`,
    `approval.cancel`, `approval.execute` más evento de catálogo en
    `audit_logs` con `request_id`. Un fallo de auditoría o mutación revierte
    todo el batch (fail-closed). Los eventos de ejecución identifican
    aprobador y ejecutor por separado. Se añadió trazabilidad `audit.read`
    a las consultas de `/api/audit`; sin secretos.
-   **Interfaz:** catálogo informa la aprobación requerida y prepara
    solicitudes; módulo de aprobaciones muestra valores actuales y
    propuestos, motivo, identidad y fecha/hora de decisión/ejecución, y
    solo ofrece acciones autorizadas según rol, MFA, permiso y separación
    aprobador-ejecutor.

### 14.3 Alcance y límites

Implementación y pruebas exclusivamente locales (worker local, D1
temporal aislada, frontend local). No se tocaron D1/R2/Cloudflare
productivos, dominios, secretos, cuentas, proveedores, tienda pública ni
Intelligence Lab; no se inició E4, importación/exportación ni despliegue
alguno. El estado de los códigos `catalog.*` y de la matriz propuesta no
cambia. Evidencia de pruebas en `README.md` (actualización 1.11).
