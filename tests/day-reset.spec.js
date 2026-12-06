const { test, expect } = require('@playwright/test');
test('nút set đã bấm hôm qua không còn sáng hôm nay', async ({ page }) => {
  await page.goto('/?test&today=2026-12-01');
  const btn = page.locator('#v-nguc .set').first();
  await btn.click();
  await expect(btn).toHaveClass(/on/);
  await page.goto('/?test&today=2026-12-02');
  await expect(page.locator('#v-nguc .set').first()).not.toHaveClass(/on/);
});
test('trang không tràn ngang khi đồng hồ nghỉ hiện', async ({ page }) => {
  await page.goto('/?test');
  await page.locator('#v-nguc .set').first().click();
  await expect(page.locator('#timer')).toHaveClass(/show/);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  const w = page.viewportSize().width;
  expect(sw).toBeLessThanOrEqual(w);
});
