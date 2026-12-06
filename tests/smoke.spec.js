const { test, expect } = require('@playwright/test');
test('mở app ở chế độ test: có 7 tab, không lỗi JS', async ({ page }) => {
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto('/?test');
  await expect(page.locator('.tabin button')).toHaveCount(7);
  await expect(page.locator('#v-nguc figure.anim').first()).toBeVisible();
  expect(await page.evaluate(() => !!window.MFT && window.MFT.TEST)).toBe(true);
  expect(errs).toEqual([]);
});
test('bấm set ghi vào khoá test:, không chạm dữ liệu thật', async ({ page }) => {
  await page.goto('/?test');
  await page.locator('#v-nguc .set').first().click();
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.some(k => k.startsWith('test:'))).toBe(true);
  expect(keys.filter(k => !k.startsWith('test:'))).toEqual([]);
});
