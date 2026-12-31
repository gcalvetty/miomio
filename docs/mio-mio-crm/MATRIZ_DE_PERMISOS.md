# Matriz de permisos --- MÍO MÍO CRM

**Versión:** 1.7\
**Última actualización:** 30 de diciembre de 2026\
**Estado:** matriz de gobierno documental. Los permisos del módulo de
entregas y del catálogo ya están implementados técnicamente y
verificados; los demás dominios requieren traducción a permisos técnicos
antes de su implementación. La versión 1.7 corrige la sección 10 con los
cuatro permisos aprobados por D-03.12 (`catalog.import`,
`catalog.import.review`, `catalog.import.approve` y `catalog.export`),
que aún no están implementados en RBAC y cuya asignación a roles queda
pendiente de definición y aprobación.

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
    independiente. Las decisiones pendientes que afectan el alcance
    granular (D-05, D-16, D-18, D-29, D-30) no se resolvieron por
    inferencia.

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
    independiente. D-05 (permisos granulares por acción/objeto) sigue
    pendiente; no se amplió el alcance de permisos por inferencia.

## 10. Permisos de importación/exportación de catálogo (D-03.12)

**Actualización:** 30 de diciembre de 2026 (versión documental 1.7;
corrección de coherencia). Decisión de gobierno **aprobada documentalmente**
en cuanto a los códigos de permiso; asignación a roles e implementación en
RBAC **pendientes**. Esta sección no declara existentes los permisos ni
amplía `products.read`, `products.write` o `inventory.write`.

### 10.1 Permisos específicos aprobados

| Permiso aprobado | Ámbito | Asignación a roles |
| --- | --- | --- |
| `catalog.import` | Importación de catálogo (etapa de importación; relación exacta con preparar/ejecutar pendiente de definición) | **Pendiente de definición y aprobación** |
| `catalog.import.review` | Revisión de conflictos y clasificación | **Pendiente de definición y aprobación** |
| `catalog.import.approve` | Aprobación de importaciones | **Pendiente de definición y aprobación** |
| `catalog.export` | Exportación de catálogo CSV/JSON | **Pendiente de definición y aprobación** |

-   La asignación concreta de estos permisos a roles queda **pendiente de
    definición y aprobación**. No se asigna automáticamente a `owner`,
    `superadmin`, `admin_general` ni `sales_staff`.
-   Se mantiene la separación entre preparar, importar, revisar conflictos,
    aprobar, ejecutar y consultar auditoría.
-   La exigencia de doble control para cambios sensibles está pendiente de
    decisión.
-   No se amplían por inferencia los permisos actuales de catálogo.

### 10.2 Estado técnico

-   `catalog.import`, `catalog.import.review`, `catalog.import.approve` y
    `catalog.export` **no existen** todavía en migraciones, RBAC ni código;
    los permisos técnicos de catálogo siguen siendo `products.read`,
    `products.write` e `inventory.write` (sección 9).
-   Su implementación requiere migración versionada, asignación por rol
    aprobada, validación en servidor, pruebas de 401/403 y auditoría; no
    fue autorizada por esta consolidación.
-   D-05 (permisos granulares por acción/objeto) continúa parcialmente
    resuelta en lo general. La política de exportación se regirá por la
    asignación de roles que se apruebe; no se asume asignación por esta
    consolidación.
-   Evidencia de la aprobación: `REGISTRO_DE_DECISIONES.md` (sección 10) y
    `CONTRATO_CATALOGO_CSV_JSON.md` (secciones 18 y 19). No hubo cambios de
    código ni de RBAC en esta actualización.
