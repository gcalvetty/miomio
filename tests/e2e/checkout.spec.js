const { test, expect } = require('@playwright/test');

const CSV_HEADER = 'id,nombre,categoria,precio,activo,stock,talla,color,destacado,es_novedad';
const AVAILABLE = `${CSV_HEADER}\n101,Polera infantil,niñas,30,true,10,4,Blanco,true,true`;
const SOLD_OUT = `${CSV_HEADER}\n101,Polera infantil,niñas,30,true,0,4,Blanco,true,true`;
const REMOVED = `${CSV_HEADER}\n102,Pantalon infantil,niños,45,true,5,6,Azul,false,false`;
const INVALID_PRICE = `${CSV_HEADER}\n101,Polera infantil,niñas,no-es-un-precio,true,10,4,Blanco,true,true`;
const AVAILABLE_WITH_INVALID_PRICE = [
  AVAILABLE,
  '102,Producto precio inválido,niños,no-es-un-precio,true,5,8,Azul,false,false'
].join('\n');
const INVALID_PRICE_AND_CATEGORY = `${CSV_HEADER}\n102,Producto con datos inválidos,categoría inválida,no-es-un-precio,true,5,8,Azul,false,false`;

async function prepareStore(page, responses = [AVAILABLE], expectedCatalogState = 'ready') {
  let requestCount = 0;
  await page.route('https://docs.google.com/spreadsheets/**', async (route) => {
    const response = responses[Math.min(requestCount, responses.length - 1)];
    requestCount += 1;
    if (response === 'network-error') return route.abort('failed');
    await route.fulfill({ status: 200, contentType: 'text/csv; charset=utf-8', body: response });
  });
  await page.goto('/');
  await expect(page.locator('#catalogStatus')).toHaveAttribute('data-state', expectedCatalogState, { timeout: 15000 });
  if (expectedCatalogState === 'ready') {
    await expect(page.locator('#catalogStatus')).toBeHidden();
  } else {
    await expect(page.locator('#catalogStatus')).toBeVisible();
  }
  await page.locator('#productGrid .add-cart-button[data-product-id="101"]').click();
  await expect(page.locator('#cartCount')).toHaveText('1');
  return () => requestCount;
}

async function startValidation(page) {
  const checkout = page.locator('#checkoutLink');
  await checkout.click();
  return checkout;
}

test.describe('Seguridad del checkout', () => {
  test('permite continuar con producto disponible y stock confirmado', async ({ page }) => {
    const requestCount = await prepareStore(page);
    const checkout = await startValidation(page);
    await expect(page.getByRole('status').filter({ hasText: 'Disponibilidad confirmada' })).toBeVisible();
    await expect(checkout).toHaveAttribute('href', /^https:\/\/wa\.me\//);
    expect(requestCount()).toBe(2);
  });

  test('bloquea si el producto se agota después de agregarlo', async ({ page }) => {
    await prepareStore(page, [AVAILABLE, SOLD_OUT]);
    const checkout = await startValidation(page);
    await expect(page.getByRole('status').filter({ hasText: 'Hay productos agotados' })).toBeVisible();
    await expect(checkout).toHaveAttribute('href', '#');
    await expect(page.locator('#productGrid .add-cart-button[data-product-id="101"]')).toBeDisabled();
  });

  test('bloquea si el producto fue eliminado del catálogo', async ({ page }) => {
    await prepareStore(page, [AVAILABLE, REMOVED]);
    const checkout = await startValidation(page);
    await expect(page.locator('#cartItems').getByText(/Hay un producto que ya no está disponible/)).toBeVisible();
    await expect(checkout).toHaveAttribute('href', '#');
  });

  test('bloquea un producto con precio inválido', async ({ page }) => {
    await prepareStore(page, [AVAILABLE, INVALID_PRICE]);
    const checkout = await startValidation(page);
    await expect(page.locator('#cartItems').getByText('No podemos procesar tu pedido porque uno de los productos tiene un precio inválido. Por favor, vuelve a intentarlo más tarde o contáctanos.')).toBeVisible();
    await expect(checkout).toHaveAttribute('href', '#');
  });

  test('omite del catálogo y carrito el producto con precio inválido y bloquea el checkout', async ({ page }) => {
    await prepareStore(page, [AVAILABLE_WITH_INVALID_PRICE, AVAILABLE_WITH_INVALID_PRICE], 'warning');
    await expect(page.locator('#productGrid [data-product-id="102"]')).toHaveCount(0);
    await expect(page.locator('#cartItems .cart-item')).toHaveCount(1);
    await expect(page.locator('#cartItems')).not.toContainText('Producto precio inválido');

    const popupPromise = page.waitForEvent('popup', { timeout: 300 }).catch(() => null);
    const checkout = await startValidation(page);
    await expect(page.locator('#cartItems').getByText('No podemos procesar tu pedido porque uno de los productos tiene un precio inválido. Por favor, vuelve a intentarlo más tarde o contáctanos.')).toBeVisible();
    await expect(checkout).toHaveAttribute('href', '#');
    expect(await popupPromise).toBeNull();
  });

  test('clasifica como datos generales el precio inválido junto con categoría inválida', async ({ page }) => {
    await prepareStore(page, [AVAILABLE, INVALID_PRICE_AND_CATEGORY]);
    const checkout = await startValidation(page);
    await expect(page.locator('#cartItems').getByText('No se pudo consultar el catálogo actualizado. Por seguridad, el pedido está bloqueado; inténtalo nuevamente cuando haya conexión.')).toBeVisible();
    await expect(page.locator('#cartItems')).not.toContainText('No podemos procesar tu pedido porque uno de los productos tiene un precio inválido.');
    await expect(checkout).toHaveAttribute('href', '#');
  });

  test('bloquea cuando falla la conexión con Google Sheets', async ({ page }) => {
    await prepareStore(page, [AVAILABLE, 'network-error']);
    const checkout = await startValidation(page);
    await expect(page.getByRole('status').filter({ hasText: 'Por seguridad, el pedido está bloqueado' })).toBeVisible();
    await expect(checkout).toHaveAttribute('href', '#');
  });

  test('caduca la autorización tras 30 segundos y exige nueva validación', async ({ page }) => {
    await page.clock.install();
    const requestCount = await prepareStore(page);
    const checkout = await startValidation(page);
    await expect(checkout).toHaveAttribute('href', /^https:\/\/wa\.me\//);
    const validatedAt = await page.evaluate(() => Date.now());
    await page.clock.fastForward(30001);
    expect(await page.evaluate((time) => Date.now() - time, validatedAt)).toBeGreaterThan(30000);
    expect(await page.evaluate(() => isCheckoutValidationCurrent())).toBe(false);
    const popupPromise = page.waitForEvent('popup', { timeout: 300 }).catch(() => null);
    await checkout.click();
    await expect(page.getByRole('status').filter({ hasText: 'Disponibilidad confirmada' })).toBeVisible();
    expect(requestCount()).toBe(3);
    expect(await popupPromise).toBeNull();
  });

  test('bloquea el checkout con catálogo de demostración o fallback', async ({ page }) => {
    await page.route('https://docs.google.com/spreadsheets/**', (route) => route.abort('failed'));
    await page.goto('/');
    await expect(page.locator('#catalogStatus')).toHaveAttribute('data-state', 'demo', { timeout: 15000 });
    await page.locator('#productGrid .add-cart-button[data-product-id="1"]').click();
    const checkout = page.locator('#checkoutLink');
    await expect(page.locator('#cartItems').getByText(/modo demostración/)).toBeVisible();
    await expect(checkout).toHaveAttribute('href', '#');
    await expect(checkout).toHaveAttribute('aria-disabled', 'true');
  });

  test('no abre WhatsApp antes de completar la validación', async ({ page }) => {
    let releaseValidation;
    let requestCount = 0;
    await page.route('https://docs.google.com/spreadsheets/**', async (route) => {
      requestCount += 1;
      if (requestCount > 1) {
        await new Promise((resolve) => { releaseValidation = resolve; });
      }
      await route.fulfill({ status: 200, contentType: 'text/csv; charset=utf-8', body: AVAILABLE });
    });
    await page.goto('/');
    await expect(page.locator('#catalogStatus')).toHaveAttribute('data-state', 'ready', { timeout: 15000 });
    await page.locator('#productGrid .add-cart-button[data-product-id="101"]').click();
    await expect(page.locator('#checkoutLink')).toBeVisible();
    const popupPromise = page.waitForEvent('popup', { timeout: 300 }).catch(() => null);
    await page.locator('#checkoutLink').click();
    await expect(page.locator('#checkoutLink')).toContainText('Verificando');
    expect(await popupPromise).toBeNull();
    releaseValidation();
    await expect(page.locator('#checkoutLink')).toHaveAttribute('href', /^https:\/\/wa\.me\//);
  });

  test('no autoriza con información obsoleta si el carrito cambia durante la validación', async ({ page }) => {
    let releaseValidation;
    let requestCount = 0;
    await page.route('https://docs.google.com/spreadsheets/**', async (route) => {
      requestCount += 1;
      if (requestCount > 1) {
        await new Promise((resolve) => { releaseValidation = resolve; });
      }
      await route.fulfill({ status: 200, contentType: 'text/csv; charset=utf-8', body: AVAILABLE });
    });
    await page.goto('/');
    await expect(page.locator('#catalogStatus')).toHaveAttribute('data-state', 'ready', { timeout: 15000 });
    await page.locator('#productGrid .add-cart-button[data-product-id="101"]').click();
    await page.locator('#checkoutLink').click();
    await expect(page.locator('#checkoutLink')).toContainText('Verificando');
    await page.getByRole('button', { name: 'Quitar Polera infantil del carrito' }).click();
    releaseValidation();
    await expect(page.locator('#cartCount')).toHaveText('0');
    await expect(page.locator('#checkoutLink')).not.toHaveAttribute('href', /https:\/\/wa\.me\//);
    await expect(page.locator('#checkoutLink')).not.toContainText('Continuar a WhatsApp');
  });
});
