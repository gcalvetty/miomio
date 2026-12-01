# Mío Mío — Kids' Clothes

Landing de comercio infantil en HTML, CSS y JavaScript nativos.

## Ejecutar localmente

Desde la carpeta del proyecto:

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

Abre <http://127.0.0.1:8000/> en el navegador.

## Catálogo y carrito

- El catálogo activo se carga desde la publicación CSV de Google Sheets.
- Las columnas `destacado`, `es_novedad` y `stock` se interpretan por separado.
- Los filtros de categoría y talla funcionan sobre el catálogo cargado.
- El carrito se guarda en `localStorage` y admite una unidad por producto.
- El pedido se prepara para WhatsApp con el detalle y total estimado.
- Si no se puede actualizar la hoja, la página muestra el catálogo local de respaldo.

## Archivos principales

- `index.html` — contenido semántico de la tienda
- `styles.css` — identidad visual y diseño responsive
- `script.js` — carga del catálogo, filtros y carrito
- `plantilla_productos_mio_mio.csv` — plantilla de datos del catálogo
