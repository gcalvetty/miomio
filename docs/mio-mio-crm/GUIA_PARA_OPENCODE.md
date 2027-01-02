# Guía de trabajo para OpenCode --- MÍO MÍO CRM

**Versión:** 1.11\
**Última actualización:** 1 de enero de 2027\
**Uso:** guía de operación futura. No autoriza ejecutar cambios por sí
misma. La versión 1.6 registró la aprobación documental de D-03.1 a
D-03.12 y remitió al contrato consolidado
`CONTRATO_CATALOGO_CSV_JSON.md`; la versión 1.7 corrige la consolidación
para distinguir decisiones aprobadas, definiciones contractuales,
propuestas técnicas pendientes e implementación pendiente; la versión 1.8
registra la política monetaria global A (D-36, 31/12/2026), alinea D-03.6
y `catalog.v1` en tratamiento ALIGN y documenta la resolución de la
contradicción con el Plan Maestro 6.4 sin cambio técnico; la versión 1.9
registra la aprobación documental de D-30 (Alternativa B: desarrollo y
pruebas locales y producción remota única, sin staging remoto) con
implementación y verificación de producción pendientes; la versión 1.10
consolida la Fase 1.2 (ver sección F1.2): D-05 Alternativa C aceptada,
política de cambios sensibles y doble control, política conceptual de
exportación, D-18, D-16 y controles de auditoría D-29, sin implementación.
La implementación de importación/exportación sigue pendiente y no
autorizada.

## 1. Contexto del proyecto

-   Repositorio: `gcalvetty/miomio`.
-   Ruta histórica registrada:
    `P:\02 - Proyectos\Pro_2026\08 - Mio Mio IA`.
-   Tienda actual: HTML/CSS/JS, PWA en `app/`, Cloudflare Assets, Google
    Sheets/CSV y flujo de carrito/WhatsApp.
-   No asumir que la rama, estado Git o archivos históricos siguen
    iguales; verificar al comenzar.
-   CRM y Intelligence Lab son proyectos separados.

## 2. Principios obligatorios

1.  Leer contexto y documentación antes de proponer cambios.
2.  Comprobar rama, estado Git, archivos modificados y cambios sin
    guardar.
3.  No cambiar a `main`.
4.  No sobrescribir trabajo existente.
5.  No inventar requisitos ni convertir propuestas en decisiones.
6.  No incluir secretos en código, prompts, logs ni commits.
7.  Mantener datos de prueba separados de datos reales.
8.  Priorizar opciones gratuitas y portables.
9.  No depender de IA para operaciones esenciales.
10. Toda operación sensible debe ser autorizada por servidor, trazable e
    idempotente cuando corresponda.

## 3. Flujo previo a cualquier tarea

### Fase A --- Lectura

-   Leer `docs/AI_CONTEXT.md` si existe.
-   Leer documento maestro, matrices y registro de decisiones.
-   Identificar la regla aplicable y su estado.
-   Distinguir CONFIRMADO, APROBADO, PROPUESTO, PENDIENTE y DESCARTADO.

### Fase B --- Inspección de solo lectura

-   Comprobar rama actual.
-   Comprobar `git status`.
-   Revisar archivos afectados.
-   Identificar dependencias, scripts, migraciones y configuración.
-   No asumir que una captura histórica describe el estado actual.

### Fase C --- Plan

-   Describir alcance, archivos y datos afectados.
-   Identificar riesgos, precondiciones y reversión.
-   Señalar decisiones pendientes.
-   No ejecutar mutaciones mientras falte autorización.

### Fase D --- Ejecución autorizada

-   Trabajar primero en entorno aislado.
-   Hacer cambios pequeños y revisables.
-   Mantener migraciones versionadas.
-   Probar con datos ficticios.
-   Verificar efectos secundarios.
-   Documentar evidencia y resultados.

### Fase E --- Publicación

-   Preparar checklist de seguridad, backup, regresión y rollback.
-   Obtener autorización específica.
-   No publicar por inferencia a partir de una aprobación documental.

## 4. Límites de autorización

  -----------------------------------------------------------------------
  Acción                              Tratamiento
  ----------------------------------- -----------------------------------
  Leer documentación/código           Solo si está dentro del alcance
                                      autorizado

  Analizar y proponer                 Permitido en modo documental

  Editar archivos del repositorio     Requiere autorización específica

  Instalar dependencias               Requiere autorización específica

  Cambiar configuración               Requiere autorización específica

  Crear D1/R2/Workers/recursos        Requiere autorización específica y
                                      verificación de costos

  Modificar datos reales              Requiere autorización específica,
                                      backup y controles

  Commit                              Requiere autorización expresa

  Push                                Requiere autorización expresa

  Merge                               Requiere autorización expresa

  Deploy                              Requiere autorización expresa

  Contratar/activar servicio de pago  Requiere autorización expresa
  -----------------------------------------------------------------------

## 5. Arquitectura objetivo, no implementada

-   Frontend administrativo independiente.
-   API autenticada en backend.
-   Servicios de dominio separados de presentación.
-   D1 como fuente central futura, después de etapa autorizada y PoC.
-   R2 para imágenes, sujeto a cuotas, costos y autorización.
-   Google Sheets conserva autoridad inicial del catálogo hasta corte
    aprobado.
-   No doble escritura permanente entre Sheets y D1.
-   No reutilizar `app/` como CRM sin auditoría y decisión.
-   No usar credenciales productivas en previews o pruebas.
-   Bases y secretos separados por entorno.
-   Topología D-30 aprobada documentalmente (31/12/2026): desarrollo y
    pruebas locales, producción remota única, sin staging remoto;
    implementación y verificación en producción pendientes (ver sección
    D-30).

## 6. Etapas y gates

  -----------------------------------------------------------------------
  Etapa                   Propósito               Condición mínima
  ----------------------- ----------------------- -----------------------
  E0                      Auditoría y decisiones  Inspección de solo
                                                  lectura y entregables
                                                  documentales
                                                  autorizados

  E1                      Fundación               Topología aprobada,
                                                  entornos aislados,
                                                  costos revisados, PoC
                                                  D1 autorizada

  E2                      Seguridad               Autenticación, MFA,
                                                  RBAC, sesiones,
                                                  recuperación y
                                                  privacidad

  E3                      Catálogo/dashboard      Contrato CSV, IDs e
                                                  importación idempotente

  E4                      Pedidos                 Estados, permisos y
                                                  pagos definidos; sin
                                                  efecto de stock hasta
                                                  autorización

  E5                      Inventario              Política de stock,
                                                  concurrencia, libro y
                                                  corte aprobados

  E6                      Informes/finanzas       Reconocimiento de
                                                  ventas y alcance fiscal
                                                  definidos

  E7                      IA/integraciones        Núcleo funciona sin IA;
                          avanzadas               privacidad y
                                                  dependencias evaluadas

  E8                      Aceptación final        Pruebas, respaldo
                                                  restaurado,
                                                  conciliación y riesgos
                                                  aceptados
  -----------------------------------------------------------------------

## 7. Reglas técnicas de seguridad

-   Denegar por defecto.
-   Autorizar en backend por acción, objeto y alcance.
-   MFA para privilegios administrativos.
-   Sesiones revocables y con expiración.
-   No almacenar secretos en repositorios.
-   No permitir SQL libre desde cliente o IA.
-   No borrar movimientos históricos; corregir mediante eventos
    compensatorios auditados.
-   Idempotencia en operaciones con reintentos.
-   No declarar éxito cuando el resultado sea incierto; verificar
    persistencia.
-   Backups y restauraciones se prueban en entorno aislado.
-   Logs no deben incluir contraseñas, tokens ni información personal
    innecesaria.

## 8. Protocolo de respuesta de OpenCode

Para cada tarea, informar: 1. Qué regla y decisión la habilitan. 2. Qué
se inspeccionó. 3. Qué archivos o componentes se verían afectados. 4.
Qué riesgos y dependencias existen. 5. Qué pruebas se realizarían. 6.
Qué autorización falta, si corresponde. 7. Qué evidencia demostraría el
resultado.

OpenCode no debe afirmar que una tarea está terminada si solo preparó
una propuesta o ejecutó pruebas parciales.

## 9. Módulo de entregas: reglas aprobadas, estado técnico y evidencia

La actualización 1.1 incorporó el estado documental aprobado del módulo
de entregas. La actualización 1.2 registró su cierre técnico, evidencia y
estado de migraciones. La actualización 1.3 incorpora las decisiones
aprobadas el 29 de diciembre de 2026 sobre cancelaciones y `/fulfill`
(D-34 y D-35). Ninguna de ellas amplía por sí misma la autorización de
cambios.

### Reglas aprobadas

-   Permisos: `owner`, `superadmin` y `admin_general` tienen
    `deliveries.read` y `deliveries.write`; `sales_staff` únicamente
    `deliveries.read` y no tiene `deliveries.write`.
-   Una entrega por orden.
-   Solo las órdenes `paid` pueden iniciar una entrega.
-   Estados: `pending`, `preparing`, `dispatched` y `delivered`;
    despacho opcional.
-   Listado, detalle y seguimiento mediante bitácora de eventos inmutable;
    se registran responsable, fecha/hora y observaciones internas.
-   Confirmar la entrega cambia la orden de `paid` a `fulfilled`; la
    actualización de entrega, evento y orden es atómica.
-   Cancelaciones con entregas abiertas (D-34): el cliente no puede
    cancelar órdenes; `sales_staff` no tiene permisos para cancelar;
    `owner`, `superadmin` y `admin_general` pueden gestionar excepciones.
    Si una entrega ya fue despachada, no se permite cancelarla desde el
    CRM sin una política específica aprobada. No se elimina ni altera el
    historial de entregas.
-   Endpoint `/fulfill` (D-35): se mantiene temporalmente por
    compatibilidad y no debe convertirse en una vía alternativa para
    confirmar entregas. La confirmación corresponde al flujo de entregas
    mediante el estado `delivered`; se mantienen los controles de
    permisos, auditoría y transacciones. Su posible eliminación se
    evaluará posteriormente, verificando primero que no existan
    dependencias.
-   Notificaciones exclusivamente internas.
-   Integración dentro del módulo Ventas.

### Límites

No incorporar tarifas, transportistas, entregas parciales,
reprogramaciones, devoluciones, comprobantes no aprobados, movimientos
adicionales de inventario ni reconocimiento automático de ventas. No
modificar importes ni pagos. Las observaciones internas no deben ser
visibles para clientes.

### Implementación técnica y migraciones

-   `0006_order_deliveries.sql` crea `order_deliveries`,
    `order_delivery_events`, índices, triggers y los permisos
    `deliveries.read` y `deliveries.write` con las asignaciones de D-31.
    La API valida los permisos en el servidor y deniega por defecto.
-   D1 local persistente de desarrollo identificada:
    `crm/worker/wrangler.jsonc` entorno por defecto (`mio-mio-crm-dev`,
    ID `00000000-0000-0000-0000-000000000000`), archivo
    `9ba2b04...sqlite` en `.wrangler/state/v3/d1`. Allí se aplicaron en
    orden `0005_order_exchanges.sql` y `0006_order_deliveries.sql` el 28
    de diciembre de 2026, previo respaldo verificado.
-   D1 local persistente de pruebas: entorno `env.test`
    (`mio-mio-crm-test`, ID `00000000-0000-4000-8000-000000000001`),
    archivo `37202af...sqlite`; permanece en `0001`–`0002` y no fue
    modificada.
-   Respaldo previo: `C:\Users\gcalv\AppData\Local\Temp\opencode\mio-crm-d1-dev-backup-20261228-212401\`
    (base de 634 880 bytes, `integrity_check = ok`, manifiesto y copia de
    metadatos; restauración probada en copia aislada). El estado remoto no
    fue consultado ni verificado. Una autorización no equivale a una
    ejecución.

### Evidencia reportada (no auditoría independiente)

-   De la clausura del 28 de diciembre de 2026 (no repetida el 29): SQL
    21/21 PASS en D1 temporal aislada; API E2E 94/94 PASS en D1 temporal
    aislada (incluye idempotencia y concurrencia); permisos/revocación
    10/10 PASS en D1 temporal aislada; UI de navegador `admin_general`
    PASS, `superadmin` PASS y `sales_staff` solo lectura PASS; build y
    lint PASS en `crm/web`.
-   Previa a esa clausura, no repetida: regresión de cambios de prendas
    69/69 PASS (no se modificó código compartido); UI propietario PASS.

### Pendientes

No quedan pendientes de decisión sobre cancelaciones con entregas
abiertas ni sobre `/fulfill`: ambos puntos quedaron resueltos por D-34 y
D-35 el 29 de diciembre de 2026. La eventual eliminación de `/fulfill`
queda sujeta a evaluar dependencias y a autorización posterior. Las
pruebas de interfaz de `admin_general` y `superadmin` quedaron
completadas el 28 de diciembre de 2026 y no figuran como pendientes.

Esta actualización documental del 29 de diciembre de 2026 no ejecutó
pruebas ni re-verificó el estado técnico de D-34 y D-35.

## E2 --- Seguridad y Acceso (actualización 1.4, 29/12/2026)

### Alcance implementado

-   Backend: `auth.ts`, `mfa.ts`, `util.ts`, `index.ts`, `portal.ts`,
    `misc.ts`, `cash.ts`; migración `0007_security_e2.sql`; frontend
    `App.tsx`, `types.ts` y `modules/Settings.tsx`.
-   MFA TOTP obligatoria para roles privilegiados y roles con
    `users.manage`/`settings.manage`; códigos de recuperación de un solo
    uso; sesiones administrativas de 8 h absolutas y 60 min de
    inactividad con revocación; RBAC anti-escalada; auditoría
    append-only con redacción de secretos; portal separado con
    anti-enumeración, rate-limit y `dev_code` solo en `development`.
-   La cadena `AUTH_ENCRYPTION_KEY` debe configurarse como secreto en
    entornos reales; el respaldo local solo se admite fuera de producción.

### Pruebas y comandos

-   Suite aislada: `node crm\tests\e2\security-e2.test.mjs` desde la raíz
    del repositorio. Crea D1 temporales con `fs.mkdtempSync` y
    `--persist-to`, levanta `wrangler dev --local` en un puerto libre y
    usa solo datos ficticios. No debe ejecutarse contra bases
    persistentes ni producción.
-   Resultado reportado: 78/78 PASS, 0 FAIL (log final en
    `C:\Users\gcalv\AppData\Local\Temp\opencode\e2-security-test-run6.log`).
    La evidencia no constituye auditoría independiente.
-   Controles adicionales: `npm run build` y `npm run lint` en `crm/web`
    PASS; `npx wrangler deploy --dry-run --outdir <tmp>` en
    `crm/worker` PASS; `git diff --check` sin errores.

### Límites y pendientes

-   `0007_security_e2.sql` solo se aplicó en D1 temporales aisladas de
    prueba; no se aplicó a la D1 local persistente de desarrollo
    (`0001`–`0006`) ni a la de pruebas (`0001`–`0002`). No hubo
    despliegue ni verificación remota.
-   No se eligió proveedor de autenticación de pago ni se agregaron
    dependencias/servicios con facturación. D-16, D-18 y D-29 conservan su
    estado parcial con la consolidación F1.2 (ver sección F1.2: D-16
    recomendación técnica de mantener autenticación interna de E2; D-18
    autoridad técnica y comercial separadas; D-29 controles de auditoría
    consolidados, plazo definitivo sujeto a revisión jurídica); D-30 fue
    aprobada documentalmente el 31/12/2026 (ver sección D-30,
    implementación pendiente); no se automatizó la retención de auditoría.
    No iniciar E3 sin autorización expresa.

## E3 --- Catálogo (actualización 1.5, 29/12/2026)

E3 fue autorizada dentro de su alcance controlado, con publicación
(commit, push y merge en `main`) y sin desplegar a producción. La
importación CSV/JSON y la sincronización con la tienda no se ejecutaron
por estar bloqueadas por D-03, D-01 y D-02.

### Alcance implementado

-   Backend: `crm/worker/src/catalog.ts` (sin migración nueva).
    Endurecimiento de acceso en imágenes y categorías; validación de alta
    de producto y variantes; creación atómica en lote D1 con rechazo de
    duplicados (SKU, `variant_code` y variantes repetidas en la misma
    solicitud) y conflicto 409 en concurrencia; edición de producto con
    SKU único, estado, precio, costo, categoría y verificación de
    compatibilidad de tallas al cambiar de categoría; edición de variante
    (talla, color, `variant_code`, stock mínimo, activa) con rechazo
    explícito de `stock_qty` y `product_id`; validación de URLs de imagen
    y auditoría antes/después de las modificaciones.
-   Frontend: `crm/web/src/modules/Catalog.tsx` con edición de variante
    condicionada a `products.write`; el ajuste de stock permanece
    separado y condicionado a `inventory.write`.
-   Reglas tomadas como referencia (aprobadas): 047, 048 y 066. E3
    respetó el límite de 047 de no agregar movimientos de inventario,
    mantuvo los campos de precio/costo existentes conforme a 048 y no
    implementó la importación/exportación de 066 por el bloqueo de D-03.
    No se implementaron movimientos de inventario nuevos, descuentos
    automáticos de stock, sincronización con la tienda ni
    importación/exportación CSV/JSON.
-   La sección 6 (etapa E3) de este documento enumera el contrato CSV y
    los identificadores como criterio de gate; D-03 mantiene pendiente la
    definición de columnas obligatorias, identificadores, mapeos y reglas
    de resolución de duplicados.

### Pruebas y comandos

-   Suite aislada: `node crm/tests/e3/catalog-e3.test.mjs` desde la raíz
    del repositorio. Crea D1 temporales con `fs.mkdtempSync` y
    `--persist-to`, aplica `0001`–`0007`, levanta `wrangler dev --local`
    en un puerto libre y usa solo datos ficticios.
-   Resultado reportado: 27/27 PASS, 0 FAIL (log final en
    `C:\Users\gcalv\AppData\Local\Temp\opencode\e3-catalog-test-run2.log`).
    La evidencia no constituye auditoría independiente.
-   Controles adicionales: `npm run build` y `npm run lint` en `crm/web`
    PASS; `npx wrangler deploy --dry-run --outdir <tmp>` en `crm/worker`
    PASS; `git diff --check` sin errores; sin dependencias nuevas ni
    credenciales reales.

### Límites y pendientes

-   E3 no agrega migraciones; se mantiene `0001`–`0007`. Las pruebas solo
    usaron D1 temporales aisladas; no se modificaron las D1 persistentes
    de desarrollo (`0001`–`0006`) ni de pruebas (`0001`–`0002`). No hubo
    despliegue ni verificación remota.
-   Importación/exportación CSV/JSON, staging, deduplicación e
    idempotencia de importación: bloqueadas por D-03. Faltan columnas
    obligatorias/opcionales exactas, identificadores y claves externas,
    mapeos/transformaciones, regla de resolución de duplicados y formato
    de archivo/flujo de aprobación. No se inventaron definiciones.
-   Autoridad del catálogo: D-01 mantiene a Google Sheets como autoridad
    inicial; no se declaró a D1 como fuente de verdad ni se hizo corte de
    datos reales. D-02 mantiene pendiente la integración con la tienda; no
    se modificó la tienda pública.
-   D-05 quedó con la Alternativa C aceptada en F1.2 (ver sección F1.2);
    D-16, D-18 y D-29 conservan su estado parcial con la consolidación
    F1.2; D-30 fue aprobada documentalmente el 31/12/2026 (ver sección
    D-30, implementación pendiente); las reglas pendientes 028 y 063–065,
    los conflictos 032 y 062, y el cotejo pendiente de 004. No iniciar E4
    sin autorización expresa.

## D-03 --- Contrato de catálogo CSV/JSON (actualización 1.9, 31/12/2026)

**Decisiones aprobadas documentalmente; contrato definido documentalmente;
implementación no autorizada.** El usuario aprobó el 30/12/2026 las
decisiones D-03.1 a D-03.12 consolidadas en
`CONTRATO_CATALOGO_CSV_JSON.md` (documento 1.3 desde la alineación
monetaria del 31/12/2026, documento 1.4 desde la coherencia D-30 y
documento 1.5 desde la consolidación F1.2 del 31/12/2026, `catalog.v1`).
La propuesta `PROPUESTA_CONTRATO_CATALOGO_CSV_JSON.md` se conserva como
antecedente. La sección E3 anterior refleja el estado histórico del
29/12/2026, cuando D-03 estaba pendiente.

**Política monetaria global A (D-36, 31/12/2026):** autoridad vigente.
Importes enteros BOB sin centavos; alcance solo BOB, sin multimoneda ni
conversión automática. Confirmaciones: (1) precios/costos fraccionarios se
rechazan y envían a revisión sin redondeo automático; (2) precios y costos
del negocio en enteros BOB, con separación precio/costo; (3) anticipo de
reserva del 60 % redondeado hacia arriba al siguiente boliviano entero,
equivalente a `Math.ceil(total * 60 / 100)`, vigencia 24 horas; (4)
cupones/descuentos/premios fijos en enteros BOB y porcentuales futuros
sujetos a decisión independiente; (5) solo BOB sin multimoneda ni
conversión; (6) `catalog.v1` rechaza o revisa importes ambiguos,
fraccionarios o con moneda no identificada sin convertir, redondear ni
asumir BOB. `catalog.v1` queda en tratamiento ALIGN y D-03.6 alineada; la
contradicción con el Plan Maestro 6.4 quedó resuelta documentalmente.

**Consolidación F1.2 (31/12/2026):** D-05 Alternativa C aceptada (RBAC
fijo extensible por fases); los cuatro códigos `catalog.import`,
`catalog.import.review`, `catalog.import.approve` y `catalog.export`
siguen aprobados, con la separación preparar / revisar / aprobar /
ejecutar / exportar. La asignación de `catalog.import`,
`catalog.import.review` y `catalog.import.approve` a roles sigue pendiente
de aprobación expresa y la matriz de F1.2-CATALOG-RBAC-04 conserva su
naturaleza de propuesta no aprobada. La política conceptual de exportación
quedó aprobada (`owner` mediante `catalog.export`; `superadmin`,
`admin_general` y `sales_staff` sin permiso por defecto; toda exportación
registrada en auditoría; no modifica Google Sheets, tienda pública ni
catálogo; excluye secretos, datos internos y registros de demostración;
neutraliza fórmulas CSV). También quedaron aprobados la política de
cambios sensibles manuales y el doble control (aprobador y ejecutor,
usuarios distintos por identidad). Sin implementación.

### Alcance aprobado (resumen)

-   Campos mínimos aprobados del origen: `id`, `nombre`, `categoria`,
    `precio`, `activo`.
-   Identidad principal: IDs internos D1; correspondencia futura
    `external_id_map`; coincidencia exacta por ID externo verificado, sin
    similitud; `sku` secundario no universal. Los nombres canónicos como
    `product_external_id` o `variant_code` son propuesta pendiente de
    validación.
-   No se asume estabilidad del `id` de Sheets ni de `submission_id`; sin
    verificación no se habilitan actualizaciones desde Sheets.
-   Categorías de origen y comerciales diferenciadas: sin mapeo automático
    desde `niñas`/`niños`/`bebés`; tabla de correspondencia pendiente de
    decisión.
-   Productos y variantes: CSV una fila por variante; agrupación bajo
    producto mediante identificadores externos verificados y reglas de
    consistencia; al menos una variante; tallas D1 para ropa y texto libre
    para peluches; `0-3M`→`0-3`, `3-6M`→`3-6`; `6-12M` y `1` no admitidas
    sin cambio separado.
-   Precios y costos para `catalog.v1` (ALIGN a política A, D-03.6/D-36):
    enteros en BOB; sin redondeo ni conversión automática; no asumir BOB
    si la moneda de origen no está identificada; no inferir costo desde el
    precio; ambiguos, fraccionarios, decimales, coma, símbolos o moneda no
    identificada/distinta → rechazo o revisión conservando valor original.
    Contradicción con Plan Maestro 6.4 resuelta el 31/12/2026 a favor de
    la política A, con trazabilidad de la propuesta anterior.
-   Inventario: la importación no modifica `stock_qty` ni
    `inventory_movements`; la observación de stock de origen no es stock
    vendible; `stock_mirror` no existe.
-   Imágenes: `url_imagen` es referencia externa; sin descarga, copia ni
    eliminación automática (incluido Drive→R2); conservar validación de
    acceso, legitimidad, formato y tamaño; protocolo permitido pendiente de
    definición técnica; R2 sigue sujeto a D-19.
-   Campos sin destino (`subcategoria`, `temporada`, `destacado`,
    `es_novedad`, `fecha_ingreso`, `fecha_publicacion`) se conservan en
    reporte/staging, no se descartan. `activo` permanece como campo mínimo;
    su correspondencia con el estado interno está pendiente de definición.
-   Duplicados y actualizaciones: clasificación de registros y conflictos;
    vista previa de datos actuales y previstos; confirmación antes de
    actualizar; no sobrescribir automáticamente; no eliminar por ausencia;
    idempotencia, atomicidad y concurrencia; auditoría de quién autoriza y
    ejecuta. La estrategia concreta (`create_only`, `stale`, hash, etc.) es
    propuesta técnica pendiente, no aprobada.
-   Límites iniciales aprobados, sujetos a validación técnica (D-20): 5 MB
    por archivo, máximo 1.000 registros por importación, tiempo máximo de
    procesamiento 60 segundos y una importación simultánea por usuario;
    `Idempotency-Key` obligatoria. Otros parámetros (10.000 filas/variantes,
    5.000 productos, 64 columnas, profundidad JSON 6, paginación 100–200)
    son propuesta pendiente de evaluación, no límites aprobados.
-   Permisos aprobados: `catalog.import`, `catalog.import.review`,
    `catalog.import.approve` y `catalog.export`, con separación entre
    preparar, importar, revisar conflictos, aprobar, ejecutar y consultar
    auditoría. La asignación concreta a roles queda pendiente de definición
    y aprobación; no se asigna automáticamente a `owner`, `superadmin`,
    `admin_general` ni `sales_staff`. Implementación en RBAC pendiente.

### Propuestas técnicas y definiciones pendientes (no aprobadas)

-   Nombres canónicos del CSV/JSON (`product_external_id`, `variant_code`,
    `product_name`, `product_status`, etc.) y reglas concretas de
    obligatoriedad, unicidad y agrupación.
-   Protocolo permitido de URL de imágenes, límite de URL y representación
    CSV/JSON.
-   Correspondencia exacta de `activo` con el estado interno del CRM.
-   Estrategia concreta de clasificación y actualización (`create_only`,
    `unchanged`, `update_candidate`, `stale`, hash, SKU en conflicto,
    cuarentena).
-   Parámetros técnicos propuestos: 10.000 filas/variantes, 5.000 productos,
    64 columnas, profundidad JSON 6, paginación 100–200 y longitudes de
    campo.

### Lo que sigue prohibido sin autorización expresa

-   Implementar importadores/exportadores, endpoints, UI, validaciones o
    pruebas de importación.
-   Crear tablas (`external_id_map`, `integration_runs`,
    `integration_operations`, `data_conflicts`, `stock_mirror`),
    migraciones o permisos RBAC nuevos.
-   Conectar Google Sheets, Drive o Apps Script; descargar o transferir
    imágenes; tocar R2 de producción.
-   Modificar la tienda pública/PWA, declarar integración con tienda o
    iniciar E4/E5.
-   Tratar la aprobación documental como autorización de ejecución.

### Pendientes antes de implementar

-   Verificación: estructura y contenido real de Sheets, Apps Script y
    Drive; unicidad, estabilidad e inmutabilidad de `id`; persistencia de
    `submission_id`; URLs reales de imagen; volumen real; cuotas
    Cloudflare/D1 (D-20) para validar 5 MB, 1.000 registros, 60 segundos y
    una importación simultánea por usuario.
-   Decisión/definición: tabla de correspondencia de categorías; tallas
    `6-12M`/`1`; nombres canónicos y reglas de campo; correspondencia de
    `activo`; protocolo de URL; estrategia concreta de actualización;
    parámetros técnicos propuestos; asignación de `catalog.import`,
    `catalog.import.review` y `catalog.import.approve` a roles; extensión
    de esquema para campos sin destino; nuevos `source_system`; retención
    de staging/reportes (D-29). La unidad menor y la política monetaria
    global ya no son pendientes: quedaron resueltas por la política A
    (D-36) el 31/12/2026. El doble control y la política de cambios
    sensibles quedaron aprobados en F1.2; la política conceptual de
    exportación asigna `catalog.export` a `owner`.
-   D-01, D-02, D-19, D-20, D-25 y D-27 conservan su estado; D-05 quedó con
    la Alternativa C aceptada en F1.2; D-29 conserva su estado parcial con
    los controles de auditoría consolidados en F1.2; D-30 quedó aprobada
    documentalmente el 31/12/2026 (ver sección D-30, implementación
    pendiente). La contradicción con Plan Maestro 6.4 quedó resuelta
    documentalmente por la política A (D-36); la sección 6.4 del Plan
    refleja la política vigente y conserva trazabilidad de la propuesta
    anterior desplazada, sin cambio técnico.

## D-30 --- Topología de entornos y barreras de producción (actualización 1.9, 31/12/2026)

**Decisión aprobada documentalmente; implementación no autorizada.** El
propietario aprobó el 31/12/2026 la Alternativa B: desarrollo y pruebas
exclusivamente locales, una única instancia remota de producción, sin
staging remoto, y separación estricta de configuraciones, credenciales,
secretos, bases de datos y recursos por entorno. La ausencia de staging
remoto se acepta como limitación consciente, compensada con controles
previos obligatorios y evidencia verificable.

### Condiciones aprobadas

-   **Desarrollo y pruebas locales:** D1 independientes, datos ficticios
    aislados, R2 local simulado sin acceso implícito a productivos, sin
    secretos ni bindings productivos y sin posibilidad de modificar datos
    reales. Pruebas con `crons: []` o equivalente explícito. Los entornos
    sobrescriben explícitamente bindings, variables y triggers y no
    dependen de la herencia del nivel superior de Wrangler.
-   **Producción remota:** Worker y D1 independientes; R2 solo si D-19 se
    resuelve y existe autorización expresa; secretos exclusivos;
    `ENVIRONMENT=production` explícito; dominio independiente de la tienda
    pública, pendiente de decisión. No se habilitan datos reales hasta
    cumplir seguridad y respaldo.
-   **Fallo cerrado:** configuración productiva explícita y verificable;
    `ENVIRONMENT=production` obligatorio en despliegue; rechazo de
    operaciones productivas si falta, está vacío o es incorrecto;
    `AUTH_ENCRYPTION_KEY` obligatoria como secreto requerido de producción;
    prohibición absoluta de la clave local fija o fallback equivalente;
    bindings, variables y secretos independientes; validaciones en
    despliegue y ejecución, sin asumir evento de arranque tradicional; una
    configuración incompleta no se degrada silenciosamente a desarrollo ni
    permite operaciones sensibles. Debe demostrarse que falla de forma
    segura.
-   **Barrera frente a la tienda pública:** despliegues del CRM solo desde
    `crm/worker/`, configuración Wrangler específica del CRM, credenciales
    y tokens de mínimo privilegio y prohibición de aplicar accidentalmente
    el `wrangler.jsonc` raíz. No se modifica ni despliega la tienda pública
    desde esta topología; dominio, Worker, recursos y credenciales quedan
    separados.
-   **Dominio, frontend y API:** dominio pendiente; preferencia por
    frontend y API bajo el mismo origen del CRM (`/api` encaminada al
    Worker). Cualquier separación requiere propuesta específica de CORS,
    cookies, credenciales, CSRF, dominios permitidos y exposición de
    endpoints. No se autoriza registrar dominios, modificar DNS ni publicar
    rutas.
-   **Evidencia mínima bloqueante antes de exponer producción:** D-16
    resuelto y D-18 cerrado en flujo operativo y acceso de emergencia, o
    controles equivalentes aprobados; inventario completo de hostnames,
    dominios, previews, `workers.dev` y versiones; pruebas negativas de
    acceso alternativo; ausencia de bindings y secretos productivos en
    desarrollo y pruebas; T2 definido, compatible con coste cero, probado y
    con restauración aislada verificada; procedimiento de migración con
    respaldo, autorización y registro; medición de cuotas, CPU y consumo
    con umbrales y alertas; custodia, acceso, rotación y revocación de
    secretos; configuración productiva explícita y fallo cerrado
    verificados; separación comprobada del despliegue del CRM respecto de
    la tienda pública. La falta de cualquiera impide considerar autorizada
    la exposición.
-   **Respaldos:** regla 080 —copias diarias, retención de 30 días, copia
    semanal independiente, cifrado, acceso restringido, pruebas de
    restauración aislada, RPO 24 h y RTO 8 h—. Time Travel gratuito de D1
    (7 días) no sustituye T2. No se expone producción con datos reales sin
    T2 definido, verificado y probado, salvo excepción expresa del
    propietario; cualquier pago requiere autorización previa; retención y
    eliminación sujetas a D-29.
-   **Cron:** solo en producción cuando su función esté aprobada; pruebas
    con `crons: []` o equivalente explícito; sin herencia accidental. La
    configuración actual `* * * * *` debe revisarse antes de cualquier
    despliegue.
-   **Migraciones:** validación local, revisión de compatibilidad y
    riesgos, respaldo productivo previo, autorización expresa, ejecución
    controlada, registro de versión/resultado/evidencia, verificación
    posterior y recuperación documentada. No se ejecutan migraciones por
    esta decisión.
-   **Costos y límites:** solo servicios y cuotas gratuitas; no se autoriza
    activar planes Paid, contratar servicios o suscripciones, incorporar
    dependencias pagas, habilitar facturación automática ni aceptar checkout
    o facturación sin autorización. Verificar condiciones vigentes de
    Cloudflare antes de activar recursos; D-20 (Cuotas y servicios
    Cloudflare) sigue pendiente de verificación. Si un requisito no puede
    cumplirse con coste cero, se documenta la limitación y se solicita
    decisión sin reducir silenciosamente el requisito.
-   **Limitaciones de Alternativa B:** sin staging remoto no se valida
    previamente configuración remota, DNS, Access, previews, bindings,
    migraciones remotas ni límites y consumo real; la compatibilidad
    local-producción debe verificarse explícitamente y los riesgos
    documentarse antes de cada exposición o cambio relevante. No se autoriza
    crear staging ni recursos adicionales.
-   **Dependencias:** D-19, D-20, D-25 y D-27 conservan su estado y se
    tramitan por separado. D-05: Alternativa C aceptada en F1.2; D-16,
    D-18 y D-29 conservan su estado parcial con la consolidación F1.2.

### Alcance y prohibiciones

La aprobación es exclusivamente arquitectónica y documental. No autoriza
modificar código o configuración, Wrangler o variables de entorno, crear o
modificar Workers, D1, R2, dominios o recursos Cloudflare, configurar
secretos o credenciales, migrar o modificar bases de datos, desplegar o
publicar servicios, cambiar la tienda pública o su PWA, implementar
importación/exportación de catálogo ni iniciar E4, E5, D-05 u otra etapa o
decisión pendiente. La topología no está implementada ni verificada en
producción; no se crearon recursos ni respaldos T2. El Plan Maestro local
en `docs/plan-trabajo/` permanece ignorado por Git y fuera de esta
consolidación.

## F1.2 --- Consolidación RBAC y seguridad (actualización 1.10, 31/12/2026)

**Alcance documental; no implementa permisos, endpoints, migraciones ni
controles y no inicia E4/E5.** Consolida las decisiones del propietario
de la Fase 1.2 (detalle en `REGISTRO_DE_DECISIONES.md`, sección 13).

-   **D-05 --- Alternativa C aceptada:** RBAC fijo y extensible por fases.
    Mantener los roles fijos actuales; corregir primero las brechas y
    contradicciones; permisos granulares por acción y objeto progresivos;
    alcance por objeto, sucursal u otras dimensiones solo con necesidad de
    negocio definida; administración configurable de roles únicamente en
    fase posterior si se justifica; no implementar ahora RBAC configurable
    completo. No aprueba matrices ni asignaciones concretas.
-   **D-03.12 --- Permisos de catálogo:** cuatro códigos aprobados
    (`catalog.import`, `catalog.import.review`, `catalog.import.approve`,
    `catalog.export`); separación preparar / revisar / aprobar / ejecutar /
    exportar; preparar no equivale a aprobar; aprobar no equivale a
    ejecutar; la ejecución respeta permisos de escritura y controles D-03.
    Asignación de los tres primeros a `owner`, `superadmin`,
    `admin_general` y `sales_staff` pendiente de aprobación expresa; matriz
    de F1.2-CATALOG-RBAC-04 como propuesta no aprobada.
-   **Cambios sensibles manuales (aprobada):** ordinarios con
    `products.write`; sensibles requieren aprobación previa del
    propietario; aprobación y ejecución registradas por separado; sin
    aprobación disponible no se ejecuta; inventario mantiene su circuito
    independiente con `inventory.write`. Sensibles como mínimo: precio de
    venta, costo, estados comerciales de productos y variantes, stock
    mínimo y parámetros comerciales equivalentes, creación de productos o
    variantes con precios y costos.
-   **Doble control (aprobado):** quien aprueba no puede ejecutar su propia
    aprobación; aprobador y ejecutor usuarios distintos; cuentas
    individuales; registro de solicitud, aprobación, ejecución, identidad,
    fecha, hora y motivo; sin segundo usuario disponible la operación queda
    pendiente; sin excepciones automáticas ni aprobaciones retroactivas. No
    se exige que solicitante, aprobador y ejecutor sean siempre tres
    personas distintas.
-   **D-18 (aprobado):** `superadmin` mantiene autoridad técnica y de
    recuperación, que no concede aprobación comercial; `admin_general` sin
    facultades comerciales de aprobación por defecto; sin propietario
    disponible las aprobaciones comerciales quedan pendientes; suplencia
    comercial requiere designación expresa del propietario con identidad
    individual, alcance y vigencia definidos; la recuperación técnica no es
    vía alternativa de aprobación comercial. Flujo operativo y acceso de
    emergencia pendientes.
-   **Exportación (política conceptual aprobada):** `owner` puede exportar
    mediante `catalog.export`; `superadmin`, `admin_general` y
    `sales_staff` sin permiso por defecto; toda exportación registrada en
    auditoría; no modifica Google Sheets, tienda pública ni catálogo;
    excluye secretos, datos internos y registros de demostración; neutraliza
    fórmulas CSV. Implementación no autorizada.
-   **D-16 (recomendación técnica):** mantener la autenticación interna de
    E2 para cuentas administrativas; no introducir ahora proveedor externo
    de identidad administrativa; no rehacer MFA, sesiones, recuperación ni
    controles ya implementados; mantener acceso de clientes separado del
    personal; proveedor real de WhatsApp OTP para clientes sujeto a
    evaluación específica de coste, privacidad, disponibilidad y
    condiciones de uso. No contratar ni integrar proveedores; D-16 sigue
    pendiente en lo formal.
-   **D-29 (controles consolidados):** auditorías append-only; sin
    modificación ni eliminación ordinaria; acceso restringido por permisos
    autorizados; consultas sensibles trazadas; no habilitar eliminación
    automática por antigüedad mientras no exista política de conservación
    aprobada; plazo definitivo y disposición documental sujetos a revisión
    jurídica y de privacidad; no inventar 12 meses ni declarar conservación
    indefinida; regla 080 de respaldos separada de la retención de
    auditorías. D-29 no está cerrada en aspectos jurídicos.
-   **Límites:** no autoriza implementar funcionalidades, modificar código,
    Worker, frontend, backend ni migraciones, ni tocar D1, R2, Cloudflare,
    dominios, secretos, cuentas o proveedores; no modifica la tienda
    pública ni Intelligence Lab; no inicia E4/E5.

## Implementación local F1.2-RBAC-IMPL-01 --- doble control (actualización 1.11, 01/01/2027)

**Estado:** implementado y probado localmente; no desplegado ni listo para
producción. Traduce a código local la política de cambios sensibles y
doble control aprobada en F1.2 (secciones anteriores); no crea decisiones
comerciales nuevas ni cambia el estado de `catalog.*`, D-05, D-16, D-18,
D-29 o D-30. La matriz F1.2-CATALOG-RBAC-04 sigue siendo propuesta no
aprobada.

-   **Alcance técnico:** migración `0008_rbac_double_control.sql` (tablas
    `approval_requests`, `approval_decisions`, `approval_executions`,
    triggers append-only/transición e inmutabilidad, tabla técnica
    `approval_guard`); módulo `crm/worker/src/approvals.ts`; rutas
    `/api/approvals` montadas en `index.ts`; endurecimiento de
    `catalog.ts`; trazabilidad `audit.read` en `misc.ts`; UI mínima de
    aprobaciones y adaptación de `Catalog.tsx`.
-   **Autoridad y permisos:** aprobar/rechazar solo `owner` activo con MFA
    verificada (sin permiso nuevo); crear y ejecutar con `products.write`
    (ejecutor distinto del aprobador); consultar y cancelar según
    `products.read` (cancelar: solicitante u `owner`). `superadmin`,
    `admin_general` y `sales_staff` no aprueban.
-   **Cambios sensibles:** `price_bob`, `cost_bob`, `status` de producto;
    `min_stock`, `active` de variante; altas de producto y variante. Los
    intentos directos devuelven `409 APPROVAL_REQUIRED`. Campos ordinarios
    siguen directos con `products.write`; stock inicial solo por
    `inventory.write` (sin doble control general de inventario).
-   **Flujo:** solicitud `pending` → decisión `approved`/`rejected`
    (owner+MFA) → ejecución por otro usuario con `products.write` →
    `executed`; cancelación manual (`pending`/`approved`) con motivo;
    `rejected`/`cancelled`/`executed` no se reactivan. Sin caducidad
    automática en MVP. La ejecución usa solo el payload persistido
    aprobado, verifica hash y estado actual del objeto y no es reutilizable.
-   **Atomicidad y auditoría:** batch D1 con guarda condicional; eventos
    `approval.request|approve|reject|cancel|execute` + evento de catálogo
    en `audit_logs` con `request_id`; fallo de auditoría o mutación revierte
    todo. `/api/audit` registra `audit.read`. Sin secretos.
-   **Pruebas locales (D1 temporal aislada):**
    `node crm/tests/f12/double-control.test.mjs` (24/24 PASS, pruebas
    obligatorias 1–22 + preparación); `node crm/tests/e2/security-e2.test.mjs`
    (78/78 PASS); `node crm/tests/e3/catalog-e3.test.mjs` (28/28 PASS);
    `npm run build` y `npm run lint` en `crm/web` sin errores.
-   **Límites:** no aplica `0008` a D1 persistente/remota, no despliega, no
    toca producción, tienda pública ni Intelligence Lab; no implementa
    importación/exportación, `catalog.*`, RBAC configurable, suplencia ni
    E4/E5. Cualquier avance posterior requiere autorización específica.
