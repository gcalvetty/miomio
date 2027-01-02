# Matriz de permisos --- MÍO MÍO CRM

**Versión:** 1.9\
**Última actualización:** 1 de enero de 2027\
**Estado:** matriz de gobierno documental. Los permisos del módulo de
entregas y del catálogo ya están implementados técnicamente y
verificados; los demás dominios requieren traducción a permisos técnicos
antes de su implementación. La versión 1.7 corrige la sección 10 con los
cuatro permisos aprobados por D-03.12 (`catalog.import`,
`catalog.import.review`, `catalog.import.approve` y `catalog.export`),
que aún no están implementados en RBAC y cuya asignación a roles queda
pendiente de definición y aprobación. La versión 1.8 consolida la Fase
1.2 (sección 11): D-05 Alternativa C aceptada (RBAC fijo extensible por
fases), separación funcional de los permisos de catálogo, política
aprobada de cambios sensibles y doble control aprobado, y política
conceptual aprobada de exportación (`catalog.export` para `owner`; los
demás sin permiso por defecto). La asignación de `catalog.import`,
`catalog.import.review` y `catalog.import.approve` a roles sigue
pendiente y la matriz de F1.2-CATALOG-RBAC-04 conserva su naturaleza de
propuesta no aprobada. Nada de esto implementa permisos en RBAC.

## 1. Roles

-   **Propietario:** autoridad comercial, propiedad del negocio y
    decisiones económicas.
-   **Superadministrador principal:** máxima autoridad técnica sobre
    seguridad, configuración y recuperación.
-   **Administrador general:** operación diaria dentro de permisos
    asignados.
-   **Personal de ventas:** tareas comerciales expresamente autorizadas.
-   **Cliente:** consulta y acciones sobre sus propios datos.

## 2. Matriz por dominio

  ---------------------------------------------------------------------------------------------------------------------
  Dominio                  Propietario        Superadmin        Admin general      Ventas              Cliente
                                              principal                                                
  ------------------------ ------------------ ----------------- ------------------ ------------------- ----------------
  Políticas comerciales,   Decide             No decide;        Consulta/ejecuta   Aplica política; no No
  precios y condiciones                       configura solo    política           la modifica         
                                              por instrucción                                          
                                              autorizada                                               

  Propiedad, contratos y   Decide/autoriza    No compromete     No compromete      No                  No
  gastos                                      gastos sin                                               
                                              autorización                                             

  Seguridad técnica y      Autoridad sobre    Responsable       Sin privilegios    No                  No
  recuperación             impacto de negocio técnico principal generales                              

  Usuarios internos        Autoriza marco y   Administra        Gestiona solo      No administra       Solo su cuenta
                           cargos             técnicamente con  permisos delegados                     
                                              trazabilidad                                             

  Roles y permisos         Aprueba            Define/gestiona   Opera dentro de    Sin administración  Sin
                           excepciones de     configuración     permisos           de permisos         administración
                           negocio            técnica conforme                                         
                                              a política                                               

  Catálogo y productos     Define política    Soporte técnico;  Gestiona según     Consulta/gestiona   Consulta
                           comercial          no altera         autorización       según permiso       catálogo público
                                              política                                                 

  Inventario y movimientos Supervisa política Protege           Opera según        Operación limitada  No
                                              integridad y      permisos           si se concede       
                                              soporte técnico                                          

  Pedidos y ventas         Supervisa/decide   Soporte técnico;  Gestión operativa  Registra/atiende    Consulta sus
                           excepciones        no reconoce venta                    dentro de permisos  propios pedidos
                                              por IA                                                   

  Entregas                 Consulta y gestión Consulta/gestiona Consulta y gestión Solo consulta       No

  Pagos y verificación     Define política y  No confirma pagos Verifica si está   No confirma QR      Consulta sus
                           excepciones        por IA ni         autorizado         salvo autorización  pagos
                                              autónomamente                        expresa             

  Clientes y privacidad    Responsable de     Implementa        Acceso mínimo      Acceso mínimo       Solo sus propios
                           decisiones de      controles         operativo          necesario           datos
                           negocio            técnicos                                                 

  MÍO MÍO CLUB             Define reglas      Protege           Gestiona según     No ajusta saldos    Ve sus tickets y
                           comerciales        integridad y      autorización       sin permiso         familia
                                              permisos                                                 autorizada

  Exportaciones            Autoriza según     Controla          Solo si está       No exportación      Solo datos
                           política           permisos,         autorizado         general             propios conforme
                                              registro y                                               a función
                                              protección                                               

  Auditoría                Acceso conforme a  Administra y      Acceso limitado    Sin acceso general  Sin acceso
                           autoridad          protege registros autorizado                             interno

  Respaldos/restauración   Autoriza           Ejecuta y         No restaura        No                  No
                           decisiones con     verifica          producción                             
                           impacto de negocio restauración                                             

  Cambios y publicación    Autoriza cuando    Prepara y ejecuta No publica         No                  No
                           corresponda        solo con                                                 
                                              autorización                                             
                                              expresa                                                  

  Eliminación de           Define política y  Ejecución técnica Sin borrado        No                  Puede solicitar
  información              autoriza           controlada y      privilegiado                           acciones
                           excepciones        auditada                                                 permitidas

  Integraciones y terceros Autoriza relación  Gestiona accesos  Uso operativo      No administra       No
                           y compromisos      técnicos          limitado           integraciones       
                                              limitados                                                
  ---------------------------------------------------------------------------------------------------------------------

## 3. Reglas de interpretación

1.  Denegar por defecto cuando no exista permiso explícito.
2.  Separar permisos de lectura, creación, modificación, aprobación,
    exportación y eliminación.
3.  Verificar autorización en el servidor, no solo ocultando controles
    en la interfaz.
4.  Limitar el acceso por objeto: un usuario no accede a registros
    ajenos por conocer su identificador.
5.  Las cuentas son individuales; no compartir credenciales.
6.  Toda operación sensible debe quedar auditada.
7.  La autoridad técnica del superadministrador no sustituye la
    autoridad comercial del propietario.
8.  Con carácter general, la matriz es conceptual; no es una matriz RBAC
    implementada ni prueba de permisos existentes. El módulo de entregas
    es la excepción documentada: sus permisos técnicos ya están
    implementados y verificados según la sección 6.

## 4. Permisos granulares que deberán definirse antes de implementación

Estos pendientes aplican a los dominios aún no traducidos a permisos
técnicos. El módulo de entregas ya tiene permisos definidos e
implementados en la sección 6.

-   Acciones por entidad: ver, crear, editar, archivar, eliminar,
    exportar, aprobar y revertir.
-   Alcance por tienda, sucursal, caja, zona o cartera si el negocio
    incorpora esas dimensiones.
-   Campos sensibles: CI, teléfonos, pagos, notas internas y datos
    fiscales.
-   Aprobación de ajustes de stock, pagos, tickets, reservas, cupones y
    reembolsos.
-   Delegaciones temporales, suplencias y caducidad de permisos.
-   Acceso de soporte y terceros.
-   Acceso de emergencia y revisión posterior.

## 5. Restricciones no delegables por inferencia

Ningún rol recibe automáticamente capacidad para: - Cambiar políticas
comerciales. - Confirmar pagos mediante IA. - Cambiar precios, tickets o
saldos sin autorización. - Eliminar registros históricos o evidencia. -
Restaurar producción sin procedimiento autorizado. - Contratar servicios
o asumir gastos. - Publicar cambios en producción.

## 6. Permisos del módulo de entregas

**Actualización:** 28 de diciembre de 2026.

### 6.1 Decisión de gobierno aprobada (D-31)

| Rol | `deliveries.read` | `deliveries.write` | Alcance |
| --- | --- | --- | --- |
| `owner` | Sí | Sí | Consulta y gestión del módulo de entregas |
| `superadmin` | Sí | Sí | Consulta y gestión del módulo de entregas |
| `admin_general` | Sí | Sí | Consulta y gestión del módulo de entregas |
| `sales_staff` | Sí | No | Únicamente lectura; sin acciones de escritura |
| Cliente | No | No | Sin acceso al módulo ni a observaciones internas |

`sales_staff` conserva `deliveries.read` y no tiene `deliveries.write`.

### 6.2 Implementación técnica verificada

-   La migración `0006_order_deliveries.sql` registra los permisos
    `perm_deliveries_read` (`deliveries.read`) y `perm_deliveries_write`
    (`deliveries.write`).
-   Asigna ambos permisos a `role_owner`, `role_superadmin` y
    `role_admin_general`; a `role_sales_staff` solo le asigna
    `deliveries.read`.
-   La API valida los permisos en el servidor y deniega por defecto.
-   Verificación de solo lectura en la D1 local persistente de desarrollo
    (`mio-mio-crm-dev`, `9ba2b04...sqlite`) tras aplicar `0006`: los dos
    permisos existen y las asignaciones coinciden con la tabla 6.1.
-   `0006_order_deliveries.sql` está aplicada en la D1 local persistente
    de desarrollo; la D1 local persistente de pruebas
    (`mio-mio-crm-test`, `37202af...sqlite`) sigue sin aplicarla.

### 6.3 Evidencia de pruebas (reportada por OpenCode; no auditoría independiente)

-   En la clausura del 28 de diciembre de 2026, sobre D1 temporal aislada:
    permisos/revocación 10/10 PASS. Al revocar `deliveries.read` a
    `sales_staff`,
    `GET /api/deliveries` y `GET /api/deliveries/:id` responden 403; el
    detalle de orden y el detalle desde contexto de cliente devuelven
    `delivery = null`; con `deliveries.read`, el propietario ve la
    entrega.
-   La evidencia previa de permisos 10/10 PASS corresponde al reporte
    anterior; no se presenta como prueba nueva.

## 7. Cancelaciones y endpoint `/fulfill` (D-34 y D-35)

**Actualización:** 29 de diciembre de 2026.

### 7.1 Cancelación de órdenes

| Rol | Cancelar órdenes | Alcance |
| --- | --- | --- |
| Cliente | No | Sin excepción |
| `sales_staff` | No | No tiene permisos para cancelar órdenes |
| `owner` | Sí, gestión de excepciones | Con entrega despachada rige la condición siguiente |
| `superadmin` | Sí, gestión de excepciones | Con entrega despachada rige la condición siguiente |
| `admin_general` | Sí, gestión de excepciones | Con entrega despachada rige la condición siguiente |

-   Si una entrega ya fue despachada, no se permite cancelarla desde el
    CRM sin una política específica aprobada.
-   No se elimina ni se altera el historial de entregas.
-   D-34 es una decisión de gobierno aprobada; esta actualización
    documental del 29 de diciembre de 2026 no ejecutó pruebas.

### 7.2 Endpoint `/fulfill`

-   Se mantiene temporalmente por compatibilidad (D-35).
-   No debe convertirse en una vía alternativa para confirmar entregas.
-   La confirmación de entrega corresponde al flujo de entregas mediante
    el estado `delivered`.
-   Se mantienen los controles de permisos, auditoría y transacciones.
-   Su posible eliminación se evaluará posteriormente, verificando
    primero que no existan dependencias.

## 8. RBAC técnico de E2 (Seguridad y Acceso)

**Actualización:** 29 de diciembre de 2026 (versión documental 1.4). Esta
sección documenta el RBAC administrativo implementado en E2 sobre los
permisos técnicos existentes (`0004`, `0006` y `0007`); no inventa nuevos
permisos comerciales ni modifica D-31.

### 8.1 Reglas de autorización implementadas

-   Denegación por defecto en el servidor: cada endpoint administrativo
    exige sesión válida con MFA verificada cuando corresponde y el permiso
    granular requerido; la ausencia de permiso produce 403 y se audita
    como `authz.denied`.
-   `GET /api/settings` exige `settings.manage`; el dashboard exige
    `customers.read` o `sales.read`; las exportaciones CSV requieren el
    permiso del módulo y se auditan (`report.export`); `GET /api/audit`
    exige `audit.read`.
-   MFA obligatoria para `owner`, `superadmin`, `admin_general` y
    cualquier rol con `users.manage` o `settings.manage`. Una cuenta sin
    MFA enrolada queda limitada al flujo de enrolamiento.
-   Jerarquía de gestión de usuarios: `owner` puede crear y administrar
    todos los roles; `superadmin` solo puede crear/modificar
    `admin_general` y `sales_staff` (no crea, modifica ni asigna `owner`
    ni `superadmin`); `admin_general` y `sales_staff` no gestionan
    usuarios.
-   Un usuario no puede cambiar su propio rol, estado ni contraseña por el
    endpoint administrativo (debe usar el flujo propio de seguridad). El
    restablecimiento de MFA de terceros solo lo realiza `superadmin` y
    nunca sobre `owner` ni sobre cuentas `superadmin`.
-   Se protege al menos un `owner` activo: no se puede desactivar, cambiar
    de rol ni dejar sin acceso al último propietario activo.
-   `sales_staff` no accede a `users.manage`, `settings.manage`,
    `audit.read`, `reports.read` ni `deliveries.write`; conserva
    `deliveries.read` y sus permisos operativos previos. La matriz de
    entregas D-31 se mantiene intacta tras `0007_security_e2.sql`.
-   Los clientes del portal tienen un espacio de autenticación separado
    (sesiones y códigos OTP propios); no acceden a endpoints
    administrativos ni a información interna.

### 8.2 Evidencia

-   Matriz por rol/acción/recurso en D1 temporal aislada:
    `crm/tests/e2/security-e2.test.mjs`, resultado global 78/78 PASS. Los
    casos de RBAC cubren `sales_staff`, `admin_general`, `superadmin` y
    `owner`, incluyendo escalada de privilegios, restablecimiento de MFA,
    autogestión bloqueada y revocación inmediata de sesiones.
-   La evidencia es reportada por OpenCode y no constituye auditoría
    independiente. Las decisiones que afectan el alcance granular no se
    resolvieron por inferencia en E2: D-05 cuenta con la Alternativa C
    aceptada en F1.2; D-16, D-18 y D-29 conservan su estado parcial con la
    consolidación F1.2; D-30 fue aprobada posteriormente el 31/12/2026.

## 9. RBAC técnico de E3 (Catálogo)

**Actualización:** 29 de diciembre de 2026 (versión documental 1.5). E3 no
creó códigos de permiso nuevos: reutiliza los permisos de catálogo de
`0004_mvp_refinements.sql` y mantiene la matriz vigente.

### 9.1 Permisos y acciones

-   `products.read`: consulta de categorías, productos, detalle, imágenes
    del catálogo (`GET /api/images/*` con prefijo `products/`),
    movimientos y stock bajo (`GET /api/inventory/*`). Lo tienen `owner`,
    `superadmin`, `admin_general` y `sales_staff`.
-   `products.write`: alta y edición de productos, alta y edición de
    variantes e imágenes. Lo tienen `owner`, `superadmin` y
    `admin_general`; `sales_staff` no lo tiene (403 en escritura).
-   `inventory.write`: movimiento manual de inventario
    (`POST /api/variants/:id/movements`). Lo tienen `owner`, `superadmin`
    y `admin_general`; `sales_staff` no lo tiene. E3 no agregó
    movimientos ni descuentos automáticos de stock.
-   Sin sesión, todas las rutas de catálogo e imágenes responden 401;
    con sesión sin permiso responden 403 (y auditoría `authz.denied`).
-   La edición de variante en la UI solo se muestra con `products.write`;
    el ajuste de stock sigue condicionado a `inventory.write`.

### 9.2 Evidencia

-   Suite aislada `crm/tests/e3/catalog-e3.test.mjs` en D1 temporal:
    27/27 PASS, 0 FAIL. Verifica la matriz de permisos de catálogo en base
    (`owner`, `superadmin`, `admin_general`, `sales_staff`), 401 sin
    sesión, 403 de `sales_staff` en alta/edición de productos, variantes e
    imágenes, y acceso autenticado a imágenes.
-   La evidencia es reportada por OpenCode y no constituye auditoría
    independiente. D-05 quedó con la Alternativa C aceptada en F1.2
    (sección 11): RBAC fijo extensible por fases; los permisos granulares
    por acción/objeto siguen su incorporación progresiva. No se amplió el
    alcance de permisos por inferencia.

## 10. Permisos de importación/exportación de catálogo (D-03.12)

**Actualización:** 30 de diciembre de 2026 (versión documental 1.7;
corrección de coherencia) y 31 de diciembre de 2026 (versión 1.8;
consolidación F1.2). Decisión de gobierno **aprobada documentalmente** en
cuanto a los códigos de permiso; la asignación a roles de
`catalog.import`, `catalog.import.review` y `catalog.import.approve` y la
implementación en RBAC están **pendientes**; la política conceptual de
exportación cuenta con aprobación del propietario en F1.2 (sección 11).
Esta sección no declara existentes los permisos ni amplía `products.read`,
`products.write` o `inventory.write`.

### 10.1 Permisos específicos aprobados

| Permiso aprobado | Ámbito | Asignación a roles |
| --- | --- | --- |
| `catalog.import` | Preparar, cargar y validar una importación, generar vista previa y staging; no modifica el catálogo | **Pendiente de definición y aprobación** |
| `catalog.import.review` | Revisión de conflictos, diferencias y registros pendientes | **Pendiente de definición y aprobación** |
| `catalog.import.approve` | Aprobación de importaciones o actualizaciones dentro del alcance autorizado | **Pendiente de definición y aprobación** |
| `catalog.export` | Exportación de catálogo CSV/JSON | **Política conceptual aprobada en F1.2:** `owner` puede exportar; `superadmin`, `admin_general` y `sales_staff` sin permiso por defecto. Implementación en RBAC pendiente |

-   La asignación concreta de `catalog.import`, `catalog.import.review` y
    `catalog.import.approve` a roles queda **pendiente de definición y
    aprobación**. No se asigna automáticamente a `owner`, `superadmin`,
    `admin_general` ni `sales_staff`.
-   La matriz propuesta en F1.2-CATALOG-RBAC-04 conserva su naturaleza de
    **propuesta no aprobada**; la aceptación de D-05 (Alternativa C) no la
    aprueba.
-   Se mantiene la separación entre preparar, importar, revisar conflictos,
    aprobar, ejecutar y consultar auditoría. Preparar no equivale a
    aprobar; aprobar no equivale a ejecutar; la ejecución respeta los
    permisos de escritura correspondientes y los controles de D-03.
-   El doble control para cambios sensibles quedó **aprobado en F1.2**
    (sección 11): aprobador y ejecutor deben ser usuarios distintos, por
    identidad, con registro separado y sin excepciones automáticas.
-   No se amplían por inferencia los permisos actuales de catálogo.

### 10.2 Estado técnico

-   `catalog.import`, `catalog.import.review`, `catalog.import.approve` y
    `catalog.export` **no existen** todavía en migraciones, RBAC ni código;
    los permisos técnicos de catálogo siguen siendo `products.read`,
    `products.write` e `inventory.write` (sección 9).
-   Su implementación requiere migración versionada, asignación por rol
    aprobada, validación en servidor, pruebas de 401/403 y auditoría; no
    fue autorizada por esta consolidación.
-   D-05: **Alternativa C aceptada en F1.2** (RBAC fijo extensible por
    fases); los permisos granulares por acción/objeto y el alcance por
    objeto o sucursal se incorporan de forma progresiva cuando exista
    necesidad de negocio definida.
-   Evidencia de la aprobación: `REGISTRO_DE_DECISIONES.md` (secciones 10
    y 13) y `CONTRATO_CATALOGO_CSV_JSON.md` (secciones 18 y 19). No hubo
    cambios de código ni de RBAC en esta actualización.

## 11. Consolidación F1.2 --- RBAC, cambios sensibles y catálogo (31/12/2026)

**Actualización:** 31 de diciembre de 2026 (versión documental 1.8).
Registra decisiones del propietario de la Fase 1.2. Su alcance es
documental: no implementa permisos, endpoints ni controles.

### 11.1 D-05 --- Alternativa C aceptada

El propietario aceptó la Alternativa C: **RBAC fijo y extensible por
fases**. Se mantienen los roles fijos actuales; se corrigen primero las
brechas y contradicciones existentes; los permisos granulares por acción y
objeto se incorporan de forma progresiva; el alcance por objeto, sucursal
u otras dimensiones se añade solo cuando exista una necesidad de negocio
definida; la administración configurable de roles se evalúa únicamente en
una fase posterior, si la operación lo justifica. No se implementa ahora un
sistema RBAC configurable completo.

La aceptación de D-05 no aprueba matrices ni asignaciones de permisos
posteriores.

### 11.2 Permisos de catálogo y matriz propuesta

-   Los cuatro códigos de D-03.12 siguen aprobados documentalmente.
-   `catalog.import`: preparar, cargar y validar una importación, generar
    vista previa y staging; **no modifica el catálogo**.
-   `catalog.import.review`: revisar conflictos, diferencias y registros
    pendientes; no aprueba ni ejecuta.
-   `catalog.import.approve`: autorizar expresamente las actualizaciones
    que requieren aprobación, dentro del alcance aprobado.
-   `catalog.export`: exportar información del catálogo conforme a la
    política aprobada.
-   La asignación de `catalog.import`, `catalog.import.review` y
    `catalog.import.approve` a roles sigue pendiente de aprobación expresa.
    La matriz de F1.2-CATALOG-RBAC-04 es una propuesta no aprobada.
-   Implementación en RBAC: inexistente.

### 11.3 Cambios sensibles en catálogo (política aprobada)

El propietario aprobó:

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
de D-03.10 y D-03.12. No se modificó ni se elimina `products.write`; la
implementación de los controles queda pendiente.

### 11.4 Doble control (aprobado)

Quien aprueba no puede ejecutar su propia aprobación. El aprobador y el
ejecutor deben ser usuarios distintos, las cuentas son individuales y se
registra solicitud, aprobación, ejecución, identidad, fecha, hora y motivo.
Si no hay un segundo usuario disponible, la operación queda pendiente; no
hay excepciones automáticas ni aprobaciones retroactivas. No se exige que
solicitante, aprobador y ejecutor sean siempre tres personas diferentes.

### 11.5 Exportación de catálogo (política conceptual aprobada)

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
documental.

### 11.6 Límites

Esta consolidación no autoriza implementar permisos, endpoints, UI,
migraciones ni pruebas, ni modifica código, RBAC, D1, R2, Cloudflare,
dominios, secretos, cuentas o proveedores. No inicia E4, E5 ni etapas
posteriores.

## 12. Implementación local F1.2-RBAC-IMPL-01 --- doble control (01/01/2027)

**Actualización documental 1.9 (01/01/2027).** Registra la traducción
técnica local ya implementada de la política aprobada en la sección 11
(cambios sensibles y doble control). No cambia la matriz de roles ni
aprueba asignaciones pendientes.

### 12.1 Permisos y autoridad del flujo de aprobaciones

El flujo no crea códigos de permiso nuevos: reutiliza los permisos
existentes y la autoridad comercial del propietario (D-18).

| Acción / endpoint | Autorización requerida (backend) |
| --- | --- |
| `POST /api/approvals/requests` | Usuario activo con `products.write` |
| `GET /api/approvals/requests` y `/api/approvals/requests/:id` | `products.read` |
| `POST /api/approvals/requests/:id/approve` | Solo `owner` activo con MFA activada (`mfa_enabled`) y sesión con MFA verificada; no es un permiso RBAC nuevo. `superadmin`, `admin_general` y `sales_staff` reciben 403 |
| `POST /api/approvals/requests/:id/reject` | Igual que aprobar (solo `owner` activo con MFA verificada) |
| `POST /api/approvals/requests/:id/cancel` | Solicitante o `owner`; requiere `products.read` |
| `POST /api/approvals/requests/:id/execute` | Usuario activo con `products.write` distinto por `user_id` del aprobador; el propio aprobador recibe 403 |
| `GET /api/audit` | `audit.read` (sin cambio); ahora registra además el evento de trazabilidad `audit.read` |

La autoridad de aprobación comercial deriva de la identidad `owner` con
MFA, no de `superadmin` ni de `admin_general`. Si no hay `owner`
disponible, las solicitudes quedan pendientes; no hay suplencia ni
excepciones automáticas.

### 12.2 Separación respecto de la matriz y de `catalog.*`

-   La matriz de F1.2-CATALOG-RBAC-04 sigue siendo una propuesta no
    aprobada y no se modifica.
-   `catalog.import`, `catalog.import.review`, `catalog.import.approve` y
    `catalog.export` conservan su estado documental previo: los tres
    primeros sin asignación aprobada ni implementación; `catalog.export`
    con política conceptual de exportación aprobada para `owner` y sin
    implementación. No se añadieron a la base de datos ni a ningún rol.
-   Los cambios ordinarios de producto (categoría, nombre, SKU,
    descripción) y variante (talla, color) siguen directos con
    `products.write`; el stock (entradas, salidas, ajustes) sigue en el
    circuito independiente con `inventory.write` y sin doble control
    general.
-   Los cambios sensibles (precio, costo, estado comercial del producto,
    `min_stock`, `active` de variante y creación de productos/variantes)
    rechazan el intento directo con `409 APPROVAL_REQUIRED` y exigen
    solicitud aprobada y ejecutada por otro usuario. El stock inicial no
    forma parte de la aprobación comercial: se registra únicamente con
    movimientos de inventario.
-   No se otorgaron privilegios nuevos, no se modificó la matriz de roles
    ni se tocó la tienda pública, Intelligence Lab, D1/R2/Cloudflare
    productivos, dominios, secretos, cuentas o proveedores.
