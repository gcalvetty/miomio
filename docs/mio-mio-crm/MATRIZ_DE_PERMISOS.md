# Matriz de permisos --- MÍO MÍO CRM

**Versión:** 1.0\
**Estado:** matriz de gobierno documental; requiere traducción a
permisos técnicos antes de implementación.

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
8.  La matriz es conceptual; no es una matriz RBAC implementada ni
    prueba de permisos existentes.

## 4. Permisos granulares que deberán definirse antes de implementación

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
