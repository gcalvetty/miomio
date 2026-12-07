
const { test, expect } = require('@playwright/test');

const CSV_FIXTURE = [
  'id,nombre,categoria,precio,activo,stock,talla,color,destacado,es_novedad',
  '101,Polera infantil,niñas,30,true,10,4,Blanco,true,true',
  '102,Pantalon infantil,niños,45,true,5,6,Azul,false,false',
  '103,Vestido infantil,niñas,60,true,0,8,Rosa,false,true'
].join('\n');



async function prepareStore(page) {
  await page.route('https://docs.google.com/spreadsheets/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'text/csv; charset=utf-8',
      body: CSV_FIXTURE
    });
  });

  await page.goto('/');

  await expect(page.locator('#catalogStatus')).toHaveAttribute(
    'data-state',
    'ready',
    { timeout: 15000 }
  );

  await expect(page.locator('#catalogStatus')).toBeHidden();
  await expect(page.locator('#productGrid .product-card')).toHaveCount(3);
}


test.describe('Carrito de compras', () => {
  test('permite agregar un producto disponible', async ({ page }) => {
    await prepareStore(page);

    await page.locator(
      '#productGrid .add-cart-button[data-product-id="101"]'
    ).click();

    await expect(page.locator('#cartDrawer')).toBeVisible();
    await expect(page.locator('#cartItems .cart-item')).toHaveCount(1);
    await expect(page.locator('#cartCount')).toHaveText('1');
    await expect(page.locator('#cartItems')).toContainText('Polera infantil');
  });

  test('impide agregar dos veces el mismo producto', async ({ page }) => {
    await prepareStore(page);

    const addButton = page.locator(
      '#productGrid .add-cart-button[data-product-id="101"]'
    );

    await addButton.click();

    await expect(page.locator('#cartItems .cart-item')).toHaveCount(1);

    await expect(addButton).toBeDisabled();
    await expect(page.locator('#cartCount')).toHaveText('1');
  });

  test('no permite agregar productos sin stock', async ({ page }) => {
    await prepareStore(page);

    const soldOutButton = page.locator(
      '#productGrid .add-cart-button[data-product-id="103"]'
    );

    await expect(soldOutButton).toBeDisabled();
    await expect(soldOutButton).toHaveText('Agotado');
    await expect(page.locator('#cartCount')).toHaveText('0');
  });

  test('mantiene una sola unidad por producto', async ({ page }) => {
    await prepareStore(page);

    await page.locator(
      '#productGrid .add-cart-button[data-product-id="101"]'
    ).click();

    const cartItem = page.locator('#cartItems .cart-item');

    await expect(cartItem).toHaveCount(1);
    await expect(cartItem).toContainText('1 unidad');
    await expect(page.locator('#cartCount')).toHaveText('1');
  });

  test('permite eliminar un producto del carrito', async ({ page }) => {
    await prepareStore(page);

    await page.locator(
      '#productGrid .add-cart-button[data-product-id="101"]'
    ).click();

    await page.getByRole('button', {
      name: 'Quitar Polera infantil del carrito'
    }).click();

    await expect(page.locator('#cartItems .cart-item')).toHaveCount(0);
    await expect(page.locator('#cartCount')).toHaveText('0');
    await expect(page.locator('#cartItems')).toContainText(
      'Tu carrito está vacío.'
    );
  });

  test('conserva el carrito después de recargar la página', async ({ page }) => {
    await prepareStore(page);

    await page.locator(
      '#productGrid .add-cart-button[data-product-id="101"]'
    ).click();

    await page.reload();

    await expect(page.locator('#catalogStatus')).toBeHidden();
    await expect(page.locator('#cartCount')).toHaveText('1');
    await expect(page.locator('#cartItems .cart-item')).toHaveCount(1);
    await expect(page.locator('#cartItems')).toContainText('Polera infantil');
  });
});
