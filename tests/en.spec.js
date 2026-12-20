const { test, expect } = require('@playwright/test');
// Tên tiếng Anh đi kèm tên bài (người dùng yêu cầu 20/12)
test('mọi thẻ bài có tên tiếng Anh; đổi bài thì tên tiếng Anh đổi theo; bảng đổi bài có tên tiếng Anh', async ({ page }) => {
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => localStorage.setItem('test:fig3d', JSON.stringify({ on: false })));
  await page.goto('/?test&today=2026-05-01');
  const miss = await page.evaluate(() => [...document.querySelectorAll('article h3')].filter(h => { const p = h.nextElementSibling; return !p || !p.classList.contains('en') || !p.textContent.trim(); }).map(h => h.textContent));
  expect(miss).toEqual([]);
  await expect(page.locator('#n-b p.en')).toHaveText('Barbell bench press');
  await expect(page.locator('#n-b p.en')).toHaveAttribute('lang', 'en');
  await page.evaluate(() => window.MFT.swap.apply('nguc', 'b', 'smith'));
  await expect(page.locator('#n-b p.en')).toHaveText('Smith machine bench press');
  await page.evaluate(() => window.MFT.swap.apply('nguc', 'b', ''));
  await expect(page.locator('#n-b p.en')).toHaveText('Barbell bench press');
  const altMiss = await page.evaluate(() => [...document.querySelectorAll('button[data-alt]:not([data-alt=""]) b')].filter(b => !(b.nextElementSibling && b.nextElementSibling.classList.contains('en'))).map(b => b.textContent));
  expect(altMiss).toEqual([]);
  const w = await page.evaluate(() => document.documentElement.scrollWidth); expect(w).toBeLessThanOrEqual(page.viewportSize().width);
  expect(errs).toEqual([]);
});
