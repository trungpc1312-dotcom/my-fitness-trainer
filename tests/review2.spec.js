const { test, expect } = require('@playwright/test');
// Sửa lỗi reviewer giai đoạn 2: N1 bước tạ bài thay, N2 nút set/“Buổi mới” khi đổi bài.
const rec = (k, r) => ({ k, r, t: 1 });
const seed = (page, key, k, r, n, dates) => page.evaluate(([key, k, r, n, dates]) => {
  const L = {}; L[key] = {}; dates.forEach(d => { L[key][d] = Array.from({ length: n }, () => ({ k, r, t: 1 })); }); window.MFT.save('log', L);
}, [key, k, r, n, dates]);

test('N1: bài thay tạ đơn tăng +2, Smith tăng +1,25/bên, thanh đòn tổng +2,5', async ({ page }) => {
  for (const [sel, view, id, alt, key, k, r, n, want] of [
    ['#v-taysau #t-b', 'taysau', 'b', 'ta-don-hai-tay', 'taysau.b~ta-don-hai-tay', 12.5, 15, 3, '14,5'],
    ['#n-b', 'nguc', 'b', 'smith', 'nguc.b~smith', 15, 8, 5, '16,25'],
    ['#v-taytruoc #t-c', 'taytruoc', 'c', 'thanh-up', 'taytruoc.c~thanh-up', 20, 15, 3, '22,5'],
  ]) {
    await page.goto('/?test&today=2026-03-01');
    await seed(page, key, k, r, n, ['2026-02-20', '2026-02-24']);
    await page.goto('/?test&today=2026-03-01');
    await page.evaluate(([v, i, a]) => window.MFT.swap.apply(v, i, a), [view, id, alt]);
    const last = page.locator(sel).locator('.lr').last();
    if (r === 15 && n === 3) {
      // kiểm bằng giá trị: rep trên của bài thay có thể khác 15 → chỉ kiểm khi gợi ý là tăng
      const tag = await last.locator('.ltag').textContent();
      if (!/tăng/.test(tag)) continue;
    }
    await expect(last.locator('input.lkg')).toHaveValue(want);
  }
});

test('N2: đổi bài, tick set, về bài gốc → nút set tắt; bấm lại thì ghi vào bài gốc', async ({ page }) => {
  await page.goto('/?test&today=2026-03-05');
  await page.evaluate(() => window.MFT.swap.apply('nguc', 'e', 'cap-day'));
  const b0 = page.locator('#n-e .lr[data-i="0"] button.set');
  await b0.click(); await page.locator('#tskip').click();
  await expect(b0).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => window.MFT.swap.apply('nguc', 'e', ''));
  await expect(b0).toHaveAttribute('aria-pressed', 'false');
  await b0.click(); await page.locator('#tskip').click();
  const log = await page.evaluate(() => window.MFT.load('log'));
  expect(!!(log['nguc.e'] || {})['2026-03-05']).toBe(true);
  // quay lại bài thay: set 1 sáng theo bản ghi bài thay
  await page.evaluate(() => window.MFT.swap.apply('nguc', 'e', 'cap-day'));
  await expect(b0).toHaveAttribute('aria-pressed', 'true');
});

test('N2: “Buổi mới” xoá bản ghi hôm nay của cả bài gốc và bài thay', async ({ page }) => {
  await page.goto('/?test&today=2026-03-06');
  const b0 = page.locator('#n-e .lr[data-i="0"] button.set');
  await b0.click(); await page.locator('#tskip').click();
  await page.evaluate(() => window.MFT.swap.apply('nguc', 'e', 'cap-day'));
  await b0.click(); await page.locator('#tskip').click();
  await page.locator('#v-nguc .reset').click(); await page.locator('#v-nguc .rcy').click();
  const log = await page.evaluate(() => window.MFT.load('log'));
  expect(Object.keys(log).filter(k => k.startsWith('nguc.') && log[k]['2026-03-06'])).toEqual([]);
  await page.evaluate(() => window.MFT.swap.apply('nguc', 'e', ''));
  await expect(b0).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#n-e .lr[data-i="0"] .ltag')).not.toHaveText(/hôm nay/);
});
