# Documento maestro de reglas --- MÍO MÍO CRM

**Versión documental:** 1.10\
**Fecha de consolidación:** 25 de diciembre de 2026\
**Última actualización:** 31 de diciembre de 2026\
**Estado:** consolidación documental; no constituye evidencia de
implementación. La actualización 1.1 incorporó las decisiones aprobadas
del módulo de entregas sin modificar el inventario de reglas; la 1.2
mantuvo las reglas y remitió el estado técnico, las pruebas y las
migraciones a `README.md` y `REGISTRO_DE_DECISIONES.md`; la 1.3 incorporó
las decisiones D-34 y D-35 sobre cancelaciones y `/fulfill`; la 1.4
mantuvo sin cambios el inventario de reglas y remitió el estado y la
evidencia de E2 (Seguridad y Acceso) a `README.md`,
`MATRIZ_DE_SEGURIDAD.md`, `MATRIZ_DE_PERMISOS.md` y
`REGISTRO_DE_DECISIONES.md`; la 1.5 mantiene el inventario de reglas y
remite el estado y la evidencia de E3 (Catálogo), junto con los bloqueos
D-01, D-02 y D-03, a los mismos documentos; la 1.6 registra la aprobación
documental de D-03.1 a D-03.12 y remite el contrato consolidado
`CONTRATO_CATALOGO_CSV_JSON.md`, sin modificar el inventario de reglas ni
declarar implementación; la 1.7 corrige la consolidación de D-03 para
distinguir decisiones aprobadas, definiciones contractuales, propuestas
técnicas pendientes e implementación pendiente; la 1.8 registra la
política monetaria global A (D-36, 31/12/2026) y la alineación de D-03.6
y `catalog.v1`; la 1.9 registra la aprobación documental de D-30
—Alternativa B: desarrollo y pruebas locales y producción remota única,
sin staging remoto— y sus barreras de producción, sin modificar el
inventario de reglas ni declarar implementación técnica; la 1.10 consolida
la Fase 1.2 (sección 15): D-05 Alternativa C aceptada, política de cambios
sensibles y doble control, política conceptual de exportación, D-18, D-16 y
controles de auditoría D-29, sin modificar el inventario de reglas ni
implementar funcionalidad.

## 1. Propósito y alcance

Este documento reúne el inventario de reglas 001--116, sus estados de
aprobación conocidos y resúmenes de trabajo. Cuando el texto original no
está recuperado, la descripción se identifica como resumen o
reconstrucción, nunca como transcripción literal.

MÍO MÍO CRM y MÍO MÍO Intelligence Lab son proyectos separados. La regla
031 queda fuera del CRM.

## 2. Convenciones

-   **Aprobada explícitamente:** existe aprobación explícita recuperada.
-   **Aprobada por delegación:** aprobación delegada registrada en el
    historial.
-   **Pendiente de confirmación:** aprobación no demostrada.
-   **Propuesta:** no se considera requisito aprobado.
-   **Conflicto documental:** registros incompatibles.
-   **Contenido no recuperado/parcial:** el estado puede estar aprobado,
    pero falta el texto original.
-   **Excluida:** no pertenece al alcance del CRM.

Una regla aprobada no demuestra que su control esté implementado. La
verificación técnica requiere pruebas y evidencia.

## 3. Inventario de reglas

  -------------------------------------------------------------------------------------------
  N.º               Regla / título disponible Resumen documental            Estado
  ----------------- ------------------------- ----------------------------- -----------------
  1                 Propietario del negocio   Define autoridad comercial,   Aprobada
                                              propiedad y decisiones de     
                                              negocio.                      

  2                 Administrador general     Gestiona la operación         Aprobada
                                              cotidiana dentro de permisos  
                                              concedidos.                   

  3                 Personal de ventas        Opera ventas y atención con   Aprobada
                                              acceso limitado.              

  4                 Administrador técnico /   Antecedente de gobierno       Aprobada;
                    superadministrador        técnico; equivalencia exacta  conciliación de
                                              con superadministrador        cargo pendiente
                                              principal pendiente de        
                                              cotejo.                       

  5                 Cliente                   Accede únicamente a sus datos Aprobada
                                              y funciones autorizadas.      

  6                 Usuarios adicionales      Alta y uso de usuarios        Aprobada
                                              adicionales con identidad y   
                                              permisos propios.             

  7                 Alta, baja y suspensión   Ciclo de vida de cuentas y    Aprobada
                    de usuarios               revocación de acceso.         

  8                 Seguridad de acceso de    Protección de cuentas         Aprobada
                    administradores           administrativas y acceso      
                                              privilegiado.                 

  9                 Registro de actividad y   Trazabilidad de acciones y    Aprobada
                    auditoría                 cambios relevantes.           

  10                Protección de información Tratamiento limitado y        Aprobada
                    y datos personales        protegido de información      
                                              personal.                     

  11                Gestión de incidentes     Registro, contención,         Aprobada
                                              investigación y corrección de 
                                              incidentes.                   

  12                Continuidad operativa     Mantener o recuperar          Aprobada
                                              operaciones ante              
                                              interrupciones.               

  13                Control de cambios        Cambios identificados,        Aprobada
                                              evaluados, autorizados y      
                                              trazables.                    

  14                Protección contra errores Prevenir operaciones          Aprobada
                    humanos                   accidentales y permitir       
                                              correcciones controladas.     

  15                Rendimiento y crecimiento Mantener rendimiento adecuado Aprobada
                                              y capacidad de evolución.     

  16                Experiencia de uso y      Interfaz clara, accesible y   Aprobada
                    diseño                    coherente; tema claro/oscuro  
                                              previsto.                     

  17                Documentación y           Documentar reglas, manuales,  Aprobada
                    replicabilidad            plantillas y conocimiento     
                                              reproducible; separar motor   
                                              común de configuración y      
                                              datos.                        

  18                Portabilidad y propiedad  Preservar control,            Aprobada
                                              exportabilidad y portabilidad 
                                              de datos y solución.          

  19                IA como equipo            IA como apoyo de trabajo, con Aprobada
                                              límites de autoridad y        
                                              supervisión humana.           

  20                Automatización            Automatizar tareas permitidas Aprobada
                    inteligente               con validación, trazabilidad  
                                              y control.                    

  21                Análisis de datos         Análisis operativo con        Aprobada
                                              definiciones y datos          
                                              confiables.                   

  22                Integraciones             Integraciones controladas,    Aprobada
                                              desacopladas y con permisos   
                                              mínimos.                      

  23                Configuración y           Configuración adaptable sin   Aprobada
                    personalización           alterar indebidamente el      
                                              núcleo.                       

  24                Plantillas y perfiles     Plantillas reutilizables y    Aprobada
                                              perfiles configurables.       

  25                Asistente inteligente     IA analiza y propone          Aprobada; cotejo
                    para crear nuevos         plantilla/configuración;      histórico
                    negocios                  validación y autorización     pendiente
                                              humana antes de implementar.  

  26                Licenciamiento y          Opciones de licenciamiento y  Aprobada
                    comercialización          distribución; datos           
                                              independientes por negocio;   
                                              sin infraestructura comercial 
                                              adicional hasta necesidad     
                                              aprobada.                     

  27                Soporte técnico y         Soporte documentado y gestión Aprobada
                    atención a clientes de    de solicitudes.               
                    plataforma                                              

  28                Incorporación rápida de   Tema identificado; aprobación Pendiente de
                    nuevos clientes           no corroborada.               confirmación
                    (Onboarding)                                            

  29                Calidad y certificación   Criterios de calidad,         Aprobada
                                              validación y evidencias.      

  30                Actualización y evolución Evolución controlada,         Aprobada
                    continua                  compatible y documentada.     

  31                Laboratorio IA y          Pertenece a MÍO MÍO           Excluida del CRM
                    experimentación           Intelligence Lab, no al CRM.  

  32                Gestión del conocimiento  Aparece como propuesta y como Conflicto
                    y aprendizaje entre       aprobada en registros         documental
                    proyectos                 distintos.                    

  33                Independencia tecnológica Evitar dependencia            Aprobada
                    y prevención de bloqueo   innecesaria y mantener        
                    de proveedores            alternativas portables.       

  34                Gestión de costos y       Priorizar opciones gratuitas  Aprobada
                    sostenibilidad económica  y no asumir obligaciones      
                                              económicas sin autorización.  

  35                Supervisión, métricas y   Métricas y reportes con       Aprobada
                    transparencia             definiciones y trazabilidad.  

  36                Recuperación ante         Plan y capacidad de           Aprobada
                    desastres                 recuperación ante pérdida o   
                                              interrupción.                 

  37                Gobierno y propiedad      Definir titularidad, control  Aprobada
                    intelectual               y uso de activos              
                                              intelectuales.                

  38                Accesibilidad e inclusión Diseño y operación            Aprobada
                                              accesibles.                   

  39                Internacionalización y    Adaptación a idioma, moneda,  Aprobada
                    adaptación regional       formatos y contexto regional. 

  40                Planificación estratégica Evolución por etapas y        Aprobada
                    y hoja de ruta            dependencias.                 

  41                Evaluación de resultados  Propuesta sin aprobación      Propuesta
                    y ROI                     demostrada.                   

  42                Gestión de riesgos y      Identificación, evaluación,   Aprobada
                    prevención de problemas   tratamiento y seguimiento de  
                                              riesgos.                      

  43                Gestión de procesos y     Procesos definidos,           Aprobada
                    procedimientos operativos responsables y verificables.  

  44                Gestión documental y      Organización, acceso,         Aprobada
                    archivos empresariales    conservación y trazabilidad   
                                              documental.                   

  45                Comunicación y            Canales y coordinación        Aprobada
                    colaboración interna      interna controlados.          

  46                Gestión de proveedores y  Evaluación y seguimiento de   Aprobada
                    compras                   proveedores y compras.        

  47                Gestión de inventario y   Productos, cantidades,        Aprobada
                    almacenes                 ubicaciones y movimientos.    

  48                Gestión de precios,       Precios y condiciones         Aprobada
                    tarifas y políticas       comerciales bajo autoridad    
                    comerciales               autorizada.                   

  49                Gestión de clientes y     Identidad y relación con      Aprobada
                    relaciones comerciales    clientes conforme a           
                                              privacidad.                   

  50                Gestión de ventas,        Registro y seguimiento de     Aprobada
                    pedidos y servicios       operaciones comerciales.      

  51                Gestión financiera y      Información financiera        Aprobada
                    contabilidad operativa    operativa; no sustituye       
                                              validación contable/fiscal.   

  52                Gestión de entregas,      Seguimiento y trazabilidad de Aprobada
                    logística y distribución  entregas.                     

  53                Gestión de marketing y    Propuesta sin aprobación      Propuesta
                    campañas comerciales      demostrada.                   

  54                Gestión de documentos     Documentos legales,           Aprobada
                    legales y cumplimiento    obligaciones y cumplimiento   
                    normativo                 aplicable.                    

  55                Gestión de recursos       Personal, funciones y         Aprobada
                    humanos y personal        registros laborales           
                                              autorizados.                  

  56                Gestión de activos,       Activos, equipos y            Aprobada
                    equipos y mantenimiento   mantenimiento.                

  57                Inteligencia de mercado y Título y aprobación explícita Aprobada;
                    análisis de competencia   recuperados; desarrollo       contenido
                                              detallado incompleto.         incompleto

  58                Gestión de calidad y      Calidad del servicio y        Aprobada
                    satisfacción del cliente  satisfacción.                 

  59                Gestión de canales de     Canales y operación de        Aprobada
                    venta y comercio          comercio electrónico.         
                    electrónico                                             

  60                Gestión de proyectos y    Planificación y seguimiento   Aprobada
                    desarrollo de nuevas      de proyectos y cambios        
                    funcionalidades           funcionales.                  

  61                Gestión de conocimiento   Arquitectura, decisiones y    Aprobada
                    técnico y arquitectura de conocimiento técnico          
                    software                  documentados.                 

  62                Gestión de pruebas,       Aparece como aprobada y como  Conflicto
                    calidad y validación      propuesta en registros        documental
                    continua                  distintos.                    

  63                Gestión de versiones,     Título recuperado; aprobación Pendiente de
                    lanzamientos y            no corroborada.               confirmación
                    despliegues                                             

  64                Gestión de configuración  Título recuperado; aprobación Pendiente de
                    y parámetros del sistema  no corroborada.               confirmación

  65                Gestión de APIs e         Título recuperado; aprobación Pendiente de
                    interfaces de             no corroborada.               confirmación
                    comunicación                                            

  66                Importación/exportación   Validación, vista previa,     Aprobada
                    CSV/JSON                  auditoría y permisos.         

  67                Gestión de notificaciones Notificaciones operativas,    Aprobada por
                    y alertas inteligentes    estados y alertas sin         delegación
                                              duplicación.                  

  68                Protección contra accesos Prevenir y detectar accesos   Aprobada por
                    indebidos                 no autorizados.               delegación

  69                Autenticación multifactor TOTP para roles               Aprobada
                    (MFA)                     administrativos               explícitamente
                                              privilegiados; códigos de     
                                              recuperación de un solo uso   
                                              protegidos.                   

  70                Gestión y protección de   Sesiones con expiración,      Aprobada por
                    sesiones                  control y revocación.         delegación

  71                Autorización y control de Mínimo privilegio y           Aprobada por
                    permisos                  autorización en servidor.     delegación

  72                Recuperación de cuentas y Recuperación verificada,      Aprobada por
                    acceso de emergencia      limitada y auditada.          delegación

  73                Registro, supervisión y   Eventos de seguridad y        Aprobada por
                    alertas                   alertas relevantes.           delegación

  74                Política de conservación  Eventos críticos 24 meses;    Aprobada por
                    y protección de auditoría accesos 12 meses;             delegación
                                              permisos/configuración y      
                                              recuperación 24 meses;        
                                              investigaciones hasta         
                                              cierre + 24 meses.            

  75                Seguridad de dispositivos Protección de dispositivos y  Aprobada por
                    y acceso al sistema       acceso administrativo.        delegación

  76                Protección de datos y     Confidencialidad e integridad Aprobada por
                    comunicaciones            en tránsito y uso.            delegación

  77                Seguridad de archivos,    Acceso controlado y           Aprobada por
                    documentos e imágenes     protección de archivos.       delegación

  78                Protección contra ataques Defensas web y gestión de     Aprobada por
                    web y vulnerabilidades    vulnerabilidades.             delegación

  79                Seguridad de base de      Acceso mínimo, integridad y   Aprobada por
                    datos y acceso a la       protección de datos.          delegación
                    información                                             

  80                Respaldo, restauración y  Copias diarias, 30 días,      Aprobada por
                    continuidad               copia semanal independiente,  delegación
                                              cifrado y pruebas; RPO 24 h / 
                                              RTO 8 h.                      

  81                Protección ante fallos y  Operaciones de resultado      Aprobada por
                    disponibilidad del        incierto quedan pendientes de delegación
                    servicio                  verificación, no se marcan    
                                              como exitosas o fallidas sin  
                                              comprobar.                    

  82                Integridad y consistencia Idempotencia, concurrencia,   Aprobada por
                    de operaciones            stock no negativo,            delegación
                    comerciales               transacciones y correcciones  
                                              auditables.                   

  83                Protección de información Minimización, acceso,         Aprobada
                    personal y privacidad     exportación, privacidad Club, explícitamente
                                              consentimiento y límites de   
                                              uso por IA/terceros.          

  84                Uso seguro de IA e        IA                            Aprobada
                    integraciones externas    analiza/recomienda/prepara;   explícitamente
                                              backend y permisos            
                                              autorizan/ejecutan; no eleva  
                                              privilegios ni ejecuta        
                                              operaciones sensibles         
                                              autónomamente.                

  85                Gestión de                Inventario, priorización,     Aprobada por
                    vulnerabilidades,         actualización verificada,     delegación
                    actualizaciones y         reversión y registro.         
                    mantenimiento de                                        
                    seguridad                                               

  86                Gestión de incidentes de  Registro, contención,         Aprobada por
                    seguridad                 investigación, recuperación y delegación
                                              acciones correctivas.         

  87                Seguridad física y        Protección de equipos,        Aprobada por
                    protección del entorno    espacios, respaldos y         delegación
                    operativo                 dispositivos.                 

  88                Control de cambios y      Evaluación, pruebas,          Aprobada por
                    configuración segura      autorización, reversión y     delegación
                                              trazabilidad.                 

  89                Gestión de accesos de     Accesos justificados,         Aprobada por
                    terceros y proveedores    temporales, mínimos y         delegación
                                              revocables.                   

  90                Seguridad de              Canales oficiales, no         Aprobada
                    comunicaciones y canales  compartir secretos, verificar explícitamente
                    de intercambio            solicitudes sensibles y       
                                              prevenir suplantación.        

  91                Seguridad de información  Permisos, minimización,       Aprobada por
                    exportada, descargada y   registro y protección de      delegación
                    compartida                archivos.                     

  92                Protección contra         Respaldos, prevención de      Aprobada por
                    pérdida, fuga y           borrado, exportación          delegación
                    destrucción de            controlada y recuperación.    
                    información                                             

  93                Seguridad de              Inventario, privilegios       Aprobada por
                    infraestructura,          mínimos, evaluación de        delegación
                    servidores y servicios    proveedores y no asumir       
                    externos                  costos sin autorización.      

  94                Seguridad de dominios,    Protección de cuentas, DNS,   Aprobada por
                    DNS, certificados y       certificados y conexiones.    delegación
                    conexiones HTTPS                                        

  95                Seguridad de código       Repositorio protegido,        Aprobada por
                    fuente y repositorios Git secretos fuera del código; no delegación
                                              commit/push/merge/deploy sin  
                                              autorización expresa.         

  96                Separación y seguridad de Entornos y bases separados;   Aprobada por
                    entornos de desarrollo,   datos ficticios; pruebas no   delegación
                    pruebas y producción      acceden a producción.         

  97                Seguridad de versiones,   Pruebas, backup, reversión,   Aprobada por
                    compatibilidad y          autorización y registro antes delegación
                    despliegues               de publicar.                  

  98                Seguridad de dispositivos Identidad individual,         Aprobada
                    móviles y acceso desde    sesiones, bloqueo,            explícitamente
                    celulares                 dispositivos perdidos y       
                                              auditoría.                    

  99                Seguridad de operaciones  Identidad propia, mínimo      Aprobada
                    automatizadas y tareas    privilegio, validación,       explícitamente
                    programadas               idempotencia, alertas y       
                                              detención segura.             

  100               Título y contenido no     Aprobada por delegación; no   Aprobada por
                    recuperados               reconstruir el contenido sin  delegación;
                                              fuente.                       contenido no
                                                                            recuperado

  101               Título y contenido no     Aprobada por delegación; no   Aprobada por
                    recuperados               reconstruir el contenido sin  delegación;
                                              fuente.                       contenido no
                                                                            recuperado

  102               Título y contenido no     Aprobada por delegación; no   Aprobada por
                    recuperados               reconstruir el contenido sin  delegación;
                                              fuente.                       contenido no
                                                                            recuperado

  103               Seguridad de inventario,  Título recuperado; 12 puntos  Aprobada por
                    productos y movimientos   de control constan en         delegación;
                    de stock                  registro histórico; texto     contenido parcial
                                              íntegro pendiente.            

  104               Seguridad de clientes,    Título recuperado; 12 puntos  Aprobada por
                    cuentas y datos           de control constan en         delegación;
                    personales                registro histórico; texto     contenido parcial
                                              íntegro pendiente.            

  105               Título y contenido no     Aprobada por delegación; no   Aprobada por
                    recuperados               reconstruir el contenido sin  delegación;
                                              fuente.                       contenido no
                                                                            recuperado

  106               Seguridad de auditorías,  Título recuperado; 11 puntos  Aprobada por
                    inspecciones y controles  de control constan en         delegación;
                    internos                  registro histórico; texto     contenido parcial
                                              íntegro pendiente.            

  107               Cumplimiento normativo y  Privacidad, normativa         Aprobada por
                    protección legal de la    aplicable, conservación,      delegación
                    información               acceso, corrección,           
                                              incidentes y terceros.        

  108               Gobierno y revisión       Revisión de reglas,           Aprobada por
                    periódica de seguridad    responsables, historial,      delegación
                                              incidentes y controles.       

  109               Continuidad del negocio y RPO 24 h y RTO 8 h;           Aprobada por
                    recuperación ante         continuidad y recuperación    delegación
                    desastres                 documentadas.                 

  110               Protección de claves,     Custodia, mínimo acceso,      Aprobada por
                    secretos y certificados   rotación, revocación y        delegación
                                              protección de claves          
                                              privadas.                     

  111               Desarrollo seguro del     Validación de entradas,       Aprobada por
                    software                  autorización servidor,        delegación
                                              dependencias, seguridad web y 
                                              revisión de código.           

  112               Supervisión y detección   Registros, alertas, anomalías Aprobada por
                    de amenazas               e investigación.              delegación

  113               Conservación y            Plazos, autorización,         Aprobada por
                    eliminación segura de     trazabilidad y protección de  delegación
                    información               respaldos.                    

  114               Comunicación y            Canales, responsables,        Aprobada por
                    notificación de           información verificada y      delegación
                    incidentes                obligaciones aplicables.      

  115               Evaluación de seguridad   Autenticación, permisos,      Aprobada por
                    antes de publicar         datos, vulnerabilidades,      delegación
                                              pruebas, respaldo y           
                                              autorización.                 

  116               Revisión periódica de     Verificación de controles,    Aprobada por
                    seguridad y controles     acciones correctivas,         delegación
                                              responsables e historial.     
  -------------------------------------------------------------------------------------------

## 4. Decisiones comerciales y operativas consolidadas

### Identidad y clientes

-   CI obligatorio como identificador principal del CRM; nombre y
    apellido obligatorios.
-   Un teléfono obligatorio; teléfono secundario y correo opcionales.
-   NIT es un dato fiscal separado, no sustituye al CI.
-   Acceso del cliente por teléfono y OTP de WhatsApp, sin contraseña,
    con expiración de sesión y bloqueo ante intentos fallidos.
-   Vista básica de compras: fecha, número y total; además de tickets,
    estado de MÍO MÍO CLUB y familia, conforme a permisos.

### Ventas, pagos y reservas

-   El cliente no puede cancelar órdenes y `sales_staff` no tiene
    permisos para cancelar. `owner`, `superadmin` y `admin_general`
    pueden gestionar excepciones.
-   Productos seleccionados impagos se liberan como máximo a los 15
    minutos; sin extensiones y con dos recordatorios.
-   Pagos permitidos: efectivo y QR. No transferencias.
-   QR verificado manualmente por administrador hasta que exista
    integración expresamente autorizada.
-   Reserva: anticipo mínimo del 60% del total y vigencia de 24 horas;
    sin penalidad. Si no se completa, se convierte en cupón, no
    efectivo, aplicable a producto de igual o mayor valor con diferencia
    pagada; no aplica a compras.
-   Cambios: producto igual o mayor con diferencia; el comprador paga el
    segundo envío; un cambio por compra.
-   Diferenciar abonos de pagos verificados. Recibos internos no son
    facturas fiscales.

### Entregas

-   Una entrega por orden.
-   Solo las órdenes `paid` pueden iniciar una entrega.
-   Estados: `pending`, `preparing`, `dispatched` y `delivered`; el
    despacho es opcional.
-   Listado, detalle y seguimiento mediante bitácora de eventos inmutable;
    se registran responsable, fecha/hora y observaciones internas.
-   Confirmar la entrega cambia la orden de `paid` a `fulfilled`; la
    actualización de entrega, evento y orden es atómica.
-   Si una entrega ya fue despachada, no se permite cancelarla desde el
    CRM sin una política específica aprobada. No se elimina ni altera el
    historial de entregas.
-   El endpoint `/fulfill` se mantiene temporalmente por compatibilidad;
    no debe convertirse en una vía alternativa para confirmar entregas.
    La confirmación corresponde al flujo de entregas mediante el estado
    `delivered`; se mantienen los controles de permisos, auditoría y
    transacciones. Su posible eliminación se evaluará posteriormente,
    verificando primero que no existan dependencias.
-   Notificaciones exclusivamente internas.
-   Integración dentro del módulo Ventas.
-   Las observaciones internas no son visibles para clientes.
-   Permisos: `owner`, `superadmin` y `admin_general` tienen
    `deliveries.read` y `deliveries.write`; `sales_staff` únicamente
    `deliveries.read` y no tendrá `deliveries.write`.
-   Límites: no incorpora tarifas, transportistas, entregas parciales,
    reprogramaciones, devoluciones, comprobantes no aprobados,
    movimientos adicionales de inventario ni reconocimiento automático de
    ventas; no modifica importes ni pagos.

El detalle de permisos, implementación técnica y evidencia consta en
`MATRIZ_DE_PERMISOS.md`; las decisiones en `REGISTRO_DE_DECISIONES.md`
(D-31 a D-35) y el estado de migraciones en `README.md`.

### MÍO MÍO CLUB

-   Sin tarjetas físicas; identificación por celular/enlace y QR
    personal aleatorio con búsqueda manual.
-   El cliente ve sus tickets, familiares autorizados y saldos; no ve
    compras ni historial de gastos de otros miembros.
-   Compartir tickets requiere autorización del miembro.
-   Diez prendas en una sola compra generan un premio de una
    prenda/peluche de hasta Bs 30.
-   Compras de Bs 300 o más generan el premio inmediato y no generan
    ticket por esa compra; se conservan tickets previos.
-   No es una lotería.
-   Inactividad: período de gracia equivalente al número de tickets en
    meses, máximo tres meses; después, reducción mensual conforme a la
    regla aprobada. Superadmin confirma ajustes.

### Notificaciones

-   Centro interno: nuevo, leído y archivado.
-   Avisos operativos importantes permanecen hasta lectura.
-   Notificaciones transaccionales por WhatsApp requieren
    consentimiento.
-   Promociones: máximo dos al mes y separación mínima de 14 días.

## 5. Gobierno y seguridad

-   Propietario: autoridad comercial y de propiedad.
-   Superadministrador principal: máxima autoridad técnica de seguridad,
    configuración y recuperación.
-   Administrador general: operación cotidiana dentro de permisos.
-   Ventas: permisos operativos limitados.
-   Cliente: acceso a sus propios datos.
-   MFA TOTP obligatoria para cuentas administrativas privilegiadas;
    códigos de recuperación individuales, de un solo uso y protegidos.
-   Respaldos: diarios, retención de 30 días y copia semanal
    independiente, cifrados y sujetos a pruebas.
-   Objetivos aprobados posteriormente: RPO 24 horas y RTO 8 horas.
-   IA analiza, recomienda y prepara; backend y permisos autorizan y
    ejecutan. La IA no eleva privilegios, confirma pagos, modifica
    precios/saldos/tickets, borra datos ni contrata servicios
    autónomamente.
-   No usar datos reales para entrenamiento de IA o terceros sin
    evaluación y aprobación.
-   No contratar servicios, suscripciones ni asumir costos sin
    autorización expresa.
-   Consolidación F1.2 (detalle en la sección 15): autoridad técnica y
    comercial separadas (D-18); los cambios sensibles de catálogo requieren
    aprobación previa del propietario y doble control con aprobador y
    ejecutor usuarios distintos; la exportación de catálogo se rige por la
    política conceptual aprobada; la auditoría es append-only sin
    eliminación automática por antigüedad mientras no exista política de
    conservación aprobada (D-29).

## 6. Arquitectura objetivo y límites

-   D1 como base central futura del CRM, sujeto a la etapa y
    autorización de implementación.
-   R2 como destino previsto para fotografías, sin asumir que ya está
    habilitado.
-   Workers como backend previsto.
-   Google Sheets conserva la autoridad inicial del catálogo hasta que
    exista migración y corte aprobados.
-   No mantener doble escritura permanente entre Sheets y D1.
-   Tienda pública existente y CRM deben permanecer separados; no
    reutilizar `app/` sin auditoría y decisión.
-   Entornos de desarrollo, pruebas y producción separados; datos
    ficticios en pruebas.
-   La arquitectura prevista no equivale a recursos creados ni a
    controles probados.

## 7. Estados y asuntos históricos

  -----------------------------------------------------------------------
  Asunto                              Estado que debe conservarse
  ----------------------------------- -----------------------------------
  Regla 004                           Cotejar equivalencia histórica
                                      entre administrador técnico y
                                      superadministrador principal.

  Regla 025                           Aprobación consolidada; conservar
                                      nota de discrepancia histórica.

  Regla 028                           Pendiente de confirmación.

  Regla 031                           Excluida del CRM; pertenece a
                                      Intelligence Lab.

  Regla 032                           Conflicto entre propuesta y
                                      aprobación.

  Regla 041                           Propuesta.

  Regla 053                           Propuesta.

  Regla 057                           Aprobada; contenido detallado
                                      incompleto.

  Regla 062                           Conflicto entre propuesta y
                                      aprobación.

  Reglas 063--065                     Aprobación no corroborada.

  Reglas 100--106                     Aprobadas por delegación; faltan
                                      textos de 100--102 y 105; 103, 104
                                      y 106 tienen títulos recuperados y
                                      contenido parcial.

  Reglas 109--116                     Aprobadas por delegación; resúmenes
                                      recuperados, transcripciones
                                      originales completas pendientes.
  -----------------------------------------------------------------------

## 8. Recuento del inventario

-   107 aprobadas (explícitamente o por delegación).
-   4 pendientes de confirmación: 028, 063, 064 y 065.
-   2 conflictos: 032 y 062.
-   2 propuestas: 041 y 053.
-   1 excluida: 031.
-   Total: 116.

El recuento describe el estado documental, no el grado de
implementación.

## 9. Criterio de cierre

El inventario queda consolidado como base de trabajo. No se declara
recuperación íntegra de todos los textos originales. Los vacíos
históricos permanecen visibles para evitar reconstrucciones presentadas
falsamente como originales.

## 10. Estado de ejecución de E2 (29/12/2026)

La versión documental 1.4 no modifica el inventario de reglas ni su
recuento. Registra que E2 (Seguridad y Acceso) fue ejecutada en entorno
local con controles de autenticación administrativa, MFA TOTP, códigos de
recuperación, sesiones revocables, RBAC anti-escalada, auditoría
append-only, separación del portal de clientes y endurecimiento de
cabeceras/CSRF. La evidencia reportada por OpenCode (suite aislada 78/78
PASS, build/lint y dry-run PASS) consta en `README.md`,
`MATRIZ_DE_SEGURIDAD.md`, `MATRIZ_DE_PERMISOS.md` y
`REGISTRO_DE_DECISIONES.md`; no constituye auditoría independiente ni
autoriza producción. Las reglas pendientes o en conflicto (028, 032, 041,
053, 062, 063–065 y las reglas sin texto completo) permanecen en su estado
documental sin resolución por inferencia.

## 11. Estado de ejecución de E3 --- Catálogo (29/12/2026)

La versión documental 1.5 no modifica el inventario de reglas ni su
recuento. Registra que E3 (Catálogo) fue ejecutada en entorno local dentro
de su alcance controlado: endurecimiento de permisos y acceso a imágenes,
validación y creación atómica de productos y variantes, rechazo de
duplicados (incluida concurrencia), edición controlada con auditoría
antes/después y edición de variantes en la UI sin tocar stock ni
movimientos de inventario. La regla 066 sigue aprobada; su implementación
de importación/exportación CSV/JSON permanece bloqueada por D-03 porque
faltan definiciones de columnas obligatorias, identificadores, mapeos y
resolución de duplicados. D-01 mantiene la autoridad inicial de Google
Sheets y D-02 mantiene pendiente la integración con la tienda. La
evidencia reportada por OpenCode (suite aislada 27/27 PASS, build/lint y
dry-run PASS) consta en `README.md`, `MATRIZ_DE_SEGURIDAD.md`,
`MATRIZ_DE_PERMISOS.md` y `REGISTRO_DE_DECISIONES.md`; no constituye
auditoría independiente ni autoriza producción. No se agregó migración
(se mantiene `0001`–`0007`) y no se modificaron las D1 persistentes. Las
reglas y decisiones pendientes o en conflicto permanecen en su estado
documental sin resolución por inferencia.

## 12. Aprobación documental de D-03 --- Contrato de catálogo CSV/JSON (30/12/2026)

La versión documental 1.7 no modifica el inventario de reglas ni su
recuento. Registra que el usuario aprobó el 30 de diciembre de 2026 las
doce decisiones D-03.1 a D-03.12, consolidadas en
`CONTRATO_CATALOGO_CSV_JSON.md` (documento 1.2, esquema `catalog.v1`). La
propuesta `PROPUESTA_CONTRATO_CATALOGO_CSV_JSON.md` se conserva intacta
como antecedente. La regla 066 permanece aprobada y su implementación de
importación/exportación CSV/JSON sigue pendiente de autorización y
desarrollo: no existen endpoints, UI, tablas de integración, permisos RBAC
nuevos ni pruebas de importación.

- D-03.1–D-03.12: aprobadas documentalmente (detalle en el contrato y en
  `REGISTRO_DE_DECISIONES.md`, sección 10), distinguiendo lo aprobado de
  las propuestas técnicas pendientes.
- Campos mínimos aprobados del origen: `id`, `nombre`, `categoria`,
  `precio`, `activo`. Los nombres canónicos del CSV/JSON y las reglas
  concretas de campo son propuesta pendiente de validación.
- D-01: Google Sheets conserva la autoridad inicial del catálogo; no se
  declara a D1 fuente de verdad ni se ejecuta corte (D-25).
- D-02: la propagación a la tienda sigue pendiente; no se declara
  integración implementada ni se modifica la tienda pública/PWA.
- D-05: Alternativa C aceptada en F1.2 (sección 15): RBAC fijo extensible
  por fases; los permisos `catalog.import`, `catalog.import.review`,
  `catalog.import.approve` y `catalog.export` quedan aprobados por D-03.12
  como códigos, con asignación de roles pendiente para los tres primeros y
  política conceptual aprobada de exportación (`catalog.export` para
  `owner`), sin implementación en RBAC y con la matriz de
  F1.2-CATALOG-RBAC-04 como propuesta no aprobada.
- Pendientes de verificación: estructura y contenido real de Sheets, Apps
  Script y Drive; estabilidad de `id` y persistencia de `submission_id`;
  URLs reales de imagen; volumen real; cuotas Cloudflare/D1 (D-20) para
  validar 5 MB, 1.000 registros, 60 segundos y una importación simultánea
  por usuario.
- Pendientes de decisión/definición: tabla de correspondencia de
  categorías; tallas `6-12M`/`1`; nombres canónicos y reglas de campo;
  correspondencia de `activo`; protocolo de URL; estrategia concreta de
  actualización; parámetros técnicos propuestos; asignación de
  `catalog.import`, `catalog.import.review` y `catalog.import.approve` a
  roles; extensión de esquema para campos sin destino; nuevos
  `source_system`; retención de staging/reportes (D-29). La unidad menor y
  la política monetaria global ya no son pendientes: quedaron resueltas
  por la política A (D-36) el 31/12/2026. El doble control y la política
  de cambios sensibles quedaron aprobados en F1.2 (sección 15); la
  política conceptual de exportación aprobada asigna `catalog.export` a
  `owner`.
- R2 sigue siendo destino previsto (D-19), no habilitado; la importación no
  descarga, copia ni elimina imágenes.
- D-19, D-20, D-25 y D-27 no cambian; D-29 conserva su estado parcial con
  los controles de auditoría consolidados en F1.2 (sección 15); D-30 fue
  aprobada documentalmente el 31/12/2026 (sección 14). E4 y E5 no se
  autorizan.
- La contradicción del Plan Maestro V1.4.1, sección 6.4 (unidad menor con
  moneda explícita) frente a D-03.6 para `catalog.v1` (entero BOB) quedó
  **resuelta el 31/12/2026** por la política monetaria global A (D-36):
  D-03.6 queda alineada y `catalog.v1` en tratamiento ALIGN; la sección
  6.4 del Plan refleja la política vigente y conserva la trazabilidad de
  la propuesta anterior desplazada. Sin cambios de código ni D1.

## 13. Política monetaria global A --- D-36 (31/12/2026)

La versión documental 1.8 no modifica el inventario de reglas ni su
recuento. Registra la política monetaria global A aprobada por el
propietario el 31/12/2026 como D-36: importes enteros en BOB, sin centavos
en el modelo monetario; alcance monetario actual solo BOB, sin multimoneda
ni conversión automática. La autoridad vigente es la política A y no se
reabre por inferencia.

- **Seis confirmaciones aprobadas:** (1) precios y costos fraccionarios se
  rechazan y envían a revisión, sin redondeo automático; (2) precios y
  costos del negocio en enteros BOB, manteniendo separación precio/costo;
  (3) anticipo de reserva del 60 % redondeado hacia arriba al siguiente
  boliviano entero, equivalente a `Math.ceil(total * 60 / 100)`, con
  vigencia de 24 horas; (4) cupones, descuentos y premios fijos en enteros
  BOB, y descuentos porcentuales futuros sujetos a decisión independiente;
  (5) alcance monetario solo BOB, sin multimoneda ni conversión
  automática; (6) archivos `catalog.v1` con importes ambiguos,
  fraccionarios o moneda no identificada se rechazan o revisan sin
  convertir ni redondear automáticamente y sin asumir BOB.
- **D-03.6 y `catalog.v1`:** alineados en tratamiento ALIGN a la política
  global A, sin excepción monetaria independiente; se mantiene la
  separación precio/costo y no se infiere costo desde precio.
- **Plan Maestro 6.4:** la redacción anterior (unidad menor con moneda
  explícita) era propuesta consolidada pendiente de aprobación y queda
  desplazada en representación monetaria por la política A; se conserva
  su trazabilidad en el propio Plan y en versiones históricas.
- **Sin implementación:** no se modifica código, D1, API, UI, migraciones,
  permisos, importación/exportación ni despliegues; no se ejecutan pruebas
  funcionales ni se inicia E4/E5.

## 14. D-30 --- Topología de entornos y barreras de producción (31/12/2026)

La versión documental 1.9 no modifica el inventario de reglas ni su
recuento. Registra la aprobación documental de D-30 por el propietario el
31 de diciembre de 2026 y la Alternativa B: desarrollo y pruebas
exclusivamente locales, una única instancia remota de producción y ningún
staging remoto. La ausencia de staging remoto se acepta como limitación
consciente, compensada con controles previos obligatorios y evidencia
verificable. La topología **no está implementada ni verificada en
producción**.

- **Ámbitos separados:** desarrollo y pruebas locales con D1
  independientes, datos ficticios identificados, R2 local simulado sin
  acceso implícito a recursos productivos, sin secretos ni bindings
  productivos y sin posibilidad de modificar datos reales; producción
  remota con Worker y D1 propios, R2 solo si D-19 se resuelve y existe
  autorización expresa, secretos exclusivos, `ENVIRONMENT=production`
  explícito y dominio independiente de la tienda pública (pendiente de
  decisión). No se habilitan datos reales hasta cumplir seguridad y
  respaldo.
- **Herencia Wrangler y cron:** cada entorno sobrescribe explícitamente
  bindings, variables y triggers y no depende de la configuración de nivel
  superior. Pruebas con `crons: []` o equivalente explícito; cron solo en
  producción cuando su función esté aprobada; la configuración actual
  `* * * * *` debe revisarse antes de cualquier despliegue.
- **Fallo cerrado:** configuración productiva explícita y verificable;
  `ENVIRONMENT=production` obligatorio en despliegue; rechazo de
  operaciones productivas si falta, está vacío o es incorrecto;
  `AUTH_ENCRYPTION_KEY` obligatoria y declarada como secreto requerido de
  producción; prohibición absoluta de la clave local fija o cualquier
  fallback equivalente; bindings, variables y secretos independientes;
  validaciones en despliegue y ejecución, sin asumir evento de arranque
  tradicional; una configuración incompleta no se degrada silenciosamente
  a desarrollo ni permite operaciones sensibles. Debe demostrarse que una
  configuración incompleta falla de forma segura.
- **Barrera frente a la tienda pública:** despliegues del CRM solo desde
  `crm/worker/`, configuración Wrangler específica del CRM, credenciales y
  tokens de mínimo privilegio, prohibición de aplicar accidentalmente el
  `wrangler.jsonc` de la raíz de la tienda y separación de dominio, Worker,
  recursos y credenciales. No se modifica ni despliega la tienda pública
  desde esta topología.
- **Dominio, frontend y API:** dominio definitivo pendiente; preferencia
  por frontend y API bajo el mismo origen del CRM (`/api` hacia el Worker)
  para simplificar CORS, cookies, CSRF y políticas de seguridad. Cualquier
  separación requiere propuesta específica. No se autoriza registrar
  dominios, modificar DNS ni publicar rutas.
- **Evidencia mínima bloqueante antes de exponer producción:** (1) D-16
  resuelto y D-18 cerrado en su flujo operativo y acceso de emergencia, o
  controles equivalentes aprobados expresamente; (2) inventario completo
  de hostnames, dominios, previews, `workers.dev` y versiones; (3) pruebas
  negativas de acceso no autorizado por hostnames o mecanismos alternativos;
  (4) ausencia de bindings y secretos productivos en desarrollo y pruebas;
  (5) T2 definido, compatible con coste cero, probado y con restauración
  aislada verificada; (6) procedimiento de migración con respaldo previo,
  autorización y registro; (7) medición de cuotas, CPU y consumo con
  umbrales y alertas; (8) custodia, acceso, rotación y revocación de
  secretos; (9) configuración productiva explícita y fallo cerrado
  verificados; (10) separación comprobada del despliegue del CRM respecto
  de la configuración de la tienda pública. La falta de cualquiera impide
  considerar autorizada la exposición.
- **Respaldos, continuidad y migraciones:** se mantiene la regla 080
  (copias diarias, retención 30 días, copia semanal independiente, cifrado,
  acceso restringido, pruebas de restauración aislada, RPO 24 h y RTO 8 h,
  conforme a las reglas 080/109 y D-21). Time Travel gratuito de D1
  (7 días) no sustituye T2. No se expone producción con datos reales hasta
  que T2 esté definido, verificado y probado, salvo excepción expresa del
  propietario. Toda migración productiva requiere validación local, revisión
  de compatibilidad y riesgos, respaldo previo, autorización expresa,
  ejecución controlada, registro de versión/resultado/evidencia,
  verificación posterior y recuperación documentada.
- **Costos y límites:** solo servicios y cuotas gratuitas; no se autoriza
  activar planes Paid, contratar servicios o suscripciones, incorporar
  dependencias pagas, habilitar facturación automática ni aceptar checkout o
  facturación sin autorización. Verificar condiciones vigentes de Cloudflare
  antes de activar recursos. D-20 (Cuotas y servicios Cloudflare) permanece
  pendiente de verificación. Si una exigencia de seguridad, respaldo o
  continuidad no puede cumplirse con coste cero, se documenta la limitación
  y se solicita decisión del propietario sin reducir silenciosamente el
  requisito.
- **Limitaciones de la Alternativa B:** sin staging remoto no se valida
  previamente una réplica completa de configuración remota, DNS, Access,
  previews, bindings, migraciones remotas ni límites y consumo real; la
  compatibilidad local-producción debe verificarse explícitamente y los
  riesgos documentarse antes de cada exposición o cambio relevante. Estas
  limitaciones no autorizan crear staging ni recursos adicionales.
- **Dependencias que no se cierran:** D-19, D-20, D-25 y D-27 conservan su
  estado y se tramitan por separado. D-05: Alternativa C aceptada en F1.2
  (sección 15); D-16, D-18 y D-29 conservan su estado parcial con la
  consolidación F1.2.
- **Alcance exclusivamente documental:** no autoriza modificar código o
  configuración, Wrangler o variables de entorno, crear o modificar
  Workers, D1, R2, dominios o recursos Cloudflare, configurar secretos o
  credenciales, migrar o modificar bases de datos, desplegar o publicar
  servicios, cambiar la tienda pública o su PWA, implementar
  importación/exportación de catálogo ni iniciar E4, E5, D-05 u otra etapa
  o decisión pendiente. E1 continúa sujeta a autorización específica. El
  Plan Maestro local en `docs/plan-trabajo/` permanece ignorado por Git y
  fuera de esta consolidación.

## 15. Consolidación F1.2 --- RBAC, cambios sensibles y seguridad (31/12/2026)

La versión documental 1.10 no modifica el inventario de reglas ni su
recuento. Consolida las decisiones del propietario adoptadas durante la
Fase 1.2. Su alcance es exclusivamente documental y no implementa
permisos, endpoints, migraciones ni controles; no modifica D-03, D-30 ni
otras decisiones aprobadas y no inicia E4/E5.

### 15.1 D-05 --- Alternativa C aceptada

El propietario aceptó la Alternativa C: **RBAC fijo y extensible por
fases**. Se mantienen los roles fijos actuales; se corrigen primero las
brechas y contradicciones existentes; los permisos granulares por acción y
objeto se incorporan de forma progresiva; el alcance por objeto, sucursal
u otras dimensiones se añade solo cuando exista una necesidad de negocio
definida; la administración configurable de roles se evalúa únicamente en
una fase posterior, si la operación lo justifica. No se implementa ahora un
sistema RBAC configurable completo. Esta aceptación no aprueba matrices ni
asignaciones de permisos concretas; en particular, la matriz de
F1.2-CATALOG-RBAC-04 conserva su naturaleza de propuesta no aprobada.

### 15.2 Permisos de catálogo (D-03.12)

Los cuatro códigos `catalog.import`, `catalog.import.review`,
`catalog.import.approve` y `catalog.export` siguen aprobados como códigos.
Se conserva la separación preparar / revisar / aprobar / ejecutar /
exportar: preparar no equivale a aprobar; aprobar no equivale a ejecutar;
la ejecución respeta los permisos de escritura correspondientes y los
controles de D-03. La asignación concreta de `catalog.import`,
`catalog.import.review` y `catalog.import.approve` a `owner`, `superadmin`,
`admin_general` y `sales_staff` queda pendiente de aprobación expresa. La
única asignación con aprobación expresa es la política conceptual de
exportación (sección 15.5). Implementación en RBAC pendiente.

### 15.3 Política de cambios sensibles en catálogo (aprobada)

- Los cambios ordinarios se ejecutan mediante `products.write`.
- Los cambios sensibles requieren aprobación previa del propietario.
- La aprobación y la ejecución quedan registradas por separado.
- Sin aprobación disponible, el cambio no se ejecuta.
- El inventario mantiene su circuito independiente mediante
  `inventory.write`; la política no se amplía a operaciones de inventario.

Se consideran sensibles, como mínimo: precio de venta, costo, estados
comerciales de productos y variantes, stock mínimo y parámetros comerciales
equivalentes, y creación de productos o variantes con sus precios y
costos. La política rige los cambios sensibles manuales; las actualizaciones
sensibles importadas conservan además la aprobación previa y los controles
de D-03.10 y D-03.12. Implementación pendiente y no autorizada.

### 15.4 Doble control (aprobado)

Quien aprueba no puede ejecutar su propia aprobación; el aprobador y el
ejecutor deben ser usuarios distintos; las cuentas son individuales; se
registra solicitud, aprobación, ejecución, identidad, fecha, hora y
motivo; sin un segundo usuario disponible la operación queda pendiente; no
hay excepciones automáticas ni aprobaciones retroactivas. No se exige que
solicitante, aprobador y ejecutor sean siempre tres personas diferentes.
Implementación pendiente.

### 15.5 Exportación de catálogo (política conceptual aprobada)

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
documental.

### 15.6 D-18 --- Continuidad y emergencia

El propietario aprobó la separación entre autoridad técnica y autoridad
comercial: el `superadmin` mantiene la autoridad técnica y de recuperación,
que no concede aprobación comercial; `admin_general` no recibe facultades
comerciales de aprobación por defecto; si el propietario no está
disponible, las aprobaciones comerciales quedan pendientes; una suplencia
comercial requiere designación expresa del propietario con identidad
individual, alcance y vigencia definidos; la recuperación técnica no es vía
alternativa de aprobación comercial. El flujo operativo y el acceso de
emergencia de D-18 siguen pendientes.

### 15.7 D-16 --- Autenticación (recomendación técnica)

Criterio técnico recomendado, no aprobación formal de proveedor: mantener
la autenticación interna implementada en E2 para cuentas administrativas;
no introducir ahora un proveedor externo de identidad administrativa; no
rehacer MFA, sesiones, recuperación ni controles ya implementados;
mantener el acceso de clientes separado del acceso del personal; el
proveedor real de envío de WhatsApp OTP para clientes sigue sujeto a
evaluación específica de coste, privacidad, disponibilidad y condiciones
de uso. No se contrata ni integra ningún proveedor; D-16 sigue pendiente en
lo formal.

### 15.8 D-29 --- Retención y revisión de auditorías

Controles consolidados: los registros de auditoría son append-only; no se
permite modificación ni eliminación ordinaria; el acceso está restringido
mediante permisos autorizados; las consultas sensibles deben quedar
trazadas; no se habilita eliminación automática por antigüedad mientras no
exista una política de conservación aprobada; el plazo definitivo y la
disposición documental quedan sujetos a revisión jurídica y de privacidad;
no se inventa un plazo de 12 meses ni se declara conservación indefinida;
la regla 080 de respaldos permanece separada de la política de retención
de auditorías. D-29 no queda cerrada en sus aspectos jurídicos y de
privacidad.

### 15.9 Límites

Esta consolidación no autoriza implementar funcionalidades, modificar
código, Worker, frontend, backend ni migraciones, ni tocar D1, R2,
Cloudflare, dominios, secretos, cuentas o proveedores. No inicia E4, E5 ni
etapas posteriores y no modifica la tienda pública ni Intelligence Lab. El
Plan Maestro local en `docs/plan-trabajo/` permanece ignorado por Git y
fuera de esta consolidación.
