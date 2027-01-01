# Contrato de importación y exportación de catálogo CSV/JSON --- MÍO MÍO CRM

**Versión del contrato:** `catalog.v1` (documento 1.5; consolidación F1.2 de RBAC y seguridad, coherencia D-30 y alineación monetaria 31/12/2026)\
**Fecha de consolidación:** 30 de diciembre de 2026\
**Actualización:** 31 de diciembre de 2026 — consolidación F1.2 (versión
documental 1.5): D-05 Alternativa C aceptada (RBAC fijo extensible por
fases); separación funcional de los cuatro permisos de catálogo con
asignación de roles pendiente salvo la política conceptual de exportación
aprobada (`catalog.export` para `owner`; los demás sin permiso por defecto);
política aprobada de cambios sensibles y doble control aprobado (aprobador
y ejecutor usuarios distintos por identidad); D-18 con autoridad técnica y
comercial separadas; D-16 como recomendación técnica; controles de
auditoría de D-29. Se conservan la coherencia con D-30 (topología de
entornos aprobada documentalmente; implementación y verificación en
producción pendientes) y la alineación ALIGN a la política monetaria global
A (D-36). El esquema sigue siendo `catalog.v1`; la matriz de
F1.2-CATALOG-RBAC-04 conserva su naturaleza de propuesta no aprobada; no
cambia la estructura del contrato ni se implementa funcionalidad.\
**Estado:** **DECISIONES D-03.1 A D-03.12 APROBADAS DOCUMENTALMENTE** por
el usuario el 30 de diciembre de 2026. El contrato `catalog.v1` está
**definido documentalmente** en las reglas aprobadas; las propuestas
técnicas, los nombres de campo no aprobados y las definiciones
pendientes permanecen identificados como tales. **No implementado.**\
**Base:** `PROPUESTA_CONTRATO_CATALOGO_CSV_JSON.md` (preservada sin
modificar como antecedente), reglas 047, 048, 066, 082 y 091, y decisiones
D-01, D-02, D-03, D-05, D-07, D-19, D-20, D-25, D-27, D-29 y D-30
(aprobada documentalmente el 31/12/2026); D-03.6 se interpreta conforme a
la política monetaria global A (D-36); D-05, D-16, D-18 y D-29 con la
consolidación F1.2 del 31/12/2026 (`REGISTRO_DE_DECISIONES.md`, sección
13).\
**Ámbito:** contrato documental de catálogo del CRM. Este documento no
autoriza ni declara implementados importadores, exportadores, endpoints,
UI, migraciones, tablas, permisos técnicos, integración con Google
Sheets/Drive/Apps Script, sincronización con la tienda, movimientos de
inventario ni inicio de E4 o etapas posteriores.

## 0. Resumen ejecutivo y clasificación de estados

La consolidación registra las doce decisiones aprobadas (D-03.1 a D-03.12)
y la definición documental del contrato `catalog.v1` para productos,
variantes, categorías e imágenes. El contrato se apoya en cuatro reglas
estructurales:

1. Los identificadores internos de D1 son la identidad principal; los
   identificadores externos se traducen mediante correspondencias futuras.
2. Google Sheets conserva la autoridad inicial del catálogo conforme a
   D-01; D1 no se declara fuente de verdad ni se ejecuta corte.
3. La importación no modifica inventario (`stock_qty` ni
   `inventory_movements`), no descarga, copia ni elimina imágenes y no
   ejecuta actualizaciones ni eliminaciones automáticas.
4. Lo aprobado documentalmente no equivale a funcionalidad implementada:
   tablas, permisos, endpoints, UI y pruebas quedan pendientes de
   implementación y autorización expresa.

### 0.1 Leyenda de estados

- **[APROBADO]:** decisión aprobada por el usuario y documentada en este
  contrato y en `REGISTRO_DE_DECISIONES.md`.
- **[DEFINICIÓN CONTRACTUAL]:** regla o nombre definido en el contrato
  `catalog.v1`; no implica por sí solo una decisión funcional nueva.
- **[PROPUESTA TÉCNICA PENDIENTE]:** diseño, nombre de campo o parámetro
  técnico que requiere validación; no es una decisión aprobada.
- **[PENDIENTE DE VERIFICACIÓN]:** requiere inspección o evidencia
  autorizada; no puede asumirse como hecho.
- **[PENDIENTE DE DECISIÓN]:** requiere respuesta o aprobación posterior
  del usuario; no se resuelve por inferencia.
- **[PENDIENTE DE IMPLEMENTACIÓN]:** diseño o decisión aprobada que aún no
  existe en código, esquema, RBAC, UI ni pruebas.
- **[IMPLEMENTADO]:** no aplica a importación/exportación de catálogo; no
  existe funcionalidad implementada en este alcance.

### 0.2 Clasificación general

| Asunto | Estado |
| --- | --- |
| Doce decisiones D-03.1 a D-03.12 | **[APROBADO]** documentalmente el 30/12/2026 |
| Política monetaria global A (D-36) y alineación de D-03.6/`catalog.v1` | **[APROBADO]** el 31/12/2026: importes enteros en BOB, sin centavos; `catalog.v1` en tratamiento ALIGN sin excepción monetaria independiente |
| Contrato `catalog.v1` (estructura, CSV, JSON, reglas documentales) | **[DEFINICIÓN CONTRACTUAL]**; los detalles no aprobados se marcan como **[PROPUESTA TÉCNICA PENDIENTE]** |
| Estabilidad real del `id` de Sheets y de `submission_id`; estructura real de la hoja/Apps Script/Drive | **[PENDIENTE DE VERIFICACIÓN]** |
| Tabla concreta de correspondencia de categorías origen → D1 | **[PENDIENTE DE DECISIÓN]** |
| Límites iniciales D-03.11: 5 MB, 1.000 registros por importación, 60 segundos de procesamiento, una importación simultánea por usuario | **[APROBADO]** como límites iniciales, **[PENDIENTE DE VERIFICACIÓN]** técnica de cuotas/capacidad (D-20) |
| Permisos `catalog.import`, `catalog.import.review`, `catalog.import.approve` y `catalog.export` | **[APROBADO]** como códigos; asignación a roles de `catalog.import`, `catalog.import.review` y `catalog.import.approve` **[PENDIENTE DE DEFINICIÓN Y APROBACIÓN]**; `catalog.export`: política conceptual aprobada en F1.2 (`owner` puede exportar; `superadmin`, `admin_general` y `sales_staff` sin permiso por defecto); matriz de F1.2-CATALOG-RBAC-04 como propuesta no aprobada; implementación RBAC **[PENDIENTE DE IMPLEMENTACIÓN]** |
| Importador/exportador, endpoints, UI, tablas de integración, auditoría de importación y pruebas | **[PENDIENTE DE IMPLEMENTACIÓN]**; no autorizados por esta consolidación |
| Imágenes en R2 como destino | **[PENDIENTE DE IMPLEMENTACIÓN]** y sujeto a D-19; R2 no se da por habilitado |
| D-05 (permisos granulares) | **[APROBADO]** Alternativa C en F1.2: RBAC fijo extensible por fases; permisos granulares progresivos; no aprueba matrices ni asignaciones concretas |
| D-16, D-18 y D-29 | Consolidados en F1.2: D-16 recomendación técnica (mantener autenticación interna de E2, sin proveedor externo administrativo); D-18 separación de autoridad técnica y comercial (flujo operativo y acceso de emergencia pendientes); D-29 controles de auditoría consolidados, plazo definitivo sujeto a revisión jurídica y de privacidad |
| D-01 (autoridad inicial de Sheets), D-02 (propagación a tienda), D-19, D-20, D-25 y D-27 | Sin cambios; conservan su estado propio |
| D-30 (topología de entornos y barreras de producción) | **[APROBADO]** documentalmente el 31/12/2026 (Alternativa B: desarrollo y pruebas locales y producción remota única, sin staging remoto); implementación y verificación en producción pendientes, no autorizadas por esta consolidación |

## 1. Objetivo y alcance

**Objetivo:** definir el contrato canónico de intercambio CSV/JSON del
catálogo para importar al CRM y exportar desde el CRM, con campos, tipos,
identificadores, reglas de categorías, productos/variantes, precios,
inventario, imágenes, duplicados, idempotencia, límites, flujos, permisos
y auditoría, de forma coherente con la arquitectura y las decisiones
vigentes.

**Dentro del alcance del contrato:**

- Productos, variantes, categorías e imágenes del catálogo.
- Formato canónico `catalog.v1` en CSV y JSON.
- Correspondencia entre el catálogo de origen observado y el contrato.
- Reglas de validación, duplicados, conflictos, idempotencia y flujos
  documentales de importación y exportación.
- Permisos y auditoría aprobados para estas operaciones.

**Fuera del alcance:**

- Inventario transaccional, movimientos de stock, descuentos o ajustes.
- Pedidos, ventas, pagos, clientes, entregas o contabilidad.
- Sincronización automática con la tienda pública o doble escritura
  Sheets ↔ D1.
- Conexión real con Google Sheets, Drive o Apps Script.
- Migración de datos reales, corte D-01/D-25 o declaración de D1 como
  fuente de verdad.
- Implementación de código, migraciones, tablas, endpoints, UI, permisos
  técnicos, recursos Cloudflare o despliegue.
- Inicio de E4 o de cualquier etapa posterior.

## 2. Sistemas y entidades involucrados

### 2.1 Sistemas existentes y su papel

| Sistema / componente | Estado actual verificado | Papel en el contrato |
| --- | --- | --- |
| Google Sheets (catálogo de origen) | Autoridad inicial del catálogo conforme a D-01. Contenido, columnas efectivas y comportamiento real no verificados en esta tarea; no se conectó. | Origen posible de un archivo o perfil de importación. No se modifica ni se escribe desde el CRM en esta etapa. |
| Tienda pública (`script.js`, CSV publicado) | Lector existente del CSV publicado: exige `id,nombre,categoria,precio,activo`, categorías `niñas`/`niños`/`bebés`, deduplica por primer `id` y tolera precios decimales. Solo lectura; no se modificó. | Consumidor actual del catálogo publicado. El contrato no la modifica ni declara integración implementada (D-02 pendiente). |
| PWA `app/` | Envía a Apps Script un JSON con `nombre, categoria, subcategoria, talla, color, precio, stock, temporada, descripcion, destacado, esNovedad, activo, submission_id, imagenBase64`. Solo lectura; no se modificó. | Antecedente de captura. No se asume que `submission_id` se persista ni que Apps Script asigne un `id` estable. |
| Backend CRM (Cloudflare Worker, `crm/worker/src/catalog.ts`) | Implementa catálogo E3 con permisos `products.read`, `products.write`, `inventory.write`; sin `/api/imports` ni exportación de catálogo. | Destino/servicio futuro del contrato. No se modificó. |
| D1 del CRM | Tablas existentes: `categories`, `products`, `product_variants`, `product_images`, `inventory_movements`, `audit_logs`, entre otras del CRM. | Destino de importación y origen de exportación cuando se implemente y autorice. No se consultó ni modificó D1 en esta tarea. |
| R2 | Destino previsto para imágenes según D-19 y arquitectura objetivo; no se asume habilitado en producción. E3 usó R2 local en pruebas. | Almacenamiento futuro de imágenes; no se descarga ni transfiere nada a R2 desde el contrato. |
| Cloudflare Workers/D1 (límites) | Límites y cuotas no verificados (D-20). | Condicionan la validación técnica de los límites iniciales de D-03.11. |

### 2.2 Entidades D1 existentes

| Entidad | Campos reales confirmados | Uso en el contrato |
| --- | --- | --- |
| `categories` | `id`, `code` (UNIQUE), `name`, `active`, `created_at`. Semillas activas: `ropa_seleccionada`, `ropa_nueva`, `peluches`. | Resolver `category_code` por `code`; no se crean ni renombran categorías. |
| `products` | `id` (`prd_...`), `category_id`, `sku` (nullable, único parcial), `name`, `description`, `price_bob` entero, `cost_bob` entero nullable, `status` (`active`/`archived`), `is_demo`, `demo_batch_id`, `created_at`, `updated_at`. | Destino de campos de producto; IDs internos son identidad principal. |
| `product_variants` | `id` (`var_...`), `product_id`, `size_label` nullable, `color` nullable, `variant_code` obligatorio, `stock_qty`, `min_stock`, `active`, `created_at`, `updated_at`; `UNIQUE(product_id, variant_code)`. | Destino de variantes; `stock_qty` no se modifica por importación. |
| `product_images` | `id` (`pim_...`), `product_id`, `file_key`, `url` nullable, `sort_order`, `created_at`. | Destino de URLs de imagen; no se descargan archivos. |
| `inventory_movements` | Libro de movimientos (`variant_id`, `movement_type`, `quantity`, `signed_quantity`, `previous_stock`, `new_stock`, `reason`, referencias, actor, fecha). | **No se escribe** por importación/exportación de catálogo. |
| `audit_logs` | Registro append-only con redacción de secretos (reforzado en E2). | Registro de auditoría futuro; los eventos de importación/exportación aún no existen. |

### 2.3 Entidades y componentes propuestos (NO existen todavía)

Las siguientes entidades son diseño futuro para implementar el contrato;
no deben citarse como existentes ni crearse sin autorización expresa y
migración versionada:

| Entidad / componente propuesto | Propósito | Estado |
| --- | --- | --- |
| `external_id_map` | Traducir `(system, entity_type, external_id)` → ID interno, con unicidad y trazabilidad de observación. | **[PENDIENTE DE IMPLEMENTACIÓN]** |
| `integration_runs` | Cabecera de ejecución: `id`, `idempotency_key`, `source_system`, `schema_version`, `file_sha256`, actor, estado, conteos, fechas. | **[PENDIENTE DE IMPLEMENTACIÓN]** |
| `integration_operations` / staging | Clasificación por fila/entidad, payload normalizado/original sanitizado, operación propuesta/aplicada, errores y cuarentena. | **[PENDIENTE DE IMPLEMENTACIÓN]** |
| `data_conflicts` | Conflictos persistentes y resolución humana. | **[PENDIENTE DE IMPLEMENTACIÓN]** |
| `stock_mirror` | Observación del stock de origen con procedencia y fecha, separada de `stock_qty`. | **[PENDIENTE DE IMPLEMENTACIÓN]**; no existe |
| `catalog.import`, `catalog.import.review`, `catalog.import.approve`, `catalog.export` | Permisos aprobados en D-03.12; asignación concreta a roles pendiente de definición y aprobación. | **[APROBADO]** como códigos; **[PENDIENTE DE DEFINICIÓN/APROBACIÓN DE ROLES]**; **[PENDIENTE DE IMPLEMENTACIÓN]** en RBAC/migración |
| Endpoints de importación/exportación, UI, auditoría de importación | Servicios y pantallas del flujo. | **[PENDIENTE DE IMPLEMENTACIÓN]**; `/api/imports` no existe (404 verificado en E3) |

## 3. Contrato CSV

### 3.1 Reglas generales

- Codificación UTF-8 estricta (BOM opcional al inicio).
- Delimitador coma (`,`); comillas dobles y escape `""` según RFC 4180;
  saltos de línea CRLF o LF.
- Sin archivos comprimidos, sin múltiples archivos por solicitud, sin
  fórmulas ni macros.
- Encabezado exacto, en el orden indicado; todas las columnas deben estar
  presentes y las opcionales pueden ir vacías. No se aceptan columnas
  faltantes, extra, duplicadas ni filas con cantidad de columnas distinta
  al encabezado. Este encabezado es **propuesta de contrato pendiente de
  validación**.
- Metadatos obligatorios de la solicitud/manifiesto: `schema_version`
  (exactamente `catalog.v1`) y `source_system` (de la lista aprobada;
  inicialmente `google_sheets_catalog` y `crm`). Un CSV sin estos
  metadatos se rechaza. No se repiten en cada fila.
- **Una fila CSV por variante** (decisión aprobada). La agrupación de
  filas bajo un producto requiere identificadores externos verificados y
  reglas de consistencia (decisión aprobada D-03.5). Los nombres de campo
  `product_external_id` y `variant_code` son **propuesta de contrato
  pendiente de validación**, no nombres definitivamente aprobados.

### 3.2 Encabezado propuesto (17 columnas) --- **[PROPUESTA TÉCNICA PENDIENTE]**

```text
product_external_id,variant_code,variant_external_id,sku,product_name,description,category_code,price_bob,cost_bob,product_status,size_label,color,variant_active,min_stock,source_stock_qty,image_url,source_updated_at
```

Este encabezado es una propuesta técnica. En particular,
`product_external_id` y `variant_code` no deben citarse como nombres de
campo definitivamente aprobados; su validación y la de los demás nombres
canónicos queda pendiente.

### 3.3 Columnas obligatorias y opcionales

- **Campos mínimos aprobados del origen (D-03.1):** `id`, `nombre`,
  `categoria`, `precio`, `activo`. Deben estar presentes en el origen
  como mínimo.
- **Propuesta de columnas obligatorias del CSV canónico (pendiente de
  validación):** `product_external_id`, `variant_code`, `product_name`,
  `category_code`, `price_bob`, `product_status`. La correspondencia de
  `activo` con `product_status` y de los campos de origen con los nombres
  canónicos no está aprobada.
- **Propuesta de columnas opcionales (pendiente de validación):**
  `variant_external_id`, `sku`, `description`, `cost_bob`, `size_label`,
  `color`, `variant_active`, `min_stock`, `source_stock_qty`, `image_url`,
  `source_updated_at`.
- `variant_active` omitido/vacío → `true` y `min_stock` omitido/vacío →
  `0` son reglas técnicas propuestas, no decisiones aprobadas.
- `image_url` en CSV v1 admite una sola imagen primaria por producto;
  varias imágenes solo se representan en JSON v1 (propuesta técnica).
- `source_stock_qty` es observación del origen, no stock autoritativo; ver
  sección 10.

### 3.4 Ejemplo ilustrativo (no normativo)

El siguiente ejemplo muestra el formato propuesto; la categoría
`ropa_nueva` es ilustrativa y **no** representa una correspondencia
aprobada desde `categoria` de Sheets. Tampoco implica que
`source_updated_at` exista en la hoja real ni que la URL de ejemplo
corresponda a un protocolo aprobado. Los nombres de campo
`product_external_id`, `variant_code` y `product_status` son propuesta
pendiente de validación.

```csv
product_external_id,variant_code,variant_external_id,sku,product_name,description,category_code,price_bob,cost_bob,product_status,size_label,color,variant_active,min_stock,source_stock_qty,image_url,source_updated_at
101,8-ROSA-PASTEL,,,Set verano pastel,Conjunto fresco para niñas,ropa_nueva,180,120,active,8,rosa pastel,true,0,10,https://drive.google.com/uc?export=view&id=ID_DE_LA_IMAGEN,2026-11-02T00:00:00Z
```

### 3.5 Perfil de importación desde la plantilla de Sheets

La plantilla observada tiene 17 columnas:
`id,nombre,categoria,subcategoria,talla,precio,moneda,stock,fecha_ingreso,url_imagen,activo,destacado,es_novedad,descripcion,color,temporada,fecha_publicacion`.
No se usa directamente como encabezado canónico: requiere un **perfil de
mapeo aprobado** que produzca `catalog.v1`. Los nombres de campo
canónicos de la tabla son propuesta técnica pendiente de validación.

Correspondencia preliminar sujeta a las decisiones y verificaciones
indicadas (no es una aprobación de mapeo de categorías ni de estabilidad
de `id`):

| Origen observado | Campo canónico propuesto | Condición / estado |
| --- | --- | --- |
| `id` | `product_external_id` (propuesta pendiente de validación) | Campo mínimo aprobado del origen. **[PENDIENTE DE VERIFICACIÓN]** unicidad, estabilidad e inmutabilidad (D-03.3); no asumir estabilidad. |
| `nombre` | `product_name` (propuesta) | Campo mínimo aprobado del origen; nombre canónico pendiente de validación. |
| `descripcion` | `description` (propuesta) | Opcional; propuesta técnica. |
| `categoria` | `category_code` (propuesta) | Campo mínimo aprobado del origen; **[PENDIENTE DE DECISIÓN]** tabla de correspondencia entre categorías de origen y comerciales; no inventar mapeo. |
| `subcategoria` | sin destino D1 | Conservar en reporte/staging como columna de origen no aplicada (D-03.9); no descartar. |
| `talla` | `size_label` (propuesta) | Normalización `0-3M`→`0-3`, `3-6M`→`3-6`; `6-12M` y `1` no admitidas sin cambio separado (D-03.5). |
| `color` | `color` (propuesta) | Texto <=60 (propuesta técnica). |
| `precio` | `price_bob` (propuesta) | Campo mínimo aprobado del origen. Importe CRM entero en BOB para `catalog.v1` (política monetaria global A, ALIGN; D-03.6/D-36); fraccionarios/símbolos/coma se rechazan o envían a revisión sin redondear ni convertir; no asumir BOB si la moneda de origen no está identificada. |
| `moneda` | sin campo en v1 | No asumir BOB si la moneda de origen no está identificada; no convertir ni redondear automáticamente (D-03.6/D-36). Contradicción con el Plan Maestro 6.4 resuelta el 31/12/2026 a favor de la política A. |
| `stock` | `source_stock_qty` (propuesta) | Solo observación/espejo futuro; nunca modifica `stock_qty` ni movimientos (D-03.7). |
| `url_imagen` | `image_url` (propuesta) | Referencia externa; la importación no descarga, copia ni elimina imágenes; protocolo permitido pendiente de definición técnica; conservar validación de acceso, legitimidad, formato y tamaño (D-03.8). |
| `activo` | `product_status` (propuesta) | Campo mínimo aprobado del origen. Correspondencia exacta con el estado interno del CRM **[PENDIENTE DE DEFINICIÓN]**; no presentar `true`→`active`/`false`→`archived` como aprobado (D-03.9). `variant_active` es propuesta técnica. |
| `destacado` | sin destino D1 | Conservar en reporte/staging como columna no aplicada; no descartar (D-03.9). |
| `es_novedad` | sin destino D1 | Ídem; la PWA envía `esNovedad` (camelCase). |
| `fecha_ingreso` | sin destino D1 | Conservar en reporte/staging; no confundir con `created_at` (D-03.9). |
| `temporada` | sin destino D1 | Conservar en reporte/staging; no descartar (D-03.9). |
| `fecha_publicacion` | sin destino D1 | Conservar en reporte/staging; no confundir con `created_at` ni `source_updated_at` (D-03.9). |

Campos D1 que el origen no trae (`sku`, `cost_bob`, `min_stock`,
`variant_code`, `variant_active`, `product_status` explícito,
`sort_order`) se admiten como opcionales o derivados según reglas; no se
inventan valores de negocio (por ejemplo, costo o SKU no se calculan).
Los nombres de campo canónicos y los valores por defecto propuestos no
constituyen decisiones aprobadas.

## 4. Contrato JSON

### 4.1 Envelope `catalog.v1`

```json
{
  "schema_version": "catalog.v1",
  "source_system": "google_sheets_catalog",
  "exported_at": "2026-12-30T15:00:00Z",
  "categories": [
    { "category_code": "ropa_nueva", "name": "Ropa nueva", "active": true }
  ],
  "products": [
    {
      "product_external_id": "101",
      "sku": "MM-0101",
      "name": "Set verano pastel",
      "description": "Conjunto fresco para niñas",
      "category_code": "ropa_nueva",
      "price_bob": 180,
      "cost_bob": 120,
      "status": "active",
      "source_updated_at": "2026-11-02T00:00:00Z",
      "images": [
        {
          "url": "https://drive.google.com/uc?export=view&id=ID_DE_LA_IMAGEN",
          "sort_order": 0
        }
      ],
      "variants": [
        {
          "variant_external_id": "101-8-rosa",
          "variant_code": "8-ROSA-PASTEL",
          "size_label": "8",
          "color": "rosa pastel",
          "min_stock": 0,
          "active": true,
          "source_stock_qty": 10
        }
      ]
    }
  ]
}
```

Ejemplo ilustrativo: `ropa_nueva` no representa correspondencia aprobada
desde el origen. `source_updated_at` es opcional y es una propuesta
técnica; la propuesta original no lo incluyó en el ejemplo JSON, pero se
documenta como campo opcional de producto para mantener equivalencia con
la columna CSV del mismo nombre. Los nombres `product_external_id`,
`variant_code` y `product_status` son propuesta de contrato pendiente de
validación, no nombres definitivamente aprobados. La URL de ejemplo no
define un protocolo aprobado.

### 4.2 Reglas de validación del envelope --- **[PROPUESTA TÉCNICA PENDIENTE]**

- `schema_version`: obligatorio y exactamente `catalog.v1`; otra versión
  es error estructural.
- `source_system`: obligatorio; pertenece a la lista aprobada de sistemas
  externos (inicialmente `google_sheets_catalog` y `crm`). No se aceptan
  valores arbitrarios sin registro/aprobación.
- `exported_at`: obligatorio en exportación; opcional en importación; si
  existe, ISO-8601 UTC válido.
- `categories`: obligatorio en exportación como referencia; opcional en
  importación y de solo lectura (se valida contra D1, no se aplica).
- `products`: arreglo obligatorio; cada producto debe tener al menos una
  variante; se rechazan propiedades desconocidas
  (`additionalProperties: false`) para evitar campos ignorados en
  silencio.
- `images`: 0..N elementos `{url, sort_order}`; `sort_order` entero >= 0
  (por defecto 0). En CSV v1 solo se admite la imagen primaria.
- Tipos estrictos: números enteros para `price_bob`, `cost_bob`,
  `min_stock`, `source_stock_qty` (no cadenas numéricas); booleanos JSON
  `true`/`false`; cadenas con límites de longitud.
- `exported_at` y `source_updated_at` no se confunden con `created_at` /
  `updated_at` internos de D1.
- La correspondencia de `activo` con el estado interno del CRM y el
  protocolo permitido de las URL de imagen quedan **[PENDIENTES DE
  DEFINICIÓN]**; no se resuelven por esta propuesta.

### 4.3 Equivalencia de nombres CSV ↔ JSON --- **[PROPUESTA TÉCNICA PENDIENTE]**

| CSV | JSON | Observación |
| --- | --- | --- |
| `product_external_id` | `product_external_id` | Nombre propuesto pendiente de validación. |
| `product_name` | `name` | El nombre canónico en tablas es `name`; en CSV se usa `product_name` como propuesta para evitar ambigüedad. |
| `product_status` | `status` | Valores D1 `active`/`archived`; la correspondencia con `activo` está pendiente de definición (D-03.9). |
| `variant_active` | `variants[].active` | Booleano; omitido → `true` es propuesta técnica. |
| `image_url` | `images[0].url` | CSV solo imagen primaria; JSON admite N imágenes con `sort_order` (propuesta técnica). |
| `source_updated_at` | `source_updated_at` | Opcional; nivel producto; propuesta técnica. |
| `variant_code`, `variant_external_id`, `sku`, `description`, `category_code`, `price_bob`, `cost_bob`, `size_label`, `color`, `min_stock`, `source_stock_qty` | Mismos nombres (los de variante dentro de `variants[]`) | Nombres propuestos pendientes de validación; `variant_code` no es nombre definitivamente aprobado. |

## 5. Campos obligatorios y opcionales

### 5.1 Producto

Los nombres de campo canónicos de esta tabla son **propuesta de contrato
pendiente de validación**. D-03.1 aprueba como campos mínimos del origen
`id`, `nombre`, `categoria`, `precio` y `activo`. En particular,
`product_external_id` y `product_status` no son nombres definitivamente
aprobados; la correspondencia de `activo` con el estado interno del CRM
está pendiente de definición.

| Campo canónico propuesto | CSV | Tipo | Oblig. | Validación (propuesta técnica) | Destino D1 | Ejemplo |
| --- | --- | --- | --- | --- | --- | --- |
| `product_external_id` (propuesta pendiente de validación) | `product_external_id` | string | Sí en la propuesta | 1–120 tras `trim`; sin caracteres de control; coincidencia exacta; identificador externo verificado | `external_id_map` (futuro) → `products.id` | `101` |
| `sku` | `sku` | string | No | 1–60 tras `trim` si no está vacío; único entre productos; no se infiere ni se altera por mayúsculas/minúsculas | `products.sku` | `MM-0101` |
| `name` | `product_name` | string | Sí en la propuesta | 1–160; espacios normalizados; no vacío | `products.name` | `Set verano pastel` |
| `description` | `description` | string | No | Máx. 1000; vacío → `NULL`; sin caracteres de control | `products.description` | `Conjunto fresco para niñas` |
| `category_code` | `category_code` | string | Sí en la propuesta | Debe existir y estar activa en `categories.code`; patrón recomendado `^[a-z][a-z0-9_]*$`; no se crea ni renombra categoría | `products.category_id` por `code` | `ropa_nueva` (ilustrativo) |
| `price_bob` | `price_bob` | entero | Sí en la propuesta | Entero >= 0; sin decimales, comas ni símbolos; importe CRM en BOB para `catalog.v1`; no redondear ni convertir; no asumir BOB si la moneda de origen no está identificada | `products.price_bob` | `180` |
| `cost_bob` | `cost_bob` | entero o vacío | No | Entero >= 0; vacío → `NULL`; no inferir el costo a partir del precio de venta | `products.cost_bob` | `120` |
| `status` | `product_status` | enum | Sí en la propuesta | Valores D1 `active`/`archived`; la correspondencia con `activo` está **[PENDIENTE DE DEFINICIÓN]**; no se infiere por ausencia | `products.status` | `active` |
| `images` / `image_url` | `image_url` | lista / string | No | Referencia externa; protocolo permitido **[PENDIENTE DE DEFINICIÓN TÉCNICA]**; conservar validación de acceso, legitimidad, formato y tamaño; JSON 0..N con `sort_order`; CSV solo primaria (propuesta) | `product_images.url`, `file_key` sintético, `sort_order` | `https://drive.google.com/...` |
| `source_updated_at` | `source_updated_at` | string ISO-8601 UTC | No | Fecha válida si se informa; propuesta técnica; no confundir con `created_at`/`updated_at` | staging/observación; no es columna D1 | `2026-11-02T00:00:00Z` |

Reglas de producto:

- Todo producto debe tener **al menos una variante** en el archivo. D1
  admite productos sin variantes, pero el contrato `catalog.v1` no los
  admite.
- Los campos de producto repetidos en filas de variantes deben ser
  idénticos; una diferencia es error estructural.
- `is_demo`, `demo_batch_id`, `created_at`, `updated_at`, `category_id`
  interno e IDs internos no se importan ni exportan como campos de
  negocio.

### 5.2 Variante

Los nombres de campo de esta tabla son **propuesta de contrato pendiente
de validación**; `variant_code` no es un nombre de campo definitivamente
aprobado.

| Campo canónico propuesto | CSV | Tipo | Oblig. | Validación (propuesta técnica) | Destino D1 | Ejemplo |
| --- | --- | --- | --- | --- | --- | --- |
| `variant_code` (propuesta pendiente de validación) | `variant_code` | string | Sí en la propuesta | 1–60; mayúsculas; único dentro del producto; sin caracteres de control | `product_variants.variant_code` | `8-ROSA-PASTEL` |
| `variant_external_id` | `variant_external_id` | string | No | 1–120 tras `trim`; único por sistema/entidad si existe | `external_id_map` (futuro) → `product_variants.id` | `101-8-rosa` |
| `size_label` | `size_label` | string o vacío | No | Ropa: `2,3,4,5,6,7,8,10,12,14,16,0-3,3-6,6-9,9-12,12-18`; `peluches`: texto libre <=60; vacío → `NULL` | `product_variants.size_label` | `8` |
| `color` | `color` | string o vacío | No | Máx. 60; vacío → `NULL` | `product_variants.color` | `rosa pastel` |
| `min_stock` | `min_stock` | entero | No | Entero >= 0; vacío u omitido → `0` | `product_variants.min_stock` | `1` |
| `active` | `variant_active` | booleano | No | `true`/`false` (o `1`/`0`); omitido → `true` (propuesta) | `product_variants.active` | `true` |
| `source_stock_qty` | `source_stock_qty` | entero o vacío | No | Entero >= 0; observación del origen, no stock autoritativo | `stock_mirror` futuro (no existe) o reporte | `10` |

Reglas de variante:

- La agrupación de filas bajo un producto requiere identificadores
  externos verificados y reglas de consistencia (D-03.5). La propuesta
  técnica usa `variant_code` como clave de variante dentro del producto;
  ese nombre de campo y su regla están pendientes de validación. Dos
  variantes del mismo producto no pueden compartir la clave propuesta.
- No se importa `product_id` desde archivos; la relación se establece por
  el identificador externo de producto propuesto y, en JSON, por
  anidamiento.
- `size_label`/`color` pueden cambiar solo mediante actualización
  confirmada; no se regenera silenciosamente la clave de variante
  propuesta. Cambiarla exige actualización explícita.
- No se crean ni modifican movimientos de inventario ni `stock_qty`.

### 5.3 Categoría (referencia)

Los nombres de campo de esta tabla (`category_code`, `name`, `active`) son
propuesta de contrato pendiente de validación. La regla aprobada es que la
importación solo referencia una categoría existente y activa de D1 y no
crea, renombra ni cambia categorías.

| Campo | Tipo | Oblig. | Validación / relación |
| --- | --- | --- | --- |
| `category_code` | string | Sí en producto | Debe existir y estar activa en `categories.code`. Única referencia aceptada; no se acepta `category_id` interno en archivos. |
| `name` | string | Solo exportación | Nombre visible; en importación es informativo y debe coincidir con D1 si se incluye; no se actualiza. |
| `active` | booleano | Solo exportación | Estado de la categoría; una categoría inactiva no puede referenciarse en filas importables. |

### 5.4 Metadatos

- `schema_version`: obligatorio (`catalog.v1`).
- `source_system`: obligatorio (lista aprobada; inicialmente
  `google_sheets_catalog` y `crm`).
- `exported_at`: obligatorio en exportación, opcional en importación.
- `Idempotency-Key`: obligatoria en la confirmación de ejecución (D-03.11).

## 6. Identificadores y correspondencias

### 6.1 Principio [APROBADO]

- Los IDs internos D1 (`products.id` `prd_`, `product_variants.id` `var_`,
  `product_images.id` `pim_`) son la **identidad principal/de dominio** y
  no se reemplazan por IDs externos.
- Los IDs externos se traducen mediante una tabla futura
  `external_id_map(system, entity_type, external_id, internal_id, ...)`
  con restricción única `(system, entity_type, external_id)`; la
  trazabilidad detallada (primera/última observación, hash, fecha de
  origen) es propuesta técnica. Esta tabla **no existe**; es
  **[PENDIENTE DE IMPLEMENTACIÓN]**.
- `source_system` es el namespace de los IDs externos. Sin namespace, dos
  orígenes con el mismo `id` colisionarían.

### 6.2 Rol de cada identificador

| Identificador | Dónde existe | Estabilidad / alcance | Uso en el contrato |
| --- | --- | --- | --- |
| ID interno D1 (`prd_`, `var_`, `pim_`) | D1 | Generado por el CRM; único | Identidad principal y FKs internas (aprobado). No se acepta desde archivos salvo restauración/reimportación controlada con `source_system=crm`, validando existencia y tipo (propuesta técnica). |
| `product_external_id` (propuesta pendiente de validación) | Origen Sheets (`id`) o CRM (`prd_...` al exportar con `source_system=crm`) | Depende del sistema; en Sheets no verificado | Nombre propuesto para la clave de coincidencia exacta de productos; no es nombre definitivamente aprobado. |
| `variant_external_id` (propuesta pendiente de validación) | Opcional; no está en la plantilla | Desconocida en Sheets; en CRM sería `var_...` | Nombre propuesto para coincidencia de variante si el origen la aporta; no se inventa. |
| `sku` | D1 opcional, único parcial; ausente en plantilla/PWA | Captura manual; puede estar vacío o cambiar | Identificador comercial secundario; nunca universal. Un choque con ID externo es conflicto (propuesta de clasificación). |
| `variant_code` (nombre propuesto pendiente de validación) | En D1 existe `product_variants.variant_code` como columna interna; ausente en plantilla | La clave externa de variante está pendiente de validación; no es nombre definitivamente aprobado | No presentarlo como identificador aprobado del contrato; la agrupación de filas bajo un producto requiere identificadores externos verificados y reglas de consistencia (D-03.5). |
| `source_system` | Metadato del contrato (propuesta) | Lista aprobada de sistemas | Namespace propuesto de IDs externos. |

### 6.3 Reglas de reconocimiento y vinculación

1. **Aprobado:** no asociar automáticamente por similitud. La coincidencia
   exacta por identificador externo verificado y su namespace es la
   propuesta técnica de reconocimiento; no se usan nombres, descripciones
   ni similitudes para vincular.
2. Si no hay coincidencia por ID externo pero un `sku` no vacío coincide
   con un producto existente, se clasifica como **conflicto de
   identificador** y se pone en cuarentena; no se vincula ni sobrescribe
   (propuesta de clasificación).
3. Si el ID externo apunta al producto A y el `sku` pertenece al producto
   B, es conflicto duro: no se modifica ninguno (propuesta).
4. Si un producto se crea por importación, la correspondencia en
   `external_id_map` (mecanismo futuro aprobado) se registra en la misma
   operación atómica (propuesta técnica). El identificador externo de
   producto debe ser verificado; su nombre de campo `product_external_id`
   es propuesta pendiente de validación.
5. Los IDs internos nunca se aceptan como identificador externo salvo
   `source_system=crm` en restauración/reimportación controlada
   (propuesta técnica).
6. La clave de variante propuesta (`variant_code`) requiere validación;
   si el origen no la trae, el perfil debe definir una generación
   determinista aprobada. Se propuso `UNICA` para una sola variante o
   código explícito en el archivo; no se deriva en silencio de atributos
   que luego cambian. Ninguna de estas opciones es decisión aprobada.
7. Un ID externo repetido para productos distintos o dos variantes con la
   misma clave propuesta dentro de un producto se rechazan en validación
   estructural o de fila (propuesta técnica).

### 6.4 Estabilidad del `id` de Sheets y de `submission_id` [PENDIENTE DE VERIFICACIÓN]

No se asume que el `id` de la hoja ni `submission_id` sean únicos,
estables, inmutables o no reutilizados. Antes de aprobar actualizaciones
desde Sheets debe confirmarse en inspección autorizada:

- que `id` es único en toda la hoja y no se reutiliza al eliminar/archivar
  filas;
- que no cambia al editar otros campos;
- cómo lo asigna Apps Script;
- si `submission_id` se persiste, con qué unicidad y propósito.

Mientras eso no se confirme, el perfil de Sheets **no puede aprobarse para
actualizaciones**: solo podría usarse en una primera carga en modo
creación con revisión humana y sin actualizaciones automáticas, o debe
acordarse otro identificador estable. La ausencia de verificación no
resuelve por sí sola el mapeo de categorías ni los demás pendientes.

## 7. Productos y variantes

- **Modelo:** D1 separa producto (`products`) y variantes
  (`product_variants`); el origen es una fila plana con talla/color/stock.
- **Representación:** **una fila CSV por variante** (aprobado); JSON con
  producto y arreglo `variants[]` (propuesta). La agrupación de filas bajo
  un producto requiere identificadores externos verificados y reglas de
  consistencia (aprobado D-03.5). El nombre `product_external_id` es
  propuesta de contrato pendiente de validación.
- **Integridad de grupo:** al menos una variante por producto; todos los
  campos de producto idénticos en sus filas; clave de variante única
  dentro del producto según la regla propuesta (`variant_code` es nombre
  propuesto pendiente de validación); `variant_external_id` único por
  sistema/entidad si existe (propuesta).
- **Tallas:** lista canónica D1 para ropa y texto libre <=60 para
  `peluches`. Normalización aprobada: `0-3M`→`0-3`, `3-6M`→`3-6`. Las
  tallas `6-12M` y `1` (presentes en el origen/PWA) **no** se admiten hoy:
  ampliarlas exigiría modificar la lista D1 y la validación de
  `catalog.ts`, cambio de código separado **[PENDIENTE DE DECISIÓN]** y
  **[PENDIENTE DE IMPLEMENTACIÓN]**; no se incluye en esta consolidación.
- **Atributos:** talla/color pueden actualizarse solo con confirmación
  explícita; la clave de variante propuesta no se regenera
  automáticamente.
- **Relación:** no se importa `product_id` del archivo; se usa
  identificador externo verificado/anidamiento y, en el futuro,
  `external_id_map`.
- **Sin inventario:** la importación no altera `stock_qty` ni crea
  movimientos (ver sección 10).

## 8. Categorías

- **Contrato:** `category_code` debe existir y estar activa en
  `categories.code`; no se acepta `category_id` interno en archivos.
- **Sin altas/cambios por importación:** la importación v1 no crea,
  renombra, activa ni desactiva categorías. Cualquier alta o cambio exige
  flujo administrativo y migración aprobados por separado.
- **JSON/CSV:** en exportación JSON `categories` es obligatorio como
  referencia; en importación JSON es opcional y de solo lectura; en CSV
  las categorías viajan en `category_code` de cada fila.
- **Correspondencia origen → D1 [PENDIENTE DE DECISIÓN]:** el origen
  observado usa `niñas`, `niños`, `bebés` (segmentos demográficos) y
  `subcategoria`/`temporada`; D1 usa `ropa_seleccionada`, `ropa_nueva` y
  `peluches` (líneas de producto). **No existe equivalencia aprobada y no
  se inventa.** Se requiere una tabla explícita aprobada por el negocio
  para el perfil de Sheets (posible `category_mapping` revisable). El
  valor `peluches` no aparece en la plantilla observada; qué hacer con
  productos de peluches del origen es parte de esa definición.
- **Campos de origen adicionales:** `subcategoria` y `temporada` no se
  convierten en categorías D1 ni se descartan; se conservan como columnas
  de origen no aplicadas en reporte/staging (sección 12).

## 9. Precios, costos y moneda

- **Política monetaria global A [APROBADO]:** aprobada por el propietario
  el 31/12/2026 (D-36). MÍO MÍO CRM utiliza importes enteros expresados en
  bolivianos (BOB), sin centavos en su modelo monetario. El alcance
  monetario actual es solo BOB; no se admite multimoneda ni conversión
  automática ni una escala monetaria alternativa.
- **Tratamiento de `catalog.v1`: ALIGN [APROBADO]:** el contrato se alinea
  a la política global A sin excepción monetaria independiente. Los
  importes del CRM se expresan como enteros en BOB para este contrato.
  No se redondea ni convierte automáticamente. No se asume BOB si la
  moneda de origen no está identificada. `cost_bob` puede ser `NULL`; no
  se infiere el costo a partir del precio de venta y se mantiene la
  separación entre precio y costo.
- **Precios y costos del negocio:** son conceptos independientes y se
  expresan en importes enteros BOB. Los precios y costos fraccionarios se
  rechazan y se envían a revisión; no se permite redondeo automático.
- **Validación y archivos ambiguos:** sin decimales, comas, símbolos ni
  otras monedas. Todo valor con decimales, coma, símbolo o moneda distinta
  de BOB se rechaza en cuarentena o se envía a revisión, con error de
  valor/moneda no soportada, conservando el valor original sanitizado en
  el reporte. Si la moneda de origen no está identificada, no se asume BOB
  y el registro no se aplica. Los importes ambiguos, fraccionarios o con
  moneda no identificada no se convierten ni redondean automáticamente.
- **Cupones, descuentos y premios [política global]:** los importes fijos
  se expresan en enteros BOB. Un descuento porcentual no queda aprobado
  como regla general; cualquier mecanismo porcentual futuro requiere
  decisión independiente. Esta confirmación es de alcance global y no
  amplía el alcance de este contrato de catálogo.
- **Reservas [política global]:** se conserva el anticipo mínimo del 60 %
  y la vigencia de 24 horas; el anticipo se redondea hacia arriba al
  siguiente boliviano entero, equivalente a `Math.ceil(total * 60 / 100)`.
  Esta confirmación es de alcance global y no modifica otras condiciones
  comerciales ni el alcance de este contrato de catálogo.
- **Resolución documental [RESUELTA]:** el Plan Maestro V1.4.1, sección
  6.4, establecía importes enteros en unidad menor con código de moneda
  explícito como propuesta consolidada pendiente de aprobación. Esa
  redacción quedó desplazada en representación monetaria por la política
  global A (D-36) el 31/12/2026; la sección 6.4 del Plan refleja la
  política vigente y conserva la trazabilidad de la propuesta anterior,
  cuyas versiones históricas permanecen intactas. No se modifica D1, API,
  ventas, UI ni migraciones; no se requiere migración a unidad menor.
- **Costo:** no se calcula ni se infiere si falta; `cost_bob` vacío →
  `NULL`. El margen calculado por el CRM no forma parte del contrato.
- **Origen:** `precio` decimal de la plantilla/PWA no se convierte
  implícitamente; se rechaza en cuarentena o se envía a revisión sin
  redondearlo, conforme a la política A y a D-03.6.

## 10. Inventario

- **Prohibición de escritura [APROBADO]:** la importación **no** actualiza
  `product_variants.stock_qty` ni inserta/actualiza
  `inventory_movements`; la exportación no modifica inventario. No se
  permite crear movimientos `IN`/ajustes desde este contrato.
- **Stock de origen [APROBADO]:** la observación de stock de origen
  (campo propuesto `source_stock_qty`, entero >= 0, opcional) constituye
  solo observación/espejo con procedencia (`source_system`, `run_id`,
  fecha, valor original). No es stock autoritativo ni vendible.
- **Espejo futuro:** `stock_mirror` no existe. Su creación requiere
  migración aprobada y **[PENDIENTE DE IMPLEMENTACIÓN]**. Mientras no
  exista tabla/migración aprobada, el valor se reporta y no se persiste.
- **Dependencias:** D-01 (autoridad inicial de Sheets), D-07 (momento de
  descuento de stock pendiente), D-09 (stock negativo como política),
  D-25 (corte) y E5 (inventario) no se resuelven aquí. No se inicia E5 ni
  se modifica inventario.

## 11. Imágenes

- **Referencia externa [APROBADO]:** `url_imagen` es una referencia
  externa. La importación **no descarga, copia ni elimina imágenes**
  (incluido cualquier traslado Drive→R2).
- **Protocolo [PENDIENTE DE DEFINICIÓN TÉCNICA]:** no se documenta HTTPS
  como restricción aprobada por el usuario. El protocolo permitido, la
  longitud máxima de la URL y la representación CSV/JSON quedan como
  definición técnica pendiente si no existe evidencia suficiente para
  cerrarlos. La API actual de catálogo acepta `http(s)`; no se modifica
  código en esta tarea.
- **Validación [APROBADO como requisito]:** debe conservarse la validación
  de acceso, legitimidad, formato y tamaño de la imagen. Una referencia
  inválida deja la entidad en cuarentena; no se crea ni actualiza esa
  entidad.
- **Representación [PROPUESTA TÉCNICA PENDIENTE]:** CSV v1 una imagen
  primaria (`image_url`); JSON v1 0..N imágenes `{url, sort_order}` con
  `sort_order` entero >= 0. Esta representación no es una decisión
  aprobada mientras no se valide.
- **Almacenamiento [PENDIENTE DE IMPLEMENTACIÓN]:** cuando se implemente,
  se registrará la URL y un `file_key` sintético con procedencia
  (`external/...`) en `product_images`, sin descargar ni transferir
  archivos automáticamente.
- **R2:** es el destino previsto para imágenes según D-19, no una
  integración implementada ni habilitada por este contrato. La conversión
  Drive→R2 queda sujeta a D-19 y a decisión separada de política de
  imágenes; no se asume disponibilidad pública de las URLs reales.
- **Sin borrado [APROBADO]:** las imágenes existentes no se eliminan por
  ausencia en el archivo. No se sincroniza ni borra nada en Drive.

## 12. Fechas y campos sin destino

- **`activo` [APROBADO como campo mínimo del origen]:** `activo` permanece
  entre los campos mínimos del origen (`id`, `nombre`, `categoria`,
  `precio`, `activo`). Su correspondencia exacta con el estado interno del
  CRM está **[PENDIENTE DE DEFINICIÓN]**: no se presenta
  `activo=true`→`active` ni `activo=false`→`archived` como aprobado. D1
  admite hoy `active`/`archived`; `variant_active` es una propuesta
  técnica pendiente de validación.
- **Campos sin destino D1 [APROBADO]:** `subcategoria`, `temporada`,
  `destacado`, `es_novedad`, `fecha_ingreso` y `fecha_publicacion` no
  tienen columna D1. **No se descartan**: se conservan en el
  reporte/staging de la importación como columnas de origen no aplicadas,
  con su valor original sanitizado y procedencia.
- **Sin extensión de esquema:** convertirlos en campos de negocio D1
  exigiría migración, API y UI nuevas, decisión separada y autorización
  expresa **[PENDIENTE DE DECISIÓN / IMPLEMENTACIÓN]**. Hasta entonces no
  se aplican a `products` ni se inventan equivalencias.
- **`moneda`:** se rige por D-03.6 y la política monetaria global A
  (D-36) (sección 9); no se asume BOB si la moneda de origen no está
  identificada y un valor distinto de BOB se rechaza en cuarentena, sin
  descartarse en silencio.
- **`source_updated_at` [PROPUESTA TÉCNICA PENDIENTE]:** campo opcional
  propuesto. Si no viene informado, no se aplican actualizaciones
  automáticas. No confundir `fecha_ingreso`/`fecha_publicacion` con
  `created_at`/`updated_at` internos ni con `source_updated_at`.
- **Fechas internas:** `created_at`, `updated_at`, `is_demo` y
  `demo_batch_id` no se importan ni exportan como campos de negocio.

## 13. Duplicados y conflictos

### 13.1 Alternativas evaluadas [APROBADO: actualización solo con confirmación explícita]

| Alternativa | Consecuencia | Valoración |
| --- | --- | --- |
| A. Rechazar el registro | Seguro; puede bloquear la carga si el duplicado es inocuo; exige corregir y repetir. | Recomendada para conflictos duros y duplicados estructurales. |
| B. Omitir el registro | Fácil; puede ocultar cambios esperados y dejar el catálogo desactualizado. | Solo como "sin cambios" cuando el contenido es idéntico; no para conflictos. |
| C. Actualizar automáticamente | Riesgo de pérdida de datos, "última escritura gana", datos viejos y cambios de precio no autorizados. | **No permitida** en v1. |
| D. Actualizar solo tras confirmación explícita | Vista previa con diferencias; control y trazabilidad; paso adicional y auditoría. | **Aprobada**. |

La opción D coincide con lo aprobado: vista previa de datos actuales y
previstos, confirmación antes de actualizar y prohibición de
sobrescritura automática. La estrategia predeterminada concreta y los
nombres de clasificación son propuesta técnica pendiente de validación.

### 13.2 Principios aprobados (D-03.10) y propuesta técnica de clasificación

**Aprobado:**

1. Clasificación de registros y de duplicados/conflictos.
2. Vista previa de datos actuales y previstos.
3. Confirmación antes de actualizar; no sobrescribir automáticamente.
4. No eliminar por ausencia.
5. Idempotencia, atomicidad y controles de concurrencia.
6. Auditoría de quién autoriza y ejecuta.

**Propuesta técnica pendiente de validación (no aprobada):** la estrategia
predeterminada `create_only`, `unchanged`, `update_candidate`,
`upsert_with_confirmation`, `stale`, hash normalizado, SKU en conflicto
con ID externo, reglas de "última escritura gana" y cuarentena visible
son criterios técnicos propuestos para implementar los principios
anteriores. No constituyen decisiones aprobadas por D-03.10. En
particular, no se presenta `create_only` como decisión aprobada.

### 13.3 Matriz de casos [PROPUESTA TÉCNICA PENDIENTE]

Las clasificaciones, acciones y reglas de confirmación de esta matriz son
propuesta técnica pendiente de validación; no son decisiones aprobadas.
Los principios aprobados de D-03.10 son los de la sección 13.2.

| Caso | Clasificación | Acción | ¿Confirmación? |
| --- | --- | --- | --- |
| ID externo nuevo, datos válidos, sin SKU coincidente | `create` | Crear producto + variantes + mapa externo en lote atómico | La confirmación de la importación; la vista previa siempre se muestra |
| ID externo existente, contenido normalizado idéntico | `unchanged` | No escribir | No |
| ID externo existente, contenido distinto (precio/costo/estado/etc.) | `update_candidate` | Propuesta con diff antes/después | **Sí, explícita** |
| ID externo nuevo y SKU coincide con producto existente | `conflict_identifier` | Cuarentena; no crear ni vincular automáticamente | Corregir archivo o resolución manual aprobada |
| ID externo de producto A y SKU de producto B | `conflict_identifier` | Cuarentena | No aplicar |
| Dos filas con mismo `product_external_id` y campos de producto distintos | `invalid_group` | Error estructural del archivo | Corregir archivo |
| Dos filas con mismo `(product_external_id, variant_code)` | `invalid_duplicate` | Error estructural (no elegir fila al azar) | Corregir archivo |
| Talla no permitida para categoría / categoría inexistente o inactiva | `invalid` | Cuarentena de fila o grupo; no aplicar | Corregir archivo |
| `source_updated_at` más antiguo que el último aplicado | `stale` | No aplicar; reportar | Solo autorización explícita de sobrescritura si se aprueba |
| Producto existente `archived` y archivo `active` (o viceversa) | `update_candidate` | Mostrar cambio de estado | Sí |
| Producto/variante existente que no aparece en el archivo | `not_listed` | No tocar | No aplica (no es borrado) |
| URL de imagen inválida | `invalid` | Cuarentena; no crear/actualizar la entidad | Corregir archivo |
| Encabezado faltante/extra/duplicado o JSON con propiedad desconocida | `invalid_structure` | Rechazar archivo completo antes de vista previa | Corregir archivo |

### 13.4 Riesgos y límites de la política

- Un operador podría confirmar actualizaciones masivas sin revisar el
  diff; se mitiga con conteos claros, confirmación separada para
  actualizaciones y auditoría del resumen aprobado.
- Bloquear duplicados estructurales exige corrección manual, pero evita
  elegir arbitrariamente qué fila gana.
- La ausencia de `source_updated_at` en la plantilla puede impedir
  detectar datos viejos; por eso las actualizaciones sin timestamp exigen
  confirmación explícita. Si se adopta importación periódica desde Sheets,
  debe definirse un timestamp fiable o snapshot con control de versión.
- La cuarentena con valores originales puede contener datos comerciales;
  su acceso, retención y minimización quedan sujetos a D-29 y a los
  permisos de importación.

## 14. Idempotencia y concurrencia

Este apartado describe los **requisitos aprobados de idempotencia,
atomicidad y concurrencia** (D-03.10) y la **propuesta técnica de
implementación** conforme a D-03.11, regla 082 y VT-11. **Nada de esto
está implementado**; no existen `integration_runs`,
`integration_operations`, `external_id_map` ni endpoints.

- **Idempotencia de ejecución:** restricción única en
  `integration_runs.idempotency_key` (tabla futura). El mismo
  `confirmation_token`/clave no puede ejecutar dos veces. Un reintento
  tras éxito o timeout devuelve el resultado guardado. Reutilizar la
  clave con otro archivo/hash produce conflicto (409 propuesto).
- **Idempotencia de entidades:** la correspondencia externa única y las
  claves de operación impiden insertar dos veces el mismo producto o
  variante aunque el archivo se repita; el mismo CSV dos veces debe dar
  `unchanged` y cero escrituras de catálogo (VT-11).
- **Concurrencia:** si un producto o variante cambia entre la vista previa
  y la confirmación, la ejecución debe abortar sin efectos. La
  implementación futura debe usar controles optimistas (por ejemplo
  `updated_at`/hash esperado) y verificar filas afectadas, porque en D1
  un `UPDATE` que afecta cero filas no lanza error por sí solo; se
  recomienda `RETURNING`/condiciones/triggers y pruebas de concurrencia.
- **Atomicidad:** un solo `DB.batch` por ejecución confirmada para que un
  error SQL revierta todo el lote. Si el volumen futuro exige varios
  lotes, debe existir un libro de operaciones idempotentes con punto de
  control y estados explícitos; nunca escritura parcial silenciosa. El
  límite de filas/tamaño de v1 se fija para caber en un lote controlado.
- **Fallo o caída:** si el Worker cae antes del commit, no hay cambios de
  catálogo; la ejecución queda en estado previo y puede reintentarse con
  la misma clave. Si cae después del commit pero antes de responder, el
  reintento recupera el estado `completed` persistido. No se declara
  éxito sin verificar el estado (regla 081).
- **Estados propuestos de ejecución:** `previewed`, `confirmed/applying`,
  `completed`, `completed_with_rejections`, `failed`, `cancelled`,
  `expired`. Las filas en cuarentena y el reporte se conservan según
  retención aprobada (D-29).
- **Recuperación:** la restauración de datos es un procedimiento aparte
  con backup y autorización (D-25/D-30); nunca se asume que revertir
  código revierte D1.

## 15. Validaciones y límites

### 15.1 Límites iniciales aprobados [APROBADO sujeto a validación técnica]

Los límites aprobados en D-03.11 son **exclusivamente** los siguientes y
quedan **[PENDIENTE DE VERIFICACIÓN]** técnica de cuotas/capacidad de
Workers/D1/Cloudflare (D-20); no se fijan como definitivos hasta medirlos:

| Límite inicial aprobado | Valor |
| --- | --- |
| Tamaño máximo de archivo | 5 MB |
| Máximo de registros por importación | 1.000 |
| Tiempo máximo de procesamiento | 60 segundos |
| Importaciones simultáneas por usuario | Una |

Las reglas de formato asociadas a D-03.11 son CSV RFC 4180 y JSON UTF-8,
sin compresión ni multicarga, con metadatos `schema_version=catalog.v1` y
`source_system` aprobado, y `Idempotency-Key` obligatoria en la
confirmación.

### 15.2 Parámetros técnicos propuestos pendientes de evaluación [NO APROBADOS]

Los siguientes valores son **propuesta técnica pendiente de evaluación**;
no son límites aprobados y no deben citarse como decisiones de D-03.11:

- 10.000 filas o variantes.
- 5.000 productos.
- 64 columnas.
- Profundidad JSON de 6.
- Paginación de vista previa de 100–200 filas.
- Longitudes máximas de campos (por ejemplo 120/160/1000/60) y demás
  parámetros de validación que no consten expresamente en D-03.11.

### 15.3 Reglas de validación

- Validación estructural previa: encabezado exacto, columnas, filas,
  tipos JSON, propiedades desconocidas y tamaño; si falla se rechaza el
  archivo completo sin vista previa ni escritura.
- Validación de campos y relaciones: longitudes propuestas según la
  sección 15.2, enteros, booleanos, enums, referencias de imagen con
  protocolo pendiente de definición técnica, timestamps ISO-8601,
  categoría existente/activa, talla permitida, coherencia de grupo, al
  menos una variante e identificador de variante según la propuesta
  pendiente de validación.
- El 100 % de las filas debe tener clasificación; errores con código
  estable propuesto: `invalid_structure`, `invalid_value`,
  `missing_required`, `unknown_category`, `invalid_size`,
  `duplicate_key`, `invalid_group`, `conflict_identifier`,
  `stale_source`, `unchanged`.
- No se aceptan archivos comprimidos, múltiples archivos por solicitud,
  fórmulas ni macros; el nombre de archivo se sanea y no se usa como ruta.
- `Idempotency-Key` obligatoria en la confirmación.
- La retención de staging/reportes queda sujeta a D-29.

## 16. Flujo de importación

Diseño de referencia conforme a regla 066 y decisiones aprobadas
(D-03.10 a D-03.12). **No existe implementación**: ni endpoints, ni UI, ni
tablas, ni permisos técnicos. La secuencia, los nombres de eventos,
estados, tokens, claves y clasificaciones concretas son **propuesta
técnica pendiente** **[PENDIENTE DE IMPLEMENTACIÓN]**; los principios
aprobados son los de las secciones 13.2 y 18.1.

1. **Permiso y selección del archivo.**
   - Exigir sesión administrativa válida con MFA cuando corresponda y el
     permiso aprobado que corresponda a la etapa (`catalog.import` como
     código aprobado; asignación de roles pendiente de definición y
     aprobación; implementación en RBAC pendiente). Sin permiso: 403 y
     auditoría `authz.denied`.
   - Aceptar CSV (`text/csv`) o JSON (`application/json`) UTF-8, hasta
     5 MB y máximo 1.000 registros por importación; tiempo máximo de
     procesamiento de 60 segundos y una importación simultánea por
     usuario. Validar tamaño/cantidad antes de procesar. Identificar el
     archivo por `sha256` y metadatos `schema_version` (`catalog.v1`) y
     `source_system` aprobado.
   - Rechazar comprimidos, múltiples archivos por solicitud, fórmulas y
     macros; sanear el nombre de archivo sin usarlo como ruta.
   - Auditar la carga como operación sensible sin guardar el archivo
     completo en logs.

2. **Validación estructural.**
   - CSV: UTF-8 estricto (BOM opcional), coma, comillas RFC 4180,
     encabezado exacto, sin columnas faltantes/extra/duplicadas ni filas
     con columnas distintas.
   - JSON: envelope `catalog.v1`, propiedades permitidas, tipos
     estrictos y tamaños/estructura validados, sin propiedades
     desconocidas.
   - Si falla, rechazar el archivo completo; no crear vista previa ni
     escribir catálogo.

3. **Validación de campos y relaciones.**
   - Validar cada campo según secciones 5 a 12 (longitudes propuestas
     pendientes de evaluación, enteros, booleanos, enums, referencia de
     imagen con protocolo pendiente de definición técnica, timestamps
     ISO-8601, categoría/talla).
   - Validar coherencia de grupo: campos de producto idénticos por
     identificador externo de producto (nombre propuesto), al menos una
     variante e identificador de variante según la propuesta pendiente
     de validación.
   - Categorías existentes y activas; no se crean categorías.
   - Ninguna escritura en tablas de catálogo.

4. **Detección de duplicados y conflictos [propuesta técnica].**
   - Claves propuestas: producto `(source_system, product_external_id)`;
     variante `(producto, variant_code)` y, si existe,
     `variant_external_id` (nombres de campo pendientes de validación).
   - Comparar contra `external_id_map` (futuro), `products.sku` y último
     estado aplicado de esa fuente; clasificar `create`, `unchanged`,
     `update_candidate`, `stale`, `invalid`, `conflict`, `not_listed`
     (clasificaciones propuestas, no aprobadas).
   - Detectar conflictos ID externo vs SKU, SKU duplicado en archivo o
     contra D1, variantes repetidas y cambios de estado/precio.
   - Aplicar D-03.3: si el perfil de Sheets no tiene estabilidad de `id`
     verificada, no habilitar actualizaciones; solo creación inicial con
     revisión humana.

5. **Vista previa (sin efectos sobre catálogo).**
   - Crear registro de ejecución en estado `previewed` (tablas futuras
     `integration_runs`/`integration_operations` o staging), con `run_id`,
     hash, metadatos, actor, fecha, conteos y clasificación paginada.
   - Mostrar por entidad: acción propuesta, diferencias antes/después,
     errores y advertencias; valores originales sanitizados.
   - La vista previa no modifica `products`, `product_variants`,
     `product_images`, `inventory_movements` ni `external_id_map`.
   - `confirmation_token` ligado a `run_id` + hash + metadatos + resumen
     de conteos + actor; si el archivo o los datos cambian, la
     confirmación falla con conflicto (409) y exige nueva vista previa.
   - Caducidad propuesta: 24 horas o hasta que cambie el estado
     relevante; una vista previa caducada no se confirma.

6. **Informe de errores.**
   - Reporte descargable CSV/JSON con número de fila, identificador
     externo de producto y clave de variante (nombres propuestos
     pendientes de validación), campo, código de error estable, mensaje
     legible y valor original sanitizado.
   - Conservar campos de origen sin destino (sección 12) como columnas no
     aplicadas, sin descartarlos.
   - 100 % de filas clasificadas; sin secretos ni tokens.

7. **Confirmación explícita y separación de funciones.**
   - La confirmación/aprobación requiere el permiso correspondiente
     (`catalog.import.approve` como código aprobado; asignación de roles
     pendiente de definición y aprobación); nunca es automática por subir
     el archivo. La revisión de conflictos se separa mediante
     `catalog.import.review` y la ejecución no se confunde con la
     aprobación.
   - Si hay filas inválidas/conflictivas, indicar cuántas se aplicarán y
     cuántas se omitirán; el operador acepta explícitamente importar solo
     las válidas o cancela. No se sobrescriben datos automáticamente; las
     actualizaciones requieren confirmación explícita. Según la propuesta
     técnica, `stale` y conflictos no se aplican sin resolución.
   - Usar `confirmation_token` + `Idempotency-Key` único; reenviar la
     misma confirmación devuelve el resultado previo sin duplicar
     escrituras.
   - La aprobación de cambios sensibles (precios/costos/archivado) requiere
     el permiso de aprobación y la separación de funciones; la asignación
     concreta de roles y la exigencia de doble control quedan
     **[PENDIENTES DE DEFINICIÓN Y APROBACIÓN]**.

8. **Ejecución controlada.**
   - Aplicar en un único `DB.batch` atómico las entidades aprobadas:
     altas/actualizaciones de productos, variantes, imágenes y
     correspondencias en `external_id_map`, más estado final y
     operaciones. Ante cualquier error no deben quedar objetos parciales.
   - **Stock:** no actualizar `product_variants.stock_qty` ni insertar
     `inventory_movements`. Si existe `stock_mirror` aprobado/creado,
     registrar `source_stock_qty` con procedencia; mientras no exista, no
     persistir y solo reportar.
   - No borrar productos, variantes ni imágenes; no archivar por ausencia;
     no modificar categorías; no descargar ni transferir imágenes.
   - Reverificar precondiciones de concurrencia antes de escribir.

9. **Auditoría.**
   - Registrar acciones append-only en `audit_logs` (existe): eventos
     propuestos `catalog.import.preview` y `catalog.import.execute` con
     `run_id`, `Idempotency-Key`, hash, `schema_version`, `source_system`,
     totales, resultado y actor que autoriza y ejecuta; por entidad,
     evento de creación/actualización con antes/después relevante y sin
     secretos.
   - La consulta de auditoría se mantiene separada de la ejecución y no
     concede por sí sola permiso de escritura.
   - No guardar contraseñas, tokens, archivos completos ni datos
     personales innecesarios; errores sanitizados.
   - Auditoría y reporte deben permitir conciliar el 100 % de filas
     (VT-11).

10. **Resultado final y cierre [estados propuestos].**
    - Estados finales propuestos: `completed`,
      `completed_with_rejections` (se aplicó subconjunto válido confirmado)
      o `failed` (sin efectos de catálogo si falló el lote). Incluir
      conteos de totales, creados, actualizados,
      sin cambios, omitidos/inválidos, conflictos y `stale`, enlaces al
      reporte y detalle por fila.
    - Verificar persistencia antes de declarar éxito. Si se pierde la
      respuesta, el reintento con la misma `Idempotency-Key` devuelve el
      resultado persistido; no declarar éxito si el estado es incierto.
    - No hay rollback automático de una importación completada; las
      correcciones se hacen con nueva importación/edición auditada o
      restauración aprobada (procedimiento separado).

## 17. Flujo de exportación

Diseño de referencia **[PENDIENTE DE IMPLEMENTACIÓN]**; no existe endpoint
de exportación de catálogo.

1. Exigir sesión/MFA y permiso `catalog.export` (código aprobado
   D-03.12; asignación de roles pendiente de definición y aprobación;
   pendiente en RBAC). Sin permiso: 403 y `authz.denied`.
2. El usuario elige formato CSV o JSON, alcance (todos, categoría, estado,
   búsqueda) y recibe una instantánea de D1 sin modificar datos.
3. Generar el mismo contrato `catalog.v1` con `source_system: "crm"` y
   `exported_at`. En exportación CRM, los campos propuestos
   `product_external_id`/`variant_external_id` pueden ser IDs internos D1
   bajo namespace `crm`, o el ID externo mapeado si se define una vista de
   conciliación; no se mezclan namespaces.
4. Incluir `categories` como referencia; excluir secretos, `is_demo`/
   `demo_batch_id` y campos internos no contractuales. Si se exportan
   productos de demostración, deben poder identificarse o excluirse según
   filtro aprobado (no confundir demo con real).
5. Protección de exportación (regla 091): `Content-Disposition:
   attachment`, `Cache-Control: no-store`, nombre de archivo saneado,
   límite de filas; en CSV neutralizar celdas que empiecen con `=`, `+`,
   `-`, `@`, tabulador o CR (por ejemplo, prefijo `'`) y documentar que
   para round-trip exacto se use JSON; no registrar el contenido exportado
   en logs.
6. Auditar `catalog.export` (evento propuesto) con actor, formato,
   filtros, conteos y `exported_at`, sin contenido. No se considera
   publicación ni actualización de Sheets/tienda (D-01/D-02); no modifica
   inventario ni imágenes.

## 18. Permisos y auditoría

### 18.1 Permisos aprobados (D-03.12) --- asignación de roles e implementación pendientes

Los permisos específicos aprobados son:

| Permiso aprobado | Ámbito | Asignación a roles |
| --- | --- | --- |
| `catalog.import` | Preparar, cargar y validar una importación, generar vista previa y staging; no modifica el catálogo | **[PENDIENTE DE DEFINICIÓN Y APROBACIÓN]** |
| `catalog.import.review` | Revisión de conflictos, diferencias y registros pendientes; no aprueba ni ejecuta | **[PENDIENTE DE DEFINICIÓN Y APROBACIÓN]** |
| `catalog.import.approve` | Aprobación de importaciones o actualizaciones dentro del alcance autorizado | **[PENDIENTE DE DEFINICIÓN Y APROBACIÓN]** |
| `catalog.export` | Exportación de catálogo CSV/JSON | **[APROBADO]** en F1.2 como política conceptual: `owner` puede exportar; `superadmin`, `admin_general` y `sales_staff` sin permiso por defecto. Implementación en RBAC **[PENDIENTE DE IMPLEMENTACIÓN]** |

- **[APROBADO]** como códigos de permiso. La asignación concreta de
  `catalog.import`, `catalog.import.review` y `catalog.import.approve` a
  roles queda **[PENDIENTE DE DEFINICIÓN Y APROBACIÓN]**: no se asigna
  automáticamente a `owner`, `superadmin`, `admin_general` ni
  `sales_staff`. La matriz propuesta en F1.2-CATALOG-RBAC-04 conserva su
  naturaleza de **propuesta no aprobada**; la aceptación de D-05
  (Alternativa C) no la aprueba.
- **[APROBADO]** en F1.2 la política conceptual de exportación: `owner`
  puede exportar mediante `catalog.export`; `superadmin`, `admin_general`
  y `sales_staff` sin permiso por defecto; toda exportación registrada en
  auditoría; la exportación no modifica Google Sheets, la tienda pública ni
  el catálogo; excluye secretos, datos internos y registros de
  demostración; neutraliza fórmulas CSV. Su implementación no está
  autorizada por esta consolidación.
- **[PENDIENTE DE IMPLEMENTACIÓN]** en RBAC: los códigos no existen en
  migraciones ni en código; requieren migración versionada, asignación por
  rol aprobada y autorización expresa.
- No se amplían por inferencia `products.read`, `products.write` ni
  `inventory.write`. Los permisos actuales siguen siendo los únicos
  implementados.
- El flujo mantiene la separación entre preparar, importar, revisar
  conflictos, aprobar, ejecutar y consultar auditoría. Preparar no equivale
  a aprobar; aprobar no equivale a ejecutar; la ejecución respeta los
  permisos de escritura correspondientes y los controles de D-03.
- **D-05:** Alternativa C aceptada en F1.2 (RBAC fijo extensible por
  fases; permisos granulares por acción y objeto progresivos; alcance por
  objeto o sucursal solo con necesidad de negocio definida; administración
  configurable de roles únicamente en fase posterior si se justifica; no se
  implementa ahora RBAC configurable completo).
- **Cambios sensibles manuales (política aprobada en F1.2):** los cambios
  ordinarios se ejecutan mediante `products.write`; los cambios sensibles
  requieren aprobación previa del propietario; aprobación y ejecución se
  registran por separado; sin aprobación disponible no se ejecuta; el
  inventario mantiene su circuito independiente mediante `inventory.write`.
  Son sensibles como mínimo: precio de venta, costo, estados comerciales de
  productos y variantes, stock mínimo y parámetros comerciales
  equivalentes, y creación de productos o variantes con sus precios y
  costos. Las actualizaciones sensibles importadas conservan además la
  aprobación previa y los controles de D-03.10 y D-03.12.
- **Doble control (aprobado en F1.2):** quien aprueba no puede ejecutar su
  propia aprobación; aprobador y ejecutor deben ser usuarios distintos;
  cuentas individuales; se registra solicitud, aprobación, ejecución,
  identidad, fecha, hora y motivo; sin segundo usuario disponible la
  operación queda pendiente; sin excepciones automáticas ni aprobaciones
  retroactivas. No se exige que solicitante, aprobador y ejecutor sean
  siempre tres personas diferentes.
- **D-18:** el `superadmin` mantiene autoridad técnica y de recuperación,
  que no concede aprobación comercial; `admin_general` sin facultades
  comerciales de aprobación por defecto; sin propietario disponible las
  aprobaciones comerciales quedan pendientes; la suplencia comercial
  requiere designación expresa del propietario con identidad individual,
  alcance y vigencia definidos; la recuperación técnica no es vía
  alternativa de aprobación comercial.

### 18.2 Auditoría [APROBADO como requisito; implementación pendiente]

- La importación y la exportación son operaciones sensibles y deben quedar
  auditadas conforme a regla 066, regla 073/091 y `MATRIZ_DE_SEGURIDAD`,
  incluyendo quién autoriza y quién ejecuta.
- `audit_logs` existe y es append-only con redacción de secretos; los
  eventos concretos de catálogo (`catalog.import.preview`,
  `catalog.import.execute`, `catalog.export`, y eventos por entidad) son
  propuesta **[PENDIENTE DE IMPLEMENTACIÓN]**. La consulta de auditoría se
  mantiene separada de la ejecución.
- No se registran contraseñas, tokens, archivos completos ni datos
  personales innecesarios; los errores se almacenan sanitizados.
- La auditoría y el reporte deben permitir conciliar el 100 % de filas
  (VT-11). La retención de staging/reportes queda sujeta a D-29.

## 19. Las doce decisiones aprobadas

El usuario aprobó expresamente el 30 de diciembre de 2026 las decisiones
D-03.1 a D-03.12. La propuesta original
(`PROPUESTA_CONTRATO_CATALOGO_CSV_JSON.md`, sección 7) se conserva sin
modificar como antecedente; su contenido no aprobado no se eleva a
decisión. Todas las decisiones quedan registradas como **APROBADAS
documentalmente** con el alcance y las precisiones de este documento; su
implementación técnica no está realizada.

| ID | Título | Alcance aprobado | Estado |
| --- | --- | --- | --- |
| D-03.1 | Campos obligatorios mínimos | Campos mínimos aprobados del origen: `id`, `nombre`, `categoria`, `precio`, `activo`. El contrato `catalog.v1` queda definido documentalmente; los nombres canónicos del CSV/JSON (incluidos `product_external_id`, `product_name`, `category_code`, `price_bob`, `product_status`, `variant_code`), metadatos y opcionales son propuesta de contrato pendiente de validación. | Aprobada documentalmente; nombres canónicos pendientes de validación |
| D-03.2 | Identificadores internos y externos | IDs internos D1 (`prd_`, `var_`, `pim_`) como identidad principal; `external_id_map` futuro con unicidad por `(system, entity_type, external_id)`; `sku` comercial secundario no universal; identificación de variante dentro del producto según reglas que se validen (el nombre `variant_code` es propuesta); coincidencia exacta por ID externo verificado, sin similitud; correspondencia registrada atómicamente; IDs internos no se aceptan salvo restauración controlada con `source_system=crm`. | Aprobada documentalmente; nombres de campo pendientes de validación |
| D-03.3 | Estabilidad de identificadores del origen | No asumir que `id` de Sheets ni `submission_id` sean únicos, estables o inmutables. Verificar en inspección autorizada antes de aprobar actualizaciones; hasta entonces solo carga inicial en creación con revisión humana y sin actualizaciones automáticas, o acordar otro identificador estable. | Aprobada; verificación pendiente |
| D-03.4 | Categorías y correspondencias | Importación solo referencia `categories.code` existente y activa; no crea/renombra/activa/desactiva categorías; `category_id` interno no se acepta en archivos; no se inventa correspondencia desde `niñas`/`niños`/`bebés`; se requiere tabla explícita aprobada por el negocio; `subcategoria`/`temporada` no se convierten en categorías; `categories` en JSON es referencia de solo lectura. | Aprobada; tabla de correspondencia pendiente de decisión |
| D-03.5 | Productos y variantes | CSV una fila por variante; agrupación de filas bajo un producto requiere identificadores externos verificados y reglas de consistencia; JSON `variants[]` anidado (propuesta); al menos una variante; tallas canónicas D1 (ropa) y texto libre <=60 (peluches); normalización `0-3M`→`0-3`, `3-6M`→`3-6`; `6-12M` y `1` requieren cambio de código separado; no derivar identificador de variante en silencio; no importar `product_id`; atributos cambiables solo con actualización confirmada. Los nombres `product_external_id` y `variant_code` y sus reglas concretas son propuesta de contrato pendiente de validación. | Aprobada documentalmente; nombres y reglas de campo pendientes de validación |
| D-03.6 | Precios, costos y moneda | Importes CRM enteros en BOB para `catalog.v1`, alineados ALIGN a la política monetaria global A (D-36) sin excepción monetaria independiente; sin centavos; no redondear ni convertir automáticamente; no asumir BOB si la moneda de origen no está identificada; no inferir el costo a partir del precio de venta; `cost_bob` nullable; rechazo o revisión de ambiguos, fraccionarios, decimales, coma, símbolos o moneda no identificada/distinta conservando valor original; separación precio/costo. Contradicción con Plan Maestro 6.4 resuelta el 31/12/2026 a favor de la política A, con trazabilidad de la propuesta anterior. | Aprobada documentalmente; alineada a política A (D-36) |
| D-03.7 | Stock e inventario | La importación no modifica `stock_qty` ni crea/actualiza `inventory_movements`; la observación de stock de origen (campo propuesto `source_stock_qty`) no es stock vendible ni autoritativo; `stock_mirror` es tabla futura no creada; mientras no exista, el valor se reporta y no se persiste; D-01/D-07/D-25/E5 no cambian. | Aprobada documentalmente; implementación pendiente |
| D-03.8 | Imágenes y almacenamiento | `url_imagen` es referencia externa; la importación no descarga, copia ni elimina imágenes (incluido Drive→R2); conservar validación de acceso, legitimidad, formato y tamaño; R2 es destino previsto D-19 no implementado; sin borrado de imágenes por ausencia; protocolo permitido, límite de URL y representación CSV/JSON quedan como definición técnica pendiente; copia a R2 sujeta a D-19/decisión separada. | Aprobada; protocolo y almacenamiento pendientes |
| D-03.9 | Campos sin destino y fechas | `activo` permanece entre los campos mínimos del origen; su correspondencia exacta con el estado interno del CRM está pendiente de definición (no se presenta `true`→`active`/`false`→`archived` como aprobado); `variant_active` es propuesta técnica; `subcategoria`, `temporada`, `destacado`, `es_novedad`, `fecha_ingreso` y `fecha_publicacion` no tienen destino D1 y se conservan en reporte/staging como columnas de origen no aplicadas, sin descartarse; extensión de esquema requiere decisión separada; `moneda` se rige por D-03.6; `source_updated_at` es propuesta técnica opcional y sin él no hay actualización automática; no confundir fechas con `created_at`/`updated_at`. | Aprobada; correspondencia de `activo` pendiente |
| D-03.10 | Duplicados, conflictos y actualizaciones | Clasificación de registros y de duplicados/conflictos; vista previa de datos actuales y previstos; confirmación antes de actualizar; no sobrescribir automáticamente; no eliminar por ausencia; idempotencia, atomicidad y controles de concurrencia; auditoría de quién autoriza y ejecuta. La estrategia predeterminada `create_only`, `unchanged`, `update_candidate`, `stale`, hash normalizado, SKU en conflicto y cuarentena son propuesta técnica pendiente de validación, no decisiones aprobadas. | Aprobada; estrategia concreta pendiente |
| D-03.11 | Formatos, validaciones y límites | CSV RFC 4180 y JSON UTF-8, sin compresión ni multicarga; metadatos `schema_version=catalog.v1` y `source_system` aprobado; `Idempotency-Key` obligatoria en confirmación; límites iniciales aprobados: 5 MB por archivo, máximo 1.000 registros por importación, tiempo máximo de procesamiento 60 segundos y una importación simultánea por usuario; rechazo previo; retención según D-29. Límites iniciales sujetos a validación técnica D-20. Otros parámetros (10.000 filas/variantes, 5.000 productos, 64 columnas, profundidad JSON 6, paginación 100–200) son propuesta técnica pendiente de evaluación, no límites aprobados. | Aprobada; validación técnica pendiente |
| D-03.12 | Responsables, permisos y autorizaciones | Permisos `catalog.import`, `catalog.import.review`, `catalog.import.approve` y `catalog.export`; separación entre preparar, importar, revisar conflictos, aprobar, ejecutar y consultar auditoría; asignación concreta de `catalog.import`, `catalog.import.review` y `catalog.import.approve` a roles pendiente de definición y aprobación (no se asigna automáticamente a `owner`, `superadmin`, `admin_general` ni `sales_staff`; la matriz de F1.2-CATALOG-RBAC-04 es propuesta no aprobada; la política conceptual de exportación aprobada en F1.2 asigna `catalog.export` a `owner` y deja sin permiso por defecto a los demás); no ampliar `products.read`/`products.write` por inferencia; doble control aprobado en F1.2 (aprobador y ejecutor, usuarios distintos por identidad); implementación en RBAC pendiente; D-05: Alternativa C aceptada en F1.2 (RBAC fijo extensible por fases). | Aprobada; asignación de roles (salvo política de exportación F1.2) e implementación pendientes |

## 20. Coherencia, contradicciones y correcciones documentales

### 20.1 Contradicciones detectadas y tratamiento

| # | Documento y sección afectados | Contradicción | Tratamiento en esta consolidación | Corrección documental propuesta |
| --- | --- | --- | --- | --- |
| 1 | `REGISTRO_DE_DECISIONES.md`, sección 1 (D-03) y sección 9 (E3) | D-03 figura "Parcialmente resuelta" y E3 dice que faltan campos/mapeos/reglas. | Se actualiza la fila D-03 a resuelta/aprobada y se añade sección 10 con D-03.1–D-03.12; la sección 9 se conserva como evidencia histórica del cierre de E3 (29/12). | Ninguna adicional: la aprobación posterior queda registrada sin reescribir la historia. |
| 2 | `README.md` (encabezado, Estado de E3 y Pendientes), `GUIA_PARA_OPENCODE.md` (E3 y Límites), `DOCUMENTO_MAESTRO_REGLAS.md` (sección 11), `MATRIZ_DE_SEGURIDAD.md` (sección 7) | Afirman que D-03 bloquea la definición/implementación de importación/exportación. | Se agregan secciones/notas de actualización 1.6 (30/12) y su corrección 1.7 que distinguen: decisión aprobada, definición contractual, propuesta técnica pendiente e implementación no realizada ni autorizada. Los pasajes de E3 se conservan como estado histórico del 29/12. | Mantener las secciones históricas y remitir a la actualización 1.7 y a este contrato. |
| 3 | `MATRIZ_DE_PERMISOS.md`, secciones 8 y 9 | No existen los permisos aprobados `catalog.import`, `catalog.import.review`, `catalog.import.approve` ni `catalog.export`; la matriz solo lista `products.read`, `products.write`, `inventory.write`. | Se añade sección 10 con los cuatro códigos aprobados D-03.12, la separación de funciones y la asignación de roles pendiente; la implementación en RBAC está pendiente y los permisos actuales no cambian. | Implementar en migración futura solo con autorización y asignación de roles aprobada; no ampliar permisos por inferencia. |
| 4 | `docs/plan-trabajo/PLAN_MAESTRO_MIO_MIO_CRM_V1.4.1.md`, sección 6.4 | Decía que los importes se almacenaban como enteros en unidad menor con código de moneda explícito; D1/API usan `price_bob`/`cost_bob` enteros en BOB con moneda implícita. | **Resuelta el 31/12/2026 por la política monetaria global A (D-36):** el modelo monetario usa importes enteros BOB sin centavos; `catalog.v1` queda en tratamiento ALIGN y D-03.6 actualizada. La sección 6.4 del Plan Maestro refleja la política A y conserva trazabilidad de la propuesta anterior desplazada. No se cambió código, D1, API, UI ni migraciones. | Mantener la alineación en futuras ediciones y no reintroducir unidad menor sin decisión independiente expresa; no cambiar D1/API sin autorización. |
| 5 | `PROPUESTA_CONTRATO_CATALOGO_CSV_JSON.md`, sección 3.2 vs D-03.8 | La propuesta y la API actual aceptan `http(s)://`; la consolidación anterior documentó HTTPS como restricción aprobada. | Se retira esa afirmación: el protocolo permitido no fue aprobado por el usuario y queda como definición técnica pendiente. Se conserva la validación de acceso, legitimidad, formato y tamaño; no se modifica la API. | Definir el protocolo en el diseño técnico futuro; no convertir una decisión técnica en aprobación funcional. |
| 6 | `PROPUESTA_CONTRATO_CATALOGO_CSV_JSON.md`, secciones 3.2/3.3/3.5/3.6 | La tabla y el JSON usan `name`, `status`, `active`; el encabezado CSV usa `product_name`, `product_status`, `variant_active`; el ejemplo JSON omitía `source_updated_at`. | Se documenta la equivalencia como propuesta técnica pendiente de validación (sección 4.3) y se documenta `source_updated_at` como opcional propuesto; no se presentan los nombres como aprobados. | Validar la equivalencia y los nombres en el diseño futuro. |
| 7 | `PROPUESTA_CONTRATO_CATALOGO_CSV_JSON.md`, D-03.7 y D-03.12 | D-03.7 decía "si se aprueba el espejo"; D-03.12 citaba D-05 pendiente y dejaba abierto el doble control. | Se aclara: D-03.7 aprobada prohíbe tocar inventario y deja `stock_mirror` como implementación futura; D-03.12 aprueba cuatro códigos de permiso y deja la asignación de roles, la implementación RBAC y el doble control como pendientes explícitos. | No crear tablas ni permisos hasta autorización; definir asignación de roles y doble control cuando se implemente. |
| 8 | `DOCUMENTO_MAESTRO_REGLAS.md` (sección 6), `README.md` (E3) y D-19 | R2 es "destino previsto" y no habilitado; E3 menciona pruebas multipart en R2 local. | Se distingue R2 local de pruebas de R2 como integración productiva; D-03.8 no descarga ni transfiere imágenes y no da R2 por implementado. | Mantener la redacción de "destino previsto" y no presentar R2 local como integración implementada. |
| 9 | `GUIA_PARA_OPENCODE.md`, sección 6 (gate E3) y `README.md` (E3) | El gate E3 enumera "Contrato CSV, IDs e importación idempotente" e E3 se cerró sin importación por bloqueo D-03. | Se registra que D-03 ya está aprobada documentalmente, pero la importación idempotente sigue sin implementar y no se autoriza E4. | Mantener E3 como evidencia histórica y exigir autorización expresa para implementar y para E4. |
| 10 | `REGISTRO_DE_DECISIONES.md`, D-03.4/D-03.3 | D-03.4 aprueba el mecanismo de categorías, pero no existe tabla de correspondencia; D-03.3 exige verificación del `id`. | Se distingue decisión aprobada de insumos pendientes: la tabla de categorías es pendiente de decisión y la estabilidad del `id`/`submission_id` pendiente de verificación. | No importar actualizaciones ni filas de origen con categoría no mapeada hasta resolver ambos. |
| 11 | Consolidación anterior, D-03.1/D-03.5 | Presentaba `product_external_id` y `variant_code` como nombres aprobados y los campos canónicos como obligatorios. | Se corrige: los mínimos aprobados del origen son `id`, `nombre`, `categoria`, `precio`, `activo`; los nombres canónicos y las reglas concretas de agrupación son propuesta pendiente de validación. | Validar nombres y reglas de agrupación en el diseño futuro. |
| 12 | Consolidación anterior, D-03.8/D-03.9 | Presentaba HTTPS y el mapeo `activo=true`→`active`/`false`→`archived` como aprobados. | Se corrigen a definición técnica pendiente (protocolo) y definición pendiente (correspondencia de estado); `activo` se conserva como campo mínimo del origen. | Definir protocolo de URL y correspondencia de estado antes de implementar. |
| 13 | Consolidación anterior, D-03.10 | Presentaba `create_only` y la estrategia de actualización como aprobados. | Se corrige: solo se aprueban clasificación, vista previa, confirmación, no sobrescritura automática, no borrado por ausencia, idempotencia/atomicidad/concurrencia y auditoría; la estrategia concreta es propuesta pendiente. | Validar la estrategia concreta antes de implementar. |
| 14 | Consolidación anterior, D-03.11 | Presentaba 10.000 filas/variantes, 5.000 productos, 64 columnas, profundidad JSON 6 y paginación 100–200 como límites aprobados. | Se corrigen a límites aprobados 5 MB, 1.000 registros, 60 segundos y una importación simultánea por usuario; el resto queda como parámetros técnicos propuestos pendientes de evaluación. | Evaluar técnicamente los parámetros propuestos y no citarlos como aprobados. |
| 15 | Consolidación anterior, D-03.12 | Presentaba códigos anteriores de importación/exportación y la asignación de roles como aprobados. | Se corrigen a los cuatro códigos `catalog.import`, `catalog.import.review`, `catalog.import.approve` y `catalog.export`; la asignación a roles queda pendiente de definición y aprobación, sin asignación automática. | Definir y aprobar la asignación de roles y la separación de funciones antes de implementar. |
| 16 | Consolidación F1.2 (31/12/2026), D-05, D-03.12 y doble control | D-05 y el doble control figuraban pendientes; no existía política aprobada de exportación ni de cambios sensibles. | Se actualiza la coherencia: D-05 Alternativa C aceptada; política aprobada de cambios sensibles y doble control; política conceptual aprobada de exportación (`catalog.export` para `owner`); asignación de los demás permisos de catálogo sigue pendiente y la matriz de F1.2-CATALOG-RBAC-04 sigue como propuesta no aprobada. | Mantener la asignación pendiente hasta aprobación expresa; no implementar ni crear permisos sin autorización. |

### 20.2 Coherencia con reglas y decisiones vigentes

- **D-01:** Google Sheets conserva la autoridad inicial del catálogo. Este
  contrato no declara a D1 fuente de verdad ni ejecuta corte; D-25 sigue
  pendiente.
- **D-02:** la propagación a la tienda sigue pendiente; no se declara
  integración implementada ni se modifican tienda pública/PWA.
- **D-03:** aprobada documentalmente mediante D-03.1–D-03.12; su
  implementación no se inicia.
- **D-03.6 y D-36:** D-03.6 queda alineada a la política monetaria global
  A (D-36, 31/12/2026): importes enteros BOB, sin centavos, sin conversión
  automática; `catalog.v1` en tratamiento ALIGN sin excepción monetaria
  independiente. La contradicción con el Plan Maestro 6.4 queda resuelta
  documentalmente, sin cambio técnico.
- **D-05:** Alternativa C aceptada en F1.2 (RBAC fijo extensible por
  fases; permisos granulares progresivos; alcance por objeto o sucursal
  solo con necesidad de negocio definida; administración configurable de
  roles solo en fase posterior si se justifica; no se implementa ahora RBAC
  configurable completo). La aceptación no aprueba la matriz de asignación
  de permisos.
- **D-16, D-18 y D-29:** consolidados en F1.2 (D-16 recomendación técnica:
  mantener autenticación interna de E2, sin proveedor externo
  administrativo; D-18: autoridad técnica y comercial separadas; D-29:
  controles de auditoría append-only y sin eliminación automática por
  antigüedad, con plazo definitivo sujeto a revisión jurídica y de
  privacidad).
- **D-07, D-09, D-19, D-20, D-25 y D-27:** sin cambios.
- **D-30:** aprobada documentalmente el 31/12/2026 (Alternativa B:
  desarrollo y pruebas locales y producción remota única, sin staging
  remoto); la topología y sus barreras no están implementadas ni verificadas
  en producción. Las referencias del contrato se mantienen sin cambio de
  alcance.
- **Reglas 047, 048, 066, 082 y 091:** el contrato respeta la prohibición
  de movimientos de inventario no autorizados (047), precios bajo
  autoridad (048), validación/vista previa/auditoría/permisos (066),
  idempotencia/concurrencia/transacciones (082) y protección/registro de
  exportaciones (091).
- **Regla 066:** sigue aprobada; la implementación de importación y
  exportación permanece pendiente de autorización y desarrollo.

### 20.3 Documentos actualizados en esta consolidación

La versión documental 1.7 (30/12/2026) actualizó los seis documentos
oficiales de `docs/mio-mio-crm/` a la corrección de coherencia de D-03.

La actualización documental 1.8 (31/12/2026) alinea el contrato a la
política monetaria global A (documento 1.3) y actualiza `README.md`,
`REGISTRO_DE_DECISIONES.md`, `DOCUMENTO_MAESTRO_REGLAS.md`,
`GUIA_PARA_OPENCODE.md` y este contrato; las matrices de permisos y
seguridad no contienen referencias monetarias que requieran cambio y se
preservan. Se actualizó localmente el Plan Maestro V1.4.1 (sección 6.4 y
nota de encabezado), ubicado en `docs/plan-trabajo/`, ruta ignorada por
Git conforme a `.gitignore`; no se versionó ni se forzó su inclusión. No
se reescribieron secciones históricas ni se modificaron reglas o
decisiones aprobadas anteriores, y la propuesta original no se modificó.
No se modificaron código, migraciones, configuración, bases de datos ni
`.gitignore`.

La consolidación F1.2 (31/12/2026) actualiza este documento a la versión
1.5 y, junto con los demás documentos oficiales, consolida D-05
Alternativa C aceptada, la política de cambios sensibles y doble control,
la política conceptual de exportación, D-18, D-16 y los controles de D-29.
No modifica la estructura del contrato `catalog.v1`, no implementa
funcionalidad ni permisos y no modifica la propuesta original.

## 21. Dependencias y asuntos todavía pendientes

### 21.1 Pendientes de verificación

| Asunto | Qué falta verificar | Efecto si no se verifica |
| --- | --- | --- |
| Estructura/contenido real de Google Sheets | Columnas efectivas, filas activas/inactivas, duplicados, categorías usadas, valores de `moneda`, precios decimales, stock, URLs de imagen y disponibilidad pública. | No puede aprobarse un perfil de Sheets real ni asumirse que la plantilla refleja la hoja vigente. |
| Comportamiento de Apps Script/Drive | Cómo asigna `id`, si es único/estable/no reutilizado, si persiste `submission_id`, cómo mapea `esNovedad`, cómo guarda imágenes y responde ante duplicados. | No se pueden habilitar actualizaciones desde Sheets ni confiar en `submission_id` como clave. |
| Volumen real | Productos y registros reales por importación. | No puede confirmarse que los límites iniciales aprobados (5 MB, 1.000 registros, 60 segundos, una importación simultánea por usuario) cubran el uso real. |
| Límites Cloudflare/D1 | Cuotas, CPU, tamaño de lote y límites de petición (D-20) para validar 5 MB, 1.000 registros, 60 segundos y una importación simultánea por usuario. | Los límites iniciales D-03.11 quedan sujetos a validación técnica; no se fijan como definitivos. |
| URLs reales de imagen | Si son referencias externas válidas y accesibles; el protocolo permitido está pendiente de definición técnica. | Productos podrían quedar sin imagen o en cuarentena; no puede cerrarse el validador. |

### 21.2 Pendientes de decisión

| Asunto | Decisión necesaria | Referencia |
| --- | --- | --- |
| Correspondencia de categorías | Tabla explícita aprobada por el negocio para `niñas`/`niños`/`bebés` (y `peluches` si aplica) → `categories.code` de D1. | D-03.4 |
| Tallas `6-12M` y `1` | Aprobar o rechazar la ampliación de la lista canónica D1 y el cambio de `catalog.ts`. | D-03.5 |
| Nombres canónicos y reglas de campo | Validar la propuesta de nombres (`product_external_id`, `variant_code`, `product_name`, `product_status`, etc.) y las reglas concretas de obligatoriedad, unicidad y agrupación. | D-03.1 / D-03.5 |
| Correspondencia de `activo` | Definir la correspondencia exacta de `activo` del origen con el estado interno del CRM; no se aprueba `true`→`active`/`false`→`archived` por inferencia. | D-03.9 |
| Protocolo de URL de imágenes | Definir técnicamente el protocolo permitido y la validación de acceso, legitimidad, formato y tamaño; no se documenta HTTPS como restricción aprobada. | D-03.8 |
| Estrategia concreta de actualización | Validar la propuesta técnica (`create_only`, `unchanged`, `update_candidate`, `stale`, hash, SKU en conflicto, cuarentena) sin presentarla como aprobada. | D-03.10 |
| Parámetros técnicos propuestos | Evaluar y decidir si se adoptan 10.000 filas/variantes, 5.000 productos, 64 columnas, profundidad JSON 6, paginación 100–200 y longitudes de campo; no son límites aprobados. | D-03.11 |
| Asignación de permisos a roles | Definir y aprobar qué roles reciben `catalog.import`, `catalog.import.review` y `catalog.import.approve`, manteniendo la separación de funciones. La política conceptual de exportación ya está aprobada en F1.2 (`catalog.export` para `owner`; los demás sin permiso por defecto). La matriz de F1.2-CATALOG-RBAC-04 sigue siendo propuesta no aprobada. | D-03.12 / F1.2 |
| Doble control | **Aprobado en F1.2:** aprobador y ejecutor deben ser usuarios distintos por identidad, con cuentas individuales, registro separado, sin excepciones automáticas ni aprobaciones retroactivas; no se exige que sean siempre tres personas distintas. Implementación técnica pendiente. | D-03.12 / F1.2 |
| Cambios sensibles manuales | **Política aprobada en F1.2:** ordinarios con `products.write`; sensibles con aprobación previa del propietario; registro separado de aprobación y ejecución; sin aprobación no se ejecuta; inventario con circuito independiente `inventory.write`. Implementación pendiente. | F1.2 |
| Extensión de esquema D1 | Decidir si `subcategoria`, `temporada`, `destacado`, `es_novedad`, `fecha_ingreso`, `fecha_publicacion` se conservan solo en staging/reporte o se incorporan a D1 en una migración futura. | D-03.9 |
| Nuevos `source_system` | Aprobar cualquier sistema distinto de `google_sheets_catalog` y `crm`. | D-03.1 / D-03.2 |
| Retención de staging/reportes/cuarentena | Plazos y acceso según D-29. | D-29 |

**Resuelto fuera de esta tabla el 31/12/2026:** la unidad menor y la
política monetaria global quedaron resueltas por la política monetaria
global A (D-36): importes enteros BOB sin centavos, `catalog.v1` en
tratamiento ALIGN y contradicción con el Plan Maestro 6.4 resuelta. No
se requiere abrir una migración a unidad menor.

### 21.3 Pendientes de implementación (no autorizados por esta consolidación)

- Tablas futuras: `external_id_map`, `integration_runs`,
  `integration_operations`/staging, `data_conflicts` y `stock_mirror`
  (esta última solo si se decide/implementa el espejo), con migraciones
  versionadas y pruebas en D1 temporal aislada.
- Endpoints de importación/exportación y UI asociada; `/api/imports` no
  existe (404 verificado en E3).
- Permisos `catalog.import`, `catalog.import.review`,
  `catalog.import.approve` y `catalog.export` en migración/RBAC, con
  asignación por rol aprobada (pendiente salvo la política conceptual de
  exportación) y separación de funciones.
- Controles de doble control y de cambios sensibles aprobados en F1.2, y
  registro separado de aprobación y ejecución.
- Eventos de auditoría de importación/exportación, registro de quién
  autoriza y ejecuta, y protección de exportaciones.
- Validador/parser CSV/JSON, vista previa, clasificación, cuarentena,
  reportes, idempotencia, control de concurrencia y lote atómico, incluida
  la definición técnica del protocolo de URL de imágenes.
- Integración con R2/D-19 y cualquier política de imágenes; no se asume
  implementada.
- Pruebas de idempotencia (mismo CSV dos veces sin duplicar escrituras;
  la clasificación `unchanged` corresponde a la estrategia propuesta que
  se valide), atomicidad ante fallo, concurrencia entre vista previa y
  confirmación, autorización 401/403 y auditoría conciliable al 100 %.

### 21.4 Dependencias vigentes que no se resuelven aquí

- **D-01:** autoridad inicial de Google Sheets; corte no autorizado.
- **D-02:** propagación a tienda pendiente; no modificar tienda pública ni
  PWA.
- **D-05:** Alternativa C aceptada en F1.2 (RBAC fijo extensible por
  fases); permisos granulares por acción/objeto progresivos, pendientes de
  matrices y asignaciones concretas.
- **D-07:** momento de descuento de stock pendiente.
- **D-19:** almacenamiento de imágenes/R2 parcialmente resuelto; no se
  asume habilitado.
- **D-20:** cuotas/servicios Cloudflare pendientes de verificación.
- **D-25:** migración y corte pendientes.
- **D-27:** responsable/suplente de conciliación pendiente.
- **D-29:** controles de auditoría consolidados en F1.2 (append-only, sin
  eliminación automática por antigüedad, acceso restringido, consultas
  sensibles trazadas); plazo definitivo y disposición documental sujetos a
  revisión jurídica y de privacidad.
- **D-16:** recomendación técnica de mantener autenticación interna de E2
  para cuentas administrativas, sin proveedor externo; proveedor real de
  WhatsApp OTP para clientes sujeto a evaluación específica.
- **D-18:** autoridad técnica y comercial separadas; flujo operativo y
  acceso de emergencia pendientes.
- **D-30:** topología de entornos aprobada documentalmente el 31/12/2026
  (Alternativa B: desarrollo y pruebas locales y producción remota única,
  sin staging remoto); no implementada ni verificada en producción.
- **Etapas:** E4 y E5 no autorizadas; E5 (inventario) no se inicia. La
  implementación futura de este contrato requiere autorización expresa,
  migraciones probadas en D1 temporal aislada, pruebas y evidencia; no se
  deduce de la aprobación documental.

**Fin del contrato consolidado.**
