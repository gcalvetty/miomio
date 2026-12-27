# Guía de trabajo para OpenCode --- MÍO MÍO CRM

**Versión:** 1.0\
**Uso:** guía de operación futura. No autoriza ejecutar cambios por sí
misma.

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
