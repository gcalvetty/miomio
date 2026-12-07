const { test, expect } = require('@playwright/test');

test('la tienda carga desde el servidor local', async ({ page }) => {
  const response = await page.goto('/');

  expect(response).not.toBeNull();
  expect(response.ok()).toBeTruthy();

  await expect(page.locator('body')).toBeVisible();
  await expect(page.locator('script[src="script.js"]')).toHaveCount(1);
});
