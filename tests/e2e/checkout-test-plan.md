# Plan de pruebas E2E del checkout

Estado: implementadas y aprobadas.

Escenarios cubiertos:

1. Producto disponible y stock confirmado.
2. Producto agotado después de agregarlo.
3. Producto eliminado del catálogo.
4. Precio inválido.
5. Producto con precio inválido excluido del catálogo y bloqueo del checkout.
6. Precio y categoría inválidos simultáneamente.
7. Error de conexión con Google Sheets.
8. Caducidad de validación después de 30 segundos.
9. Bloqueo con catálogo de demostración o fallback.
10. No abrir WhatsApp antes de completar la validación.
11. No autorizar con información obsoleta si cambia el carrito durante la validación.

Las pruebas usan datos simulados e interceptan las peticiones al catálogo. No envían pedidos reales por WhatsApp ni modifican Google Sheets.
