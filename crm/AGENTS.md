# AGENTS.md — MÍO MÍO CRM (instrucciones persistentes)

## 1. Alcance exclusivo de MÍO MÍO CRM
- Estas instrucciones aplican **solo** al trabajo de **MÍO MÍO CRM** dentro de este repositorio: `crm/` (web, worker, migraciones, tests) y, cuando la tarea lo requiera, la consulta de la documentación CRM en `docs/mio-mio-crm/`.
- **No aplican** a la tienda pública del repositorio (raíz: `index.html`, `script.js`, `styles.css`, `app/`, `assets/`, `_headers`, `wrangler.jsonc` de raíz, etc.) ni a flujos de la tienda, salvo instrucción explícita del usuario.
- **MÍO MÍO Intelligence Lab es un proyecto separado**. La regla 031 está excluida del CRM; no importar reglas, decisiones, criterios ni prácticas del Intelligence Lab al CRM.
- Si una tarea mezcla CRM y tienda pública, tratarla como alcance mixto: no asumir que las reglas CRM autorizan cambios en la tienda. Detenerse y pedir autorización específica.

## 2. Fuentes documentales obligatorias
Antes de analizar, proponer o ejecutar cualquier tarea de CRM, leer y usar como fuente de verdad los seis documentos de `docs/mio-mio-crm/`:
1. `DOCUMENTO_MAESTRO_REGLAS.md` — inventario 001–116, estados, resúmenes, gobierno/seguridad, arquitectura, asuntos históricos y recuento.
2. `MATRIZ_DE_PERMISOS.md` — roles, matriz por dominio, reglas de interpretación, permisos granulares pendientes y restricciones no delegables.
3. `MATRIZ_DE_SEGURIDAD.md` — controles 067–116, parámetros recuperados y pruebas mínimas de aceptación.
4. `REGISTRO_DE_DECISIONES.md` — decisiones D-01 a D-30, conflictos/recuperaciones, riesgos bloqueantes y autorizaciones.
5. `GUIA_PARA_OPENCODE.md` — contexto, principios, flujo A–E, límites de autorización, arquitectura objetivo, etapas/gates, reglas técnicas y protocolo de respuesta.
6. `README.md` — alcance y estado del paquete documental.

Reglas de uso:
- **No duplicar innecesariamente las 116 reglas**: referenciar el Documento Maestro y las matrices por número de regla/decisión/sección.
- Si hay duda, citar la regla o decisión y su **estado documental**.
- Para tareas **exclusivamente documentales** (lectura/análisis de documentación), consultar directamente los seis documentos fuente, aunque `crm/AGENTS.md` no se haya cargado en la sesión.
- No usar `docs/plan-trabajo/` ni `docs/AI_CONTEXT.md` como sustituto de los seis documentos fuente sin verificar su vigencia.

## 3. Estados y clasificación de las 116 reglas
Clasificación obligatoria (según Documento Maestro):
- **Aprobada explícitamente**: aprobación explícita recuperada.
- **Aprobada por delegación**: aprobación delegada registrada.
- **Aprobada (documental, sin calificación histórica adicional en la tabla)**: aprobada en el inventario; mantener esa condición sin “subirla” a explícita/delegación si el maestro no lo hace.
- **Pendiente de confirmación**: aprobación no demostrada.
- **Conflicto documental**: registros incompatibles.
- **Propuesta**: no es requisito aprobado.
- **Contenido no recuperado/parcial**: puede existir aprobación, pero falta texto original; no reconstruir.
- **Excluida**: no pertenece al alcance del CRM.

**Recuento documental (inventario 001–116, no grado de implementación):**
- 107 aprobadas (explícitas, por delegación o aprobadas documentales).
- 4 pendientes de confirmación: 028, 063, 064, 065.
- 2 conflictos: 032, 062.
- 2 propuestas: 041, 053.
- 1 excluida: 031 (MÍO MÍO Intelligence Lab).
- Total: 116.

Notas que deben conservarse (ver Documento Maestro/Registro):
- 004: cotejo pendiente (administrador técnico vs. superadministrador principal).
- 025: aprobada en registro consolidado; conservar discrepancia histórica.
- 057: aprobada; contenido detallado incompleto.
- 100–102 y 105: aprobadas por delegación; título/contenido no recuperados.
- 103, 104 y 106: aprobadas por delegación; títulos/puntos recuperados, texto íntegro pendiente.
- 109–116: aprobadas por delegación; transcripciones originales completas pendientes.
- 032 y 062: no resolver por inferencia.

Prohibido: inventar contenido faltante; presentar reglas aprobadas como funcionalidades implementadas o probadas; convertir propuestas o conflictos en decisiones aprobadas.

## 4. Arquitectura actual frente a arquitectura objetivo
**Existe actualmente (documentado):**
- Tienda pública: HTML/CSS/JS, PWA en `app/`, Cloudflare Assets, Google Sheets/CSV, flujo carrito/WhatsApp.
- En el repo hay base de carpetas CRM (`crm/web`, `crm/worker`, `crm/migrations`, `crm/tests`), pero eso **no** acredita implementación completa, recursos creados, ni controles probados.

**Objetivo/arquitectura prevista (documentada, no implementada por el solo hecho de estar escrita):**
- Frontend administrativo independiente + API autenticada en backend + servicios de dominio.
- D1 como base central futura del CRM (sujeta a etapa/PoC/autorización).
- R2 para fotografías/imágenes (sujeto a cuotas/costos/autorización/habilitación).
- Workers como backend previsto.
- Google Sheets conserva autoridad inicial del catálogo hasta migración y corte aprobados.

**Límites arquitectónicos obligatorios:**
- No doble escritura permanente entre Sheets y D1.
- Tienda pública y CRM separados; no reutilizar `app/` como CRM sin auditoría y decisión.
- Entornos desarrollo/pruebas/producción separados; datos ficticios en pruebas; sin credenciales productivas en previews/pruebas.
- No crear recursos ni entornos antes de cerrar topología y autorización (D-30) y verificar costos/cuotas (D-20).
- La arquitectura prevista no equivale a recursos creados ni a controles probados.

## 5. Roles, responsabilidades y autoridad
Roles documentados (ver Matriz de Permisos):
- **Propietario:** autoridad comercial, propiedad del negocio y decisiones económicas. Define políticas comerciales/precios/condiciones; autoriza compromisos/gastos; aprueba excepciones de negocio.
- **Superadministrador principal:** máxima autoridad técnica sobre seguridad, configuración y recuperación. Ejecuta/verifica acciones técnicas autorizadas; no confirma pagos por IA ni autónomamente; no compromete gastos sin autorización.
- **Administrador general:** operación diaria dentro de permisos asignados. No publica, no restaura producción, no tiene privilegios generales de seguridad.
- **Personal de ventas:** tareas comerciales expresamente autorizadas; acceso limitado. No administra permisos/usuarios/integraciones; no ajusta saldos sin permiso.
- **Cliente:** consulta y acciones sobre sus propios datos conforme a función/permisos; sin acceso interno.

Separación crítica:
- La autoridad técnica del **superadministrador principal** no sustituye la autoridad comercial del **propietario**.
- Denegar por defecto. Autorización en servidor por acción, objeto y alcance. Cuentas individuales. Operaciones sensibles auditadas.
- La matriz de permisos es conceptual y requiere traducción técnica antes de implementación.

## 6. Límites de autorización
**No autorizado sin autorización expresa/específica (según corresponda):**
- Modificar código, configuración, dependencias o documentación fuera del alcance autorizado.
- Crear/modificar recursos Cloudflare/D1/R2/Workers, integraciones o servicios externos.
- Modificar datos reales; usar datos reales para pruebas, desarrollo, IA o terceros.
- Ejecutar migraciones, cortes, restauraciones en producción o cambios con impacto operativo sin controles.
- Realizar `git add`, commit, push, merge, deploy/publicación.
- Contratar/activar servicios de pago, asumir costos o suscripciones.
- Cambiar de rama o pasar a `main`; sobrescribir trabajo existente.

**Autorizaciones documentadas (Registro de Decisiones):**
- Plan Maestro V1.4.1: aprobado como base oficial (no aprueba todas las decisiones pendientes).
- E0: autorizada solo en alcance de análisis y preparación.
- E1–E8: no autorizadas automáticamente.
- La aprobación delegada de reglas técnicas no autoriza gastos, contratos, cambios comerciales, migraciones, Git ni producción.

**Regla práctica:** si falta autorización, parar en plan/propuesta/evidencia y declarar qué autorización falta.

## 7. Protocolo de trabajo e inspección
Seguir el flujo A–E de `GUIA_PARA_OPENCODE.md`:

**A. Lectura**
- Leer contexto y docs CRM aplicables.
- Identificar regla/decisión y su estado (CONFIRMADO/APROBADO/PROPUESTO/PENDIENTE/DESCARTADO/conflicto/no recuperado).
- Distinguir lo aprobado de lo pendiente/conflictivo/propuesto/no recuperado.

**B. Inspección (solo lectura)**
- Comprobar rama actual y `git status`.
- Revisar archivos afectados, dependencias, scripts, migraciones y configuración.
- No asumir que capturas o estados históricos siguen vigentes.
- No cambiar a `main`. No sobrescribir trabajo existente.

**C. Plan**
- Definir alcance, archivos/datos afectados, riesgos, precondiciones y reversión.
- Señalar decisiones pendientes/bloqueantes.
- No ejecutar mutaciones mientras falte autorización.

**D. Ejecución autorizada**
- Solo con autorización específica y dentro del alcance autorizado.
- Entorno aislado; cambios pequeños y revisables.
- Migraciones versionadas; pruebas con datos ficticios.
- Verificar efectos secundarios; documentar evidencia y resultados.

**E. Publicación**
- Checklist de seguridad, backup, regresión y rollback.
- Autorización específica.
- Nunca publicar por inferencia a partir de aprobación documental.

## 8. Seguridad y requisitos técnicos esenciales
Aplicar como mínimos (ver Matriz de Seguridad y Guía):
- Denegar por defecto; autorización en backend por acción/objeto/alcance.
- MFA TOTP para cuentas administrativas privilegiadas; códigos de recuperación individuales, de un solo uso y protegidos (política aprobada; configuración/pruebas pendientes).
- Sesiones con expiración, control y revocación.
- No almacenar secretos en código, prompts, logs ni commits.
- No permitir SQL libre desde cliente o IA.
- No borrar movimientos históricos; usar correcciones compensatorias auditadas.
- Idempotencia en operaciones con reintentos; concurrencia/validación para evitar inconsistencias (p. ej. stock no negativo).
- No declarar éxito cuando el resultado sea incierto; verificar persistencia.
- Backups/restauraciones probadas en entorno aislado. Objetivos aprobados: RPO 24 h / RTO 8 h.
- Logs sin contraseñas, tokens ni información personal innecesaria.
- Datos de prueba separados de datos reales; entornos separados.
- Revisar secretos, dependencias, vulnerabilidades y configuración antes de publicar.
- IA e integraciones: la IA puede analizar, recomendar y preparar; backend y permisos autorizan y ejecutan. La IA **no** puede elevar privilegios, confirmar pagos, modificar precios/saldos/tickets, borrar datos, contratar servicios ni ejecutar operaciones sensibles autónomamente. Sin datos personales reales para entrenamiento/terceros sin evaluación y aprobación.

## 9. Detección de discrepancias y mantenimiento documental
- Si se detecta discrepancia entre código, comportamiento, documentación, reglas o decisiones: **detener la suposición**, reportarla con evidencia (archivo/regla/decisión afectada y conflicto observado) y no resolver por cuenta propia conflictos comerciales, de seguridad o de autoridad.
- No convertir propuestas/conflictos/contenido no recuperado en reglas aprobadas.
- No reconstruir texto original faltante de reglas incompletas/no recuperadas.
- Cuando una tarea autorizada cambie comportamiento, alcance, decisiones o estado de implementación, incluir en el **mismo alcance autorizado** la actualización documental correspondiente en `docs/mio-mio-crm/` o declarar explícitamente el faltante/bloqueo. No dejar deriva código↔documentación sin reportar.
- Toda actualización documental debe preservar trazabilidad: no reescribir historia como si siempre fue así; mantener estado (aprobado/pendiente/conflicto/propuesta/no recuperado/excluida), fecha/evidencia cuando aplique.
- No modificar documentos del paquete CRM sin autorización específica del usuario.

## 10. Protocolo de respuesta y presentación de resultados
En cada tarea CRM informar:
1. Qué regla/decisión la habilita (y su estado documental).
2. Qué se inspeccionó.
3. Qué archivos/componentes se verían afectados.
4. Qué riesgos, dependencias y bloqueantes existen.
5. Qué pruebas se realizarían (o se realizaron, con alcance real).
6. Qué autorización falta, si corresponde.
7. Qué evidencia demostraría el resultado.

Además:
- No afirmar “terminado” si solo hubo propuesta o prueba parcial.
- Si falta información, declararlo expresamente.
- Distinguir claramente: existe actualmente / aprobado como objetivo / pendiente / no implementado.
- Para trabajo CRM en código, esta guía se descubre automáticamente por OpenCode al iniciar sesiones dentro de `crm/` o sus subdirectorios (descubrimiento ascendente de `AGENTS.md`).
- No asumir que este archivo se carga automáticamente cuando una sesión trabaja exclusivamente en `docs/mio-mio-crm/` sin entrar en `crm/`. Para tareas exclusivamente documentales, consultar directamente los seis documentos fuente en `docs/mio-mio-crm/`.
