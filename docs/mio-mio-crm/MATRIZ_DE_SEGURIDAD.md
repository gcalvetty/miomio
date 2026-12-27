# Matriz de seguridad --- MÍO MÍO CRM

**Versión:** 1.0\
**Alcance:** reglas 067--116.\
**Estado:** matriz documental; no acredita implementación ni pruebas
ejecutadas.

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

Las pruebas no se han ejecutado en esta consolidación. Deben realizarse
en etapas autorizadas y con datos ficticios.
