const { test, expect } = require('@playwright/test');
/* Spec mục L (23/12): B hỏi lại khi bấm "Buổi mới"; C đủ 7 tab + mở đúng tab theo lịch; E thẻ bài gọn hơn. */
const no3d = page => page.addInitScript(() => localStorage.setItem('test:fig3d', JSON.stringify({ on: false })));
const errsOf = page => { const e = []; page.on('pageerror', x => e.push(x.message)); return e; };
const D = '2026-12-23'; // thứ Tư

test('B: "Buổi mới" chưa ghi gì thì không hỏi; đã ghi thì hỏi, Giữ lại không mất gì, Xoá mới xoá', async ({ page }) => {
  const errs = errsOf(page); await no3d(page); await page.goto('/?test&today=' + D);
  const v = page.locator('#v-nguc'), box = v.locator('.rcf'), set = v.locator('#n-b button.set');
  await v.locator('.reset').click(); await expect(box).toBeHidden();
  await set.nth(0).click(); await set.nth(1).click(); await page.locator('#tskip').click();
  await v.locator('.reset').click();
  await expect(box).toBeVisible(); await expect(box).toContainText('2 set');
  for (const b of await box.locator('button').all()) { const r = await b.boundingBox(); expect(r.height).toBeGreaterThanOrEqual(44); }
  await box.locator('.rcn').click(); await expect(box).toBeHidden();
  await expect(v.locator('#n-b button.set[aria-pressed=true]')).toHaveCount(2);
  expect(await page.evaluate(d => window.MFT.load('log')['nguc.b'][d].filter(Boolean).length, D)).toBe(2);
  await v.locator('.reset').click(); await box.locator('.rcy').click();
  await expect(v.locator('#n-b button.set[aria-pressed=true]')).toHaveCount(0);
  expect(await page.evaluate(d => (window.MFT.load('log')['nguc.b'] || {})[d], D)).toBeFalsy();
  expect(errs).toEqual([]);
});

test('B: set ghi ở bài thay (đang không hiện) cũng được tính khi hỏi', async ({ page }) => {
  await no3d(page); await page.goto('/?test&today=' + D);
  await page.evaluate(() => window.MFT.swap.apply('nguc', 'b', 'smith'));
  await page.locator('#n-b button.set').first().click(); await page.locator('#tskip').click();
  await page.evaluate(() => window.MFT.swap.apply('nguc', 'b', ''));
  await page.locator('#v-nguc .reset').click();
  await expect(page.locator('#v-nguc .rcf')).toContainText('1 set');
});

test('C: thấy đủ 7 tab cùng lúc, mỗi tab ≥44px, chữ không bị cắt; bấm được từng tab', async ({ page }) => {
  await no3d(page); await page.goto('/?test');
  const w = page.viewportSize().width;
  for (const b of await page.locator('.tabin button').all()) {
    const r = await b.boundingBox(); expect(r.x).toBeGreaterThanOrEqual(0); expect(r.x + r.width).toBeLessThanOrEqual(w + .5);
    expect(r.width).toBeGreaterThanOrEqual(44); expect(r.height).toBeGreaterThanOrEqual(44);
    expect(await b.evaluate(e => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight + 1), await b.textContent()).toBe(true);
    await b.click(); await expect(b).toHaveAttribute('aria-selected', 'true');
  }
  await page.evaluate(() => scrollTo(0, 1500));
  await expect(page.locator('.tabs')).toBeInViewport();
});

test('C: mở app vào đúng tab theo lịch; cùng ngày thì về tab đang xem; Chủ nhật giữ tab gần nhất', async ({ page }) => {
  await no3d(page);
  const sel = page.locator('.tabin button[aria-selected=true]');
  const days = { '2026-12-21': 'nguc', '2026-12-22': 'lung', '2026-12-23': 'vai', '2026-12-24': 'chan', '2026-12-25': 'nguc', '2026-12-26': 'taytruoc' };
  for (const d in days) { await page.goto(`/?test&auto&today=${d}`); await expect(sel, d).toHaveAttribute('data-go', days[d]); }
  await page.locator('.tabin button[data-go="bung"]').click();
  await page.goto('/?test&auto&today=2026-12-26'); await expect(sel).toHaveAttribute('data-go', 'bung');
  await page.goto('/?test&auto&today=2026-12-27'); await expect(sel).toHaveAttribute('data-go', 'bung');
  await page.goto('/?test&auto&today=2026-12-28'); await expect(sel).toHaveAttribute('data-go', 'nguc');
  await page.goto('/?test&auto&today=2026-12-28#chan'); await expect(sel).toHaveAttribute('data-go', 'chan');
});

test('E: thẻ bài gọn: ô set cách hình ≤ 330px, thẻ ≤ 2 màn hình, "Đổi bài" không chiếm hàng riêng, nội dung còn đủ', async ({ page }) => {
  const errs = errsOf(page); await page.goto('/?test');
  await page.waitForFunction(() => window.MFT && window.MFT.fig3d && window.MFT.fig3d.ready);
  const m = await page.evaluate(() => [...document.querySelectorAll('#v-nguc article')].map(a => { const s = a.querySelector('button.set').getBoundingClientRect(), f = a.querySelector('figure').querySelector('.stage').getBoundingClientRect(), b = a.querySelector('.swbtn'), t = a.querySelector('.tag').getBoundingClientRect(), h = a.querySelector('p.en').getBoundingClientRect();
    return { id: a.id, gap: s.top - f.bottom, h: a.offsetHeight, tag: t.top - h.bottom, sw: b ? b.getBoundingClientRect().toJSON() : null, h3: a.querySelector('h3').getBoundingClientRect().toJSON(), n: ['.breath', '.form li', '.meta'].map(q => a.querySelectorAll(q).length) }; }));
  for (const x of m) {
    expect(x.gap, x.id + ' hình → ô set').toBeLessThanOrEqual(330); expect(x.h, x.id + ' cao').toBeLessThanOrEqual(844 * 2);
    expect(x.tag, x.id + ' hàng trống dưới tên').toBeLessThan(20); x.n.forEach(k => expect(k).toBeGreaterThan(0));
    if (x.sw) { expect(x.sw.height).toBeGreaterThanOrEqual(44); expect(x.sw.bottom <= x.h3.top + 1 || x.sw.left >= x.h3.right - 1 || x.sw.bottom <= x.h3.top + 8, x.id + ' nút đè tên').toBe(true); }
  }
  const fig = page.locator('#n-b figure.anim'); await fig.scrollIntoViewIfNeeded();
  if (await page.evaluate(() => window.MFT.fig3d.supported)) {
    const ys = await fig.locator('.f3b button:visible').evaluateAll(b => b.map(x => { const r = x.getBoundingClientRect(); return [Math.round(r.top), r.width, r.height, r.right]; }));
    expect(ys.length).toBe(6); expect(new Set(ys.map(y => y[0])).size, 'nút hình một hàng').toBe(1);
    const box = await fig.boundingBox(); ys.forEach(y => { expect(Math.min(y[1], y[2])).toBeGreaterThanOrEqual(44); expect(y[3]).toBeLessThanOrEqual(box.x + box.width + .5); });
    await fig.locator('.play').click(); await expect(fig.locator('.play')).toHaveAttribute('aria-pressed', 'false');
  }
  await expect(page.locator('#bk')).toContainText('BodyParts3D');
  expect(errs).toEqual([]);
});
