# Registro de decisiones --- MÍO MÍO CRM

**Versión:** 1.0\
**Base:** decisiones recuperadas del historial y Plan Maestro V1.4.1.\
**Regla:** una decisión antigua pendiente puede quedar resuelta por una
aprobación posterior demostrable; no se reescribe la historia del
documento anterior.

## 1. Decisiones D-01 a D-30

  ------------------------------------------------------------------------------------------------------------
  ID                Decisión                        Estado conciliado Tratamiento
  ----------------- ------------------------------- ----------------- ----------------------------------------
  D-01              Fuente de verdad por            Parcialmente      Sheets conserva autoridad inicial del
                    entidad/atributo                resuelta          catálogo; D1 es destino futuro sujeto a
                                                                      corte autorizado.

  D-02              Propagación de catálogo/stock a Pendiente         No se eligió integración definitiva; no
                    tienda                                            modificar tienda.

  D-03              Contrato definitivo CSV         Parcialmente      Regla 066 define
                                                    resuelta          validación/preview/auditoría/permisos;
                                                                      faltan mapeos/campos definitivos.

  D-04              Flujo manual de pedidos         Parcialmente      Canal y límites definidos; completar
                    WhatsApp                        resuelta          flujo y estados.

  D-05              Roles y permisos                Parcialmente      Roles principales definidos; matriz
                                                    resuelta          granular por acción/objeto pendiente.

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
                    propia                                            sin evaluación y autorización.

  D-17              MFA administrativa              Resuelta como     TOTP y códigos de recuperación aprobados
                                                    política          en regla 069; configuración y pruebas
                                                                      pendientes.

  D-18              Recuperación del administrador  Parcialmente      Política aprobada; flujo operativo y
                                                    resuelta          pruebas pendientes.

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

  D-29              Privacidad/retención/revisión   Parcialmente      Principios y reglas aprobados; plazos
                    jurídica                        resuelta          por categoría y revisión jurídica
                                                                      pendientes.

  D-30              Topología de entornos y         Pendiente         Definir entornos, D1 separadas,
                    barreras de producción                            secretos, previews y barreras antes de
                                                                      crear recursos.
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
-   La aprobación delegada de reglas técnicas no autoriza gastos,
    contratos, cambios comerciales, migraciones, Git ni producción.
