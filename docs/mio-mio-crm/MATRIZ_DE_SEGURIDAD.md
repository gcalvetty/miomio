# Matriz de seguridad --- MÍO MÍO CRM

**Versión:** 1.10\
**Última actualización:** 1 de enero de 2027\
**Alcance:** reglas 067--116.\
**Estado:** matriz documental; no acredita auditoría independiente ni
implementación en producción. La sección 5 incorpora controles,
implementación verificada y evidencia reportada del módulo de entregas;
la sección 7 incorpora los controles de E3 (Catálogo); la sección 8
incorpora los controles futuros aprobados para importación/exportación de
catálogo (D-03), pendientes de implementación, corregidos en la versión
1.7 para no presentar como aprobados límites, permisos, protocolos o
estrategias que son propuestas técnicas pendientes. La versión 1.8
incorpora en la sección 9 las condiciones aprobadas de D-30 (topología de
entornos y barreras de producción), pendientes de implementación y
verificación. La versión 1.9 incorpora la sección 10 con la consolidación
F1.2: D-05 Alternativa C aceptada, política aprobada de cambios sensibles
y doble control, política conceptual aprobada de exportación, separación
de autoridad técnica y comercial de D-18, recomendación técnica de D-16 y
controles de auditoría de D-29. Sin implementación ni cambio de código.

## 1. Criterios

-   Preventivo: evita que ocurra el incidente.
-   Detectivo: identifica actividad anómala.
-   Correctivo/recuperación: limita impacto y restaura.
-   Evidencia: debe permitir comprobar el control sin exponer secretos o
    datos innecesarios.
-   Los controles 100--106 requieren recuperación de textos antes de
    completar su evaluación.

## 2. Matriz de controles

  --------------------------------------------------------------------------------------------------------
  Regla          Control principal              Riesgo                  Responsable      Evidencia
                                                                                         verificable
  -------------- ------------------------------ ----------------------- ---------------- -----------------
  67             Notificaciones/alertas         Omisión de eventos      Admin general /  Estados, eventos
                                                                        superadmin       y alertas

  68             Accesos indebidos              Intrusión               Superadmin       Logs, bloqueos y
                                                                                         revisión

  69             MFA TOTP                       Robo de cuentas         Superadmin       Registro MFA y
                                                                                         pruebas de
                                                                                         recuperación

  70             Sesiones                       Secuestro o             Superadmin       Políticas,
                                                persistencia                             expiración y
                                                                                         revocación

  71             Permisos mínimos               Privilegios excesivos   Superadmin       Matriz RBAC y
                                                                                         pruebas por
                                                                                         objeto

  72             Recuperación de cuentas        Suplantación            Superadmin       Procedimiento y
                                                                                         auditoría

  73             Supervisión y alertas          Amenazas no detectadas  Superadmin       Alertas e
                                                                                         investigaciones

  74             Retención de auditoría         Pérdida de evidencia    Superadmin       Política y
                                                                                         registros
                                                                                         protegidos

  75             Dispositivos                   Robo o uso indebido     Usuarios /       Inventario y
                                                                        superadmin       controles

  76             Datos y comunicaciones         Exposición              Superadmin       Configuración y
                                                                                         pruebas

  77             Archivos e imágenes            Fuga/manipulación       Superadmin       Permisos, logs y
                                                                                         controles de
                                                                                         acceso

  78             Ataques web                    Explotación de          Superadmin       Evaluación y
                                                vulnerabilidades                         correcciones

  79             Base de datos                  Acceso/alteración       Superadmin       Permisos,
                                                                                         integridad y
                                                                                         pruebas

  80             Respaldo/restauración          Pérdida de datos        Superadmin       Copias y
                                                                                         restauraciones de
                                                                                         ensayo

  81             Disponibilidad/fallos          Operación incierta      Superadmin       Conciliación de
                                                                                         resultados y
                                                                                         fallos

  82             Integridad comercial           Stock/pagos/pedidos     Superadmin /     Pruebas
                                                inconsistentes          admin general    transaccionales y
                                                                                         auditoría

  83             Privacidad                     Uso indebido de datos   Propietario /    Políticas,
                                                                        superadmin       consentimientos y
                                                                                         registros

  84             IA e integraciones             Acciones autónomas      Superadmin       Permisos y trazas
                                                indebidas                                de ejecución

  85             Vulnerabilidades y             Explotación de fallos   Superadmin       Inventario,
                 actualizaciones                                                         parches y
                                                                                         reversión

  86             Incidentes de seguridad        Daño prolongado         Superadmin       Registro,
                                                                                         contención y
                                                                                         postmortem

  87             Seguridad física               Robo/manipulación       Administración / Procedimientos e
                                                                        usuarios         incidentes

  88             Cambios seguros                Configuración           Superadmin       Historial,
                                                defectuosa                               aprobación y
                                                                                         rollback

  89             Accesos de terceros            Abuso de proveedor      Superadmin       Autorización,
                                                                                         duración y
                                                                                         revocación

  90             Comunicaciones                 Phishing/suplantación   Superadmin /     Canales oficiales
                                                                        usuarios         y verificaciones

  91             Exportaciones                  Fuga de datos           Superadmin       Registro y
                                                                                         protección de
                                                                                         exportaciones

  92             Pérdida/fuga/destrucción       Pérdida de información  Superadmin       Respaldos y
                                                                                         auditoría

  93             Infraestructura externa        Compromiso de servicio  Superadmin       Inventario y
                                                                                         revisión de
                                                                                         configuración

  94             Dominios/DNS/HTTPS             Suplantación/conexión   Superadmin       Certificados y
                                                insegura                                 registros de
                                                                                         cambios

  95             Código y Git                   Filtración/alteración   Superadmin       Protecciones del
                                                                                         repo y revisión

  96             Entornos separados             Daño a datos reales     Superadmin       Bases separadas y
                                                                                         pruebas negativas

  97             Versiones/despliegues          Publicación defectuosa  Superadmin       Pruebas, respaldo
                                                                                         y autorización

  98             Dispositivos móviles           Robo de sesión/cuenta   Usuarios /       Sesiones y
                                                                        superadmin       gestión de
                                                                                         dispositivos

  99             Automatizaciones               Duplicación/acción      Superadmin       Identidad,
                                                indebida                                 idempotencia y
                                                                                         logs

  100            Contenido no recuperado        No evaluable            Pendiente        Texto original
                                                                                         requerido

  101            Contenido no recuperado        No evaluable            Pendiente        Texto original
                                                                                         requerido

  102            Contenido no recuperado        No evaluable            Pendiente        Texto original
                                                                                         requerido

  103            Seguridad                      Alteración o            Superadmin       Texto original y
                 inventario/productos/stock     inconsistencia                           pruebas de
                                                                                         movimientos

  104            Seguridad                      Acceso o exposición     Superadmin       Texto original y
                 clientes/cuentas/datos         indebida                                 pruebas de
                                                                                         privacidad

  105            Contenido no recuperado        No evaluable            Pendiente        Texto original
                                                                                         requerido

  106            Seguridad                      Manipulación de         Superadmin       Texto original y
                 auditorías/inspecciones        evidencia                                pruebas de
                                                                                         integridad

  107            Cumplimiento legal             Incumplimiento          Propietario /    Evaluación y
                                                                        superadmin       documentación

  108            Gobierno de seguridad          Reglas obsoletas        Superadmin       Revisiones e
                                                                                         historial

  109            Continuidad y desastres        Interrupción prolongada Superadmin /     Plan, RPO/RTO y
                                                                        propietario      pruebas

  110            Claves/secretos/certificados   Robo de credenciales    Superadmin       Custodia,
                                                                                         rotación y
                                                                                         revocación

  111            Desarrollo seguro              Vulnerabilidades de     Superadmin       Revisión y
                                                código                                   pruebas

  112            Detección de amenazas          Intrusiones no          Superadmin       Alertas y
                                                detectadas                               registros

  113            Conservación/eliminación       Retención o borrado     Propietario /    Política y
                                                indebido                superadmin       registros

  114            Notificación de incidentes     Comunicación            Superadmin /     Notificaciones
                                                incorrecta/tardía       propietario      documentadas

  115            Seguridad antes de publicar    Despliegue inseguro     Superadmin       Checklist y
                                                                                         autorización

  116            Revisión periódica             Controles obsoletos     Superadmin       Informe y
                                                                                         acciones
                                                                                         correctivas
  --------------------------------------------------------------------------------------------------------

## 3. Parámetros y políticas recuperadas

### Autenticación

-   MFA TOTP para propietario, administrador general, superadministrador
    y cualquier cuenta con privilegios equivalentes.
-   Códigos de recuperación individuales, de un solo uso y protegidos.
-   Procedimientos seguros para alta, cambio, retiro y recuperación.

### Auditoría

-   Eventos críticos de seguridad: 24 meses.
-   Inicios de sesión y accesos: 12 meses.
-   Cambios de permisos/configuración: 24 meses.
-   Recuperación y accesos de emergencia: 24 meses.
-   Investigaciones: hasta cierre más 24 meses.
-   Estos plazos no deben extenderse automáticamente a datos personales
    o comerciales.
-   **Nota F1.2 (D-29):** estos plazos son parámetros recuperados y no
    constituyen el plazo definitivo aprobado. El plazo definitivo y la
    disposición documental quedan sujetos a revisión jurídica y de
    privacidad; no se inventa un plazo de 12 meses ni se declara
    conservación indefinida. No se habilita eliminación automática por
    antigüedad mientras no exista política de conservación aprobada. Los
    registros son append-only y la regla 080 de respaldos permanece
    separada de la retención de auditorías (sección 10.6).

### Continuidad

-   Respaldo diario.
-   Retención de 30 días.
-   Copia semanal independiente.
-   Cifrado y control de acceso.
-   Pruebas de restauración en entorno aislado.
-   RPO: 24 horas.
-   RTO: 8 horas.
-   Restauración de producción bajo autorización y procedimiento
    controlado.

### IA e integraciones

-   IA puede analizar, recomendar y preparar.
-   El backend aplica autenticación, autorización y validación.
-   IA no puede elevar privilegios, borrar registros, confirmar pagos,
    cambiar precios/tickets/saldos ni contratar servicios autónomamente.
-   No usar datos personales reales para entrenamiento o terceros sin
    evaluación y aprobación.

## 4. Pruebas de aceptación mínimas

1.  Denegación por defecto y autorización por objeto/acción en servidor.
2.  MFA administrativa y recuperación probadas.
3.  Sesiones revocables y con expiración.
4.  Protección de hostnames, previews y endpoints administrativos.
5.  Pruebas de concurrencia e idempotencia para operaciones críticas.
6.  Registro append-only o correcciones compensatorias para movimientos
    históricos.
7.  Exportaciones autorizadas, minimizadas y auditadas.
8.  Restauración de respaldo en entorno aislado con conciliación.
9.  Prueba negativa de aislamiento entre desarrollo/pruebas y
    producción.
10. Revisión de secretos, dependencias, vulnerabilidades y configuración
    antes de publicar.

Las pruebas no se ejecutaron en la consolidación documental original.
OpenCode reportó la evidencia del módulo de entregas en la sección 5; no
constituye auditoría independiente y el resto de controles sigue sujeto
a pruebas en etapas autorizadas con datos ficticios.

## 5. Controles del módulo de entregas

**Actualización:** 29 de diciembre de 2026. Esta sección documenta
controles, estado de implementación y evidencia reportada por OpenCode;
no acredita auditoría independiente ni implementación en producción. Las
decisiones D-34 y D-35 se incorporan como gobierno aprobado; no se
ejecutaron pruebas en la actualización del 29 de diciembre de 2026.

-   Autorización: permisos `deliveries.read` y `deliveries.write`
    implementados en `0006_order_deliveries.sql` y validados en backend;
    denegación por defecto. `owner`, `superadmin` y `admin_general`
    poseen ambos permisos; `sales_staff` solo `deliveries.read`.
-   Integridad: una entrega por orden; solo órdenes `paid` inician una
    entrega; estados `pending`, `preparing`, `dispatched` y `delivered`;
    despacho opcional; confirmación atómica que cambia la orden de `paid`
    a `fulfilled`; bitácora de eventos inmutable (append-only);
    idempotencia y controles de concurrencia.
-   Privacidad: las observaciones internas no son visibles para clientes;
    la entrega se oculta cuando falta `deliveries.read`, verificado en el
    detalle de orden y en el detalle desde contexto de cliente.
-   Alcance y límites: sin tarifas, transportistas, entregas parciales,
    reprogramaciones, devoluciones, comprobantes no aprobados, movimientos
    adicionales de inventario ni reconocimiento automático de ventas; sin
    cambios de importes ni pagos. Notificaciones exclusivamente internas.
-   Cancelaciones con entregas abiertas (D-34): el cliente no puede
    cancelar órdenes y `sales_staff` no tiene permisos para cancelar;
    `owner`, `superadmin` y `admin_general` pueden gestionar excepciones.
    Con una entrega ya despachada no se permite cancelar desde el CRM sin
    una política específica aprobada. No se elimina ni altera el
    historial de entregas.
-   Endpoint `/fulfill` (D-35): se mantiene temporalmente por
    compatibilidad y no debe convertirse en una vía alternativa para
    confirmar entregas; la confirmación corresponde al flujo de entregas
    mediante `delivered`. Se mantienen los controles de permisos,
    auditoría y transacciones. Su posible eliminación se evaluará
    posteriormente, verificando primero que no existan dependencias.
-   Entornos y migraciones: las pruebas se ejecutaron en D1 temporal
    aislada. La D1 local persistente de desarrollo
    (`crm/worker/.wrangler/state/v3/d1/miniflare-D1DatabaseObject/9ba2b04...sqlite`,
    `mio-mio-crm-dev`) tiene aplicadas `0005_order_exchanges.sql` y
    `0006_order_deliveries.sql`, previo respaldo verificado fuera del
    repositorio. La D1 local persistente de pruebas (`37202af...sqlite`,
    `mio-mio-crm-test`) permanece en `0001`–`0002`. El estado remoto no
    fue consultado ni verificado.
-   Respaldo previo a la migración de desarrollo: copia SQLite en
    `C:\Users\gcalv\AppData\Local\Temp\opencode\mio-crm-d1-dev-backup-20261228-212401\`
    (base de 634 880 bytes, `integrity_check = ok`; restauración probada
    en copia aislada, sin restaurar el origen).
-   Evidencia de la clausura del 28 de diciembre de 2026, no repetida el
    29 (reportada por OpenCode; no auditoría independiente): SQL 21/21
    PASS en D1 temporal aislada (triggers append-only, bloqueo
    UPDATE/DELETE de eventos, transiciones inválidas, rollback atómico,
    rechazo de órdenes no `paid`, unicidad de entrega por orden,
    inmutabilidad de `order_id`, INSERT `delivered` y terminalidad de
    `delivered`); API E2E 94/94 PASS en D1 temporal
    aislada (incluye idempotencia y concurrencia); permisos/revocación
    10/10 PASS en D1 temporal aislada; UI de navegador `admin_general`
    PASS, `superadmin` PASS y `sales_staff` solo lectura PASS; build y
    lint PASS en `crm/web`.
-   Evidencia previa a la clausura, no repetida: regresión de cambios de
    prendas 69/69 PASS (no se modificó código compartido); UI propietario
    PASS.
-   Pendientes: no quedan pendientes de decisión sobre cancelaciones con
    entregas abiertas ni sobre `/fulfill` (resueltos por D-34 y D-35 el
    29 de diciembre de 2026). La eventual eliminación de `/fulfill` queda
    sujeta a evaluar dependencias y autorización posterior. El estado
    técnico de D-34 y D-35 no fue re-verificado en esta actualización
    documental.

## 6. Controles de E2 --- Seguridad y Acceso

**Actualización:** 29 de diciembre de 2026 (versión documental 1.4).
Documenta controles implementados y evidencia reportada por OpenCode; no
acredita auditoría independiente ni implementación en producción. No se
consultó ni modificó el estado remoto.

### 6.1 Autenticación, MFA y recuperación

-   Login administrativo en dos pasos: contraseña con PBKDF2 y desafío
    MFA temporal de 5 minutos; la sesión solo queda activa tras verificar
    MFA cuando la cuenta la requiere.
-   TOTP RFC 6238 implementado sin dependencias externas (Web Crypto),
    ventana ±1, anti-replay atómico por paso y secreto cifrado con
    AES-256-GCM mediante `AUTH_ENCRYPTION_KEY` (sin respaldo en
    producción). Códigos de recuperación de un solo uso almacenados con
    hash y salt.
-   Recuperación de contraseña mediante código de recuperación y
    recuperación de MFA mediante contraseña actual más código de
    recuperación; ambos flujos revocan sesiones y quedan auditados con
    mensajes genéricos.
-   Bloqueo por intentos fallidos, rate-limit del desafío MFA y del OTP
    del portal, y protección anti-enumeración.

### 6.2 Sesiones, RBAC y endpoints

-   Sesiones administrativas con expiración absoluta de 8 h e
    inactividad de 60 min; token de sesión almacenado solo como hash
    SHA-256; listado de sesiones propias, revocación individual y
    revocación de otras sesiones; logout revoca y limpia cookie.
-   Revocación inmediata al cambiar contraseña, recuperar MFA o
    restablecer MFA por `superadmin`.
-   Denegación por defecto en servidor con permisos granulares,
    auditoría `authz.denied`, jerarquía RBAC anti-escalada y protección
    del último `owner` activo (detalle en `MATRIZ_DE_PERMISOS.md`,
    sección 8).
-   Cabeceras de seguridad y `Cache-Control: no-store` en `/api/*`, CSP,
    validación de Origin/CSRF y Content-Type JSON/multipart, respuestas
    de error JSON sin detalles internos.

### 6.3 Auditoría y privacidad

-   Auditoría append-only reforzada con triggers
    `trg_audit_logs_no_update` y `trg_audit_logs_no_delete`; eventos
    críticos de autenticación, autorización, sesiones, usuarios y
    exportaciones; metadatos sanitizados para no registrar contraseñas,
    secretos TOTP, tokens ni códigos de recuperación.
-   Separación entre autenticación administrativa y portal de clientes;
    el portal unifica la respuesta OTP (exista o no el cliente) para
    evitar enumeración, aplica rate-limit por teléfono e IP, registra
    `last_seen_at` y solo expone `dev_code` en entorno `development`.
-   `GET /api/settings` protegido con `settings.manage`; el dashboard
    exige permiso de lectura de clientes o ventas; la UI oculta la carga
    de configuración sin permiso.

### 6.4 Evidencia y límites

-   Suite aislada `crm/tests/e2/security-e2.test.mjs` (D1 temporal con
    `--persist-to`, datos ficticios, sin tocar bases persistentes):
    78/78 PASS, 0 FAIL. Cubre cabeceras/CSRF, bootstrap, MFA y códigos de
    recuperación, anti-replay, sesiones/revocación, RBAC/escalada,
    recuperación y concurrencia, portal/anti-enumeración,
    auditoría/privacidad, integridad SQLite/triggers, matriz D-31 y
    aislamiento del entorno `test` sin `dev_code`.
-   Build y lint en `crm/web`: PASS; `wrangler deploy --dry-run` en
    `crm/worker`: PASS; `git diff --check`: sin errores; revisión de
    secretos: sin credenciales reales.
-   Migración `0007_security_e2.sql` aplicada solo en D1 temporales
    aisladas de las pruebas; no aplicada a la D1 local persistente de
    desarrollo (`0001`–`0006`) ni a la de pruebas (`0001`–`0002`).
-   Pendientes: D-16 (proveedor de autenticación; F1.2 recomienda mantener
    la autenticación interna de E2 y no introducir ahora proveedor externo
    administrativo), D-18 (acceso de emergencia/recuperación operativa de
    superadmin; F1.2 separa autoridad técnica y comercial, sin aprobación
    comercial automática) y D-29 (retención/revisión jurídica; F1.2
    consolida controles de auditoría, sin plazo definitivo); D-30
    (topología de entornos) fue aprobada posteriormente el 31/12/2026
    (sección 9, implementación pendiente). No se automatizó la retención
    de auditoría ni se habilitó un proveedor de pago. No hubo despliegue ni
    verificación remota. Estas pruebas no sustituyen la restauración de
    respaldo en entorno aislado ni la revisión de
    dependencias/vulnerabilidades de toda la solución.

## 7. Controles de E3 --- Catálogo

**Actualización:** 29 de diciembre de 2026 (versión documental 1.5).
Documenta controles implementados y evidencia reportada por OpenCode; no
constituye auditoría independiente ni autoriza producción.

### 7.1 Controles implementados

-   Denegar por defecto y mínimo privilegio: todas las rutas de catálogo
    exigen sesión administrativa (`requireAuth`); cada endpoint exige
    `products.read`, `products.write` o `inventory.write` según la acción.
    `GET /api/images/*` exige autenticación y `products.read`, valida que
    la clave pertenezca al prefijo `products/<id>/<archivo>.<ext>` y
    rechaza traversal o claves ajenas con 404.
-   Integridad y validación en servidor: categoría activa, nombre, precio
    y costo enteros no negativos; tallas permitidas para ropa y talla
    libre para peluches; `variant_code` normalizado y único por producto;
    SKU único; variantes duplicadas en una solicitud rechazadas con 409;
    alta de producto y variantes en un lote D1 atómico; conflicto 409 en
    concurrencia; cambio de categoría bloqueado si alguna variante
    existente tiene talla incompatible.
-   Edición controlada de variantes: solo talla, color, `variant_code`,
    stock mínimo y activo; `stock_qty` y `product_id` se rechazan con 400.
    Las operaciones de catálogo no alteran stock ni crean movimientos de
    inventario.
-   Imágenes: alta por URL solo con esquemas `http(s)` o rutas internas
    `/api/images/products/...`; carga multipart limitada a tipos
    JPEG/PNG/WebP/GIF y 5 MB en R2 local; auditoría del alta.
-   Auditoría (regla 073): `product.create`, `product.update`,
    `variant.create`, `variant.update` y `product.image_add` registran
    actor y valores antes/después relevantes; la auditoría existente
    mantiene redacción de secretos y append-only.
-   Límites respetados: sin movimientos de inventario nuevos, sin
    descuentos automáticos de stock, sin sincronización con la tienda,
    sin importación/exportación CSV/JSON y sin tocar datos reales,
    Google Sheets real, tienda pública ni D1 persistentes.

### 7.2 Evidencia y límites

-   Suite aislada `crm/tests/e3/catalog-e3.test.mjs` (D1 temporal con
    `--persist-to`, datos ficticios, sin tocar bases persistentes):
    27/27 PASS, 0 FAIL. Cubre acceso/RBAC, validaciones, atomicidad,
    duplicados y concurrencia, edición y auditoría, variantes, imágenes,
    integridad SQLite/llaves foráneas y migraciones `0001`–`0007`.
-   `npm run build` y `npm run lint` en `crm/web`: PASS;
    `wrangler deploy --dry-run` en `crm/worker`: PASS;
    `git diff --check`: sin errores; sin dependencias nuevas ni secretos
    reales. Log en
    `C:\Users\gcalv\AppData\Local\Temp\opencode\e3-catalog-test-run2.log`.
-   E3 no agrega migración; las pruebas solo usaron D1 temporales
    aisladas. No hubo despliegue ni verificación remota.
-   Bloqueos: D-03 impide implementar importación/exportación CSV/JSON,
    validación/preview de importación, deduplicación e idempotencia de
    importación por faltar columnas obligatorias, identificadores,
    mapeos y reglas de duplicados; D-01 mantiene a Sheets como autoridad
    inicial; D-02 mantiene pendiente la integración con la tienda.
-   Pendientes vigentes: D-16, D-18 y D-29; D-05 quedó con la Alternativa C
    aceptada en F1.2 (sección 10.1), con permisos granulares progresivos;
    D-30 quedó aprobada posteriormente el 31/12/2026 (sección 9,
    implementación pendiente); reglas 028 y 063–065 pendientes; 032 y 062
    en conflicto; 004 con cotejo pendiente. Estas pruebas no sustituyen
    auditoría independiente, restauración de respaldo en entorno aislado ni
    revisión de dependencias de toda la solución.

## 8. Controles futuros de importación/exportación de catálogo (D-03)

**Actualización:** 30 de diciembre de 2026 (versión documental 1.7;
corrección de coherencia). Controles **aprobados documentalmente** en
D-03.10 a D-03.12 y propuestas técnicas pendientes, todos **pendientes de
implementación**. No acreditan controles existentes ni autorizan código,
migraciones, conexiones externas o pruebas con datos reales.

-   Autorización y mínimo privilegio: permisos `catalog.import`,
    `catalog.import.review`, `catalog.import.approve` y `catalog.export`
    (códigos aprobados en D-03.12; no existen aún en RBAC). La asignación
    concreta de `catalog.import`, `catalog.import.review` y
    `catalog.import.approve` a roles queda pendiente de definición y
    aprobación; no se asigna automáticamente a `owner`, `superadmin`,
    `admin_general` ni `sales_staff`. La política conceptual de exportación
    aprobada en F1.2 asigna `catalog.export` a `owner` y deja sin permiso
    por defecto a los demás (sección 10.5). Se mantiene la separación entre
    preparar, importar, revisar conflictos, aprobar, ejecutar y consultar
    auditoría; `catalog.import` no modifica el catálogo. Denegación por
    defecto en servidor, 401/403 y auditoría `authz.denied` (reglas 071 y
    073).
-   Validación y vista previa (regla 066): validación estructural y de
    campos antes de la vista previa; sin escritura en la vista previa;
    clasificación de registros y conflictos; vista previa de datos
    actuales y previstos; confirmación explícita antes de actualizar; sin
    sobrescritura automática ni borrado por ausencia. La cuarentena visible
    y el detalle de clasificación son propuesta técnica pendiente.
-   Integridad e idempotencia (regla 082): idempotencia, atomicidad y
    controles de concurrencia aprobados; `Idempotency-Key` obligatoria en
    la confirmación (D-03.11); clave única en `integration_runs` (tabla
    futura propuesta); control de concurrencia entre vista previa y
    confirmación; lote atómico; no declarar éxito con resultado incierto
    (regla 081).
-   Inventario: la importación y la exportación no modifican `stock_qty` ni
    `inventory_movements`; la observación de stock de origen no es stock
    vendible y `stock_mirror` no existe (D-03.7, regla 047).
-   Imágenes: `url_imagen` es referencia externa; no descarga, copia ni
    eliminación automática (incluido Drive→R2); conservar validación de
    acceso, legitimidad, formato y tamaño; protocolo permitido pendiente de
    definición técnica; R2 es destino previsto sujeto a D-19; sin borrado
    de imágenes por ausencia (D-03.8, regla 077).
-   Exportaciones (regla 091): permiso `catalog.export` (código aprobado;
    política conceptual F1.2: `owner` puede exportar y los demás roles sin
    permiso por defecto), `Content-Disposition: attachment`,
    `Cache-Control: no-store`, nombre saneado, neutralización de fórmulas
    en CSV y registro de auditoría sin contenido exportado. La exportación
    no modifica Google Sheets, la tienda pública ni el catálogo; excluye
    secretos, datos internos y registros de demostración.
-   Auditoría y privacidad (reglas 066, 073, 083 y 091): eventos
    append-only de vista previa, ejecución y exportación sin secretos ni
    archivos completos; registro de quién autoriza y quién ejecuta; la
    consulta de auditoría se separa de la ejecución; reportes y staging
    sujetos a retención D-29; datos comerciales tratados como información
    protegida.
-   Límites iniciales aprobados (D-03.11, sujetos a D-20): 5 MB por
    archivo, máximo 1.000 registros por importación, tiempo máximo de
    procesamiento 60 segundos y una importación simultánea por usuario;
    rechazo de archivos comprimidos, múltiples archivos, fórmulas y macros.
    Otros parámetros (10.000 filas/variantes, 5.000 productos, 64 columnas,
    profundidad JSON 6, paginación 100–200) son propuesta técnica
    pendiente de evaluación, no límites aprobados.
-   Dependencias: D-01 (Sheets autoridad inicial), D-02 (tienda), D-19
    (R2), D-20 (cuotas), D-25 (corte) y D-27 sin cambios; D-05:
    Alternativa C aceptada en F1.2 (RBAC fijo extensible por fases, con
    permisos granulares progresivos); D-29: controles de auditoría
    consolidados en F1.2, con revisión jurídica y de privacidad pendiente.
    D-30 (entornos) quedó aprobada documentalmente el 31/12/2026
    (sección 9), con implementación pendiente. E4 no se autoriza.
-   Detalle completo en `CONTRATO_CATALOGO_CSV_JSON.md` (secciones 14 a 18
    y 21) y `REGISTRO_DE_DECISIONES.md` (secciones 10 y 13).

## 9. D-30 --- Topología de entornos y barreras de producción

**Actualización:** 31 de diciembre de 2026 (versión documental 1.8).
Registra condiciones **aprobadas documentalmente** por el propietario el
31/12/2026 conforme a la Alternativa B. La topología **no está
implementada ni verificada en producción**; estos controles no acreditan
implementación, recursos creados ni respaldos T2 disponibles.

-   **Entornos aislados (regla 096):** desarrollo y pruebas exclusivamente
    locales, con D1 independientes, datos ficticios aislados, R2 local
    simulado sin acceso a recursos productivos, sin secretos ni bindings
    productivos y sin posibilidad de modificar datos reales. Producción es
    una única instancia remota con Worker y D1 propios; R2 solo si D-19 se
    resuelve y existe autorización expresa. Sin staging remoto.
-   **Herencia de configuración y cron:** cada entorno sobrescribe
    explícitamente bindings, variables y triggers y no depende de la
    configuración de nivel superior de Wrangler. Pruebas con `crons: []` o
    equivalente explícito; cron solo en producción cuando su función esté
    aprobada; revisar la configuración actual `* * * * *` antes de
    cualquier despliegue.
-   **Fallo cerrado (reglas 088, 097 y 115):** configuración productiva
    explícita y verificable; `ENVIRONMENT=production` obligatorio en
    despliegue; rechazo de operaciones productivas si falta, está vacío o
    es incorrecto; `AUTH_ENCRYPTION_KEY` obligatoria y declarada como
    secreto requerido de producción; prohibición absoluta de la clave local
    fija o fallback equivalente; bindings, variables y secretos
    independientes; validaciones en despliegue y ejecución, sin asumir
    evento de arranque tradicional; una configuración incompleta no se
    degrada silenciosamente a desarrollo ni permite operaciones sensibles.
    Debe demostrarse que falla de forma segura.
-   **Separación de la tienda pública:** despliegues del CRM solo desde
    `crm/worker/`, configuración Wrangler específica del CRM, credenciales
    y tokens de mínimo privilegio, prohibición de aplicar accidentalmente
    el `wrangler.jsonc` raíz y separación de dominio, Worker, recursos y
    credenciales. No se modifica ni despliega la tienda pública desde esta
    topología. Verificación mediante revisión de configuración y pruebas
    negativas.
-   **Dominio, frontend y API (regla 094):** dominio definitivo pendiente,
    independiente de la tienda pública; preferencia por frontend y API bajo
    el mismo origen del CRM (`/api` hacia el Worker). Cualquier separación
    requiere propuesta específica de CORS, cookies, credenciales, CSRF,
    dominios permitidos y exposición de endpoints. No se autoriza registrar
    dominios, modificar DNS ni publicar rutas.
-   **Evidencia mínima bloqueante antes de exponer producción:** D-16
    resuelto y D-18 cerrado en flujo operativo y acceso de emergencia, o
    controles equivalentes aprobados expresamente; inventario completo de
    hostnames, dominios, previews, `workers.dev` y versiones desplegadas;
    pruebas negativas de acceso no autorizado por hostnames o mecanismos
    alternativos; evidencia de ausencia de bindings y secretos productivos
    en desarrollo y pruebas; respaldo T2 definido, compatible con coste
    cero, probado y con restauración aislada verificada; procedimiento de
    migración documentado con respaldo previo, autorización y registro;
    medición de cuotas, CPU y consumo con umbrales y alertas; custodia,
    acceso, rotación y revocación de secretos; configuración productiva
    explícita y validaciones de fallo cerrado verificadas; separación
    comprobada entre despliegue del CRM y configuración de la tienda
    pública. La falta de cualquiera impide considerar autorizada la
    exposición.
-   **Continuidad y respaldos (reglas 080, 092 y 109):** se mantiene la
    regla 080 —copias diarias, retención de 30 días, copia semanal
    independiente, cifrado, acceso restringido, pruebas de restauración
    aislada, RPO 24 h y RTO 8 h—. Time Travel gratuito de D1 (7 días) no
    sustituye el respaldo T2. Barrera obligatoria: no exponer producción
    con datos reales hasta que T2 esté definido, verificado y probado,
    salvo excepción expresa del propietario. Destino y mecanismo
    compatibles con coste cero; cualquier pago, suscripción o contratación
    requiere autorización expresa previa. Retención y eliminación sujetas a
    D-29 y requisitos jurídicos.
-   **Secretos y credenciales (regla 110):** secretos exclusivos de
    producción, sin secretos productivos en desarrollo, pruebas o
    previews; custodia, mínimo acceso, rotación y revocación documentadas
    como requisito previo a la exposición. Bindings y credenciales
    independientes por entorno.
-   **Migraciones y costos:** toda migración productiva requiere validación
    local, revisión de compatibilidad y riesgos, respaldo productivo previo,
    autorización expresa, ejecución controlada, registro de
    versión/resultado/evidencia, verificación posterior y recuperación
    documentada. Solo servicios y cuotas gratuitas; no se autoriza activar
    planes Paid, suscripciones, dependencias pagas ni facturación
    automática sin autorización; verificar condiciones vigentes de
    Cloudflare (D-20 sigue pendiente de verificación). Si un requisito de
    seguridad, respaldo o continuidad no puede cumplirse con coste cero, se
    documenta la limitación y se solicita decisión sin reducir
    silenciosamente el requisito.
-   **Limitaciones de la Alternativa B:** sin staging remoto no se valida
    previamente una réplica completa de configuración remota, DNS, Access,
    previews, bindings, migraciones remotas ni límites y consumo real; la
    compatibilidad local-producción debe verificarse explícitamente y los
    riesgos documentarse antes de cada exposición o cambio relevante. No
    se autoriza crear staging ni recursos adicionales.
-   **Dependencias y límites:** D-19, D-20, D-25 y D-27 conservan su estado;
    D-05 cuenta con la Alternativa C aceptada en F1.2 (sección 10.1) y
    D-16, D-18 y D-29 conservan su estado parcial con la consolidación F1.2.
    La aprobación es exclusivamente arquitectónica y documental: no autoriza
    código, configuración, Wrangler, variables, Workers, D1, R2, dominios,
    recursos Cloudflare, secretos, credenciales, migraciones, bases de datos,
    despliegues, tienda pública/PWA, importación/exportación de catálogo ni
    inicio de E4, E5 ni implementación de D-05. El Plan Maestro local en
    `docs/plan-trabajo/` permanece ignorado por Git y fuera de esta
    consolidación.
-   **Detalle:** `REGISTRO_DE_DECISIONES.md` (sección 12) y
    `README.md` (Estado de D-30).

## 10. Consolidación F1.2 --- RBAC, cambios sensibles y seguridad (31/12/2026)

**Actualización:** 31 de diciembre de 2026 (versión documental 1.9).
Registra decisiones del propietario de la Fase 1.2. Su alcance es
documental: no implementa controles, permisos ni cambios de código.

### 10.1 D-05 --- Alternativa C aceptada

El propietario aceptó la Alternativa C: **RBAC fijo y extensible por
fases**. Se mantienen los roles fijos actuales; se corrigen primero las
brechas y contradicciones existentes; los permisos granulares por acción y
objeto se incorporan de forma progresiva; el alcance por objeto, sucursal
u otras dimensiones se añade solo cuando exista una necesidad de negocio
definida; la administración configurable de roles se evalúa únicamente en
una fase posterior, si la operación lo justifica. No se implementa ahora un
sistema RBAC configurable completo. Esta aceptación no aprueba las
matrices ni las asignaciones de permisos pendientes.

### 10.2 Cambios sensibles y doble control (aprobados)

-   Los cambios ordinarios se ejecutan mediante `products.write`.
-   Los cambios sensibles requieren aprobación previa del propietario.
-   La aprobación y la ejecución quedan registradas por separado.
-   Sin aprobación disponible, el cambio no se ejecuta.
-   El inventario mantiene su circuito independiente mediante
    `inventory.write`.

Se consideran sensibles, como mínimo: precio de venta, costo, estados
comerciales de productos y variantes, stock mínimo y parámetros comerciales
equivalentes, y creación de productos o variantes con sus precios y
costos. La política rige los cambios sensibles manuales; las actualizaciones
sensibles importadas conservan además la aprobación previa y los controles
de D-03.10 y D-03.12.

Doble control aprobado: quien aprueba no puede ejecutar su propia
aprobación; aprobador y ejecutor deben ser usuarios distintos; las cuentas
son individuales; se registra solicitud, aprobación, ejecución, identidad,
fecha, hora y motivo; si no hay un segundo usuario disponible, la operación
queda pendiente; no hay excepciones automáticas ni aprobaciones
retroactivas. No se exige que solicitante, aprobador y ejecutor sean
siempre tres personas diferentes. Estos controles no están implementados.

### 10.3 D-18 --- Continuidad y emergencia

El propietario aprobó la separación entre autoridad técnica y comercial:
el superadministrador mantiene la autoridad técnica y de recuperación, que
no concede aprobación comercial; `admin_general` no recibe facultades
comerciales de aprobación por defecto; si el propietario no está
disponible, las aprobaciones comerciales quedan pendientes; una suplencia
comercial requiere designación expresa del propietario, identidad
individual, alcance y vigencia definidos. La recuperación técnica no es
una vía alternativa de aprobación comercial. El flujo operativo y el acceso
de emergencia de D-18 siguen pendientes.

### 10.4 D-16 --- Autenticación (recomendación técnica)

Recomendación técnica para consolidación, no aprobación formal de
proveedor: mantener la autenticación interna implementada en E2 para
cuentas administrativas; no introducir ahora un proveedor externo de
identidad administrativa; no rehacer MFA, sesiones, recuperación ni
controles ya implementados; mantener el acceso de clientes separado del
acceso del personal; el proveedor real de envío de WhatsApp OTP para
clientes sigue sujeto a evaluación específica de coste, privacidad,
disponibilidad y condiciones de uso. No se contrata ni integra ningún
proveedor; D-16 sigue pendiente en lo formal.

### 10.5 Exportación de catálogo (política conceptual aprobada)

-   `owner` puede exportar mediante `catalog.export`.
-   `superadmin`, `admin_general` y `sales_staff` no tienen permiso por
    defecto.
-   Toda exportación debe quedar registrada en auditoría.
-   La exportación no modifica Google Sheets, la tienda pública ni el
    catálogo.
-   Se excluyen secretos, datos internos y registros de demostración.
-   Se neutralizan fórmulas CSV para evitar ejecución no deseada al abrir
    los archivos.

La implementación de exportación no está autorizada por esta decisión
documental. La asignación de `catalog.import`, `catalog.import.review` y
`catalog.import.approve` a roles sigue pendiente y la matriz de
F1.2-CATALOG-RBAC-04 conserva su naturaleza de propuesta no aprobada.

### 10.6 D-29 --- Retención y revisión de auditorías

Controles consolidados en F1.2: los registros de auditoría son append-only;
no se permite modificación ni eliminación ordinaria; el acceso está
restringido mediante permisos autorizados; las consultas sensibles deben
quedar trazadas; no se habilita eliminación automática por antigüedad
mientras no exista una política de conservación aprobada; el plazo
definitivo y la disposición documental quedan sujetos a revisión jurídica y
de privacidad; no se inventa un plazo de 12 meses ni se declara
conservación indefinida; la regla 080 de respaldos permanece separada de
la política de retención de auditorías. D-29 no queda cerrada en sus
aspectos jurídicos y de privacidad.

### 10.7 Límites

Esta consolidación no autoriza implementar funcionalidades, modificar
código, Worker, frontend, backend ni migraciones, ni tocar D1, R2,
Cloudflare, dominios, secretos, cuentas o proveedores. No inicia E4, E5 ni
etapas posteriores y no modifica la tienda pública ni Intelligence Lab.

## 11. Implementación local F1.2-RBAC-IMPL-01 --- controles verificados (01/01/2027)

**Actualización documental 1.10 (01/01/2027).** Registra los controles
técnicos locales implementados para los cambios sensibles y el doble
control ya aprobados en la sección 10. No constituye auditoría
independiente ni acreditación productiva; D-29 sigue abierta en sus
aspectos jurídicos y de privacidad.

### 11.1 Controles implementados y verificados localmente

-   **Denegación por defecto y autorización en backend:** las rutas de
    aprobaciones exigen sesión activa (`401` sin autenticación) y validan
    en servidor permiso `products.write`/`products.read` y autoridad
    `owner` activo con MFA verificada para aprobar/rechazar; no confían en
    la UI. Los intentos directos sobre campos sensibles y altas en
    catálogo responden `409 APPROVAL_REQUIRED` sin mutar.
-   **Doble control por identidad:** aprobador y ejecutor son usuarios
    distintos (`user_id`); la autoejecución se rechaza con
    `403 SELF_EXECUTION_FORBIDDEN`; sin un segundo usuario disponible la
    solicitud permanece aprobada sin mutación. La base impone
    `approver_user_id <> executor_user_id`.
-   **Integridad de la aprobación:** hash SHA-256 canónico de tipo de
    operación, objetivo, payload y estado previo. La ejecución ignora
    payload nuevo enviado por el cliente, usa solo el payload persistido
    aprobado y detecta alteraciones del payload (`409 APPROVAL_TAMPERED`)
    o del objeto objetivo (`409 APPROVAL_OBJECT_CHANGED`). La aprobación
    es de un solo uso y los estados `rejected`/`cancelled`/`executed` no
    se reactivan ni reejecutan.
-   **Atomicidad real en D1:** transición de estado, registro de decisión o
    ejecución, mutación comercial y eventos de auditoría se ejecutan en un
    único batch D1 con guarda condicional `approval_guard` (CHECK
    `ok = 1`). Un fallo de auditoría (probado con trigger forzado), de
    mutación o de unicidad revierte todo el batch. Ejecuciones o
    aprobaciones concurrentes producen una sola operación exitosa.
-   **Auditoría fail-closed y append-only:** eventos separados
    `approval.request`, `approval.approve`, `approval.reject`,
    `approval.cancel`, `approval.execute` y evento de catálogo asociado,
    con `request_id`, identidad, fecha/hora y motivo; sin secretos.
    `audit_logs` mantiene triggers que impiden UPDATE/DELETE; las tablas de
    decisiones y ejecuciones son inmutables por trigger y las solicitudes
    no se borran. Las consultas a `/api/audit` registran `audit.read` con
    identidad y filtros.
-   **Migración no destructiva `0008`:** tablas nuevas, índices, CHECKs y
    triggers; sin modificar tablas existentes. Probada solo en D1 temporal
    aislada (`--local --persist-to`), no aplicada a bases persistentes ni
    remotas.

### 11.2 Evidencia local (sin producción)

-   Suite nueva `crm/tests/f12/double-control.test.mjs`: 22 pruebas
    obligatorias 1–22 del encargo más 2 de preparación (24/24 PASS) en D1
    temporal aislada, incluyendo HTTP real y verificación de ausencia de
    mutaciones indebidas.
-   Regresión RBAC/jerarquía/auditoría E2 (`crm/tests/e2/security-e2.test.mjs`):
    78/78 PASS.
-   Regresión de catálogo E3 adaptada al flujo de aprobación
    (`crm/tests/e3/catalog-e3.test.mjs`): 28/28 PASS.
-   Build y lint del frontend (`crm/web`): sin errores.

### 11.3 Límites

Solo entorno local con datos ficticios; no se tocaron D1/R2/Cloudflare
productivos, dominios, secretos, cuentas ni proveedores, y no se desplegó.
No se implementaron importación/exportación, `catalog.*`, RBAC
configurable, suplencia ni doble control de inventario/usuarios/
configuración. D-29 conserva pendiente la definición jurídica y de
privacidad; la matriz F1.2-CATALOG-RBAC-04 sigue siendo propuesta no
aprobada.
