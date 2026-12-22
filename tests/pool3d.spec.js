const { test, expect } = require('@playwright/test');
/* Trình duyệt chỉ giữ một số khung WebGL cùng lúc (Chrome 16). Lướt hết mọi bài 3D trong một lần mở app:
   3D không được tắt, số canvas có trần, quay lại bài đầu vẫn chạy. */
const open = async page => {
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('/?test');
  await page.waitForFunction(() => window.MFT && window.MFT.fig3d && window.MFT.fig3d.ready);
  return errs;
};
const showFig = async (page, id) => {
  await page.evaluate(t => { location.hash = t; }, id.split('|')[0]);
  const f = page.locator(`figure.anim[data-a="${id}"]`); await f.scrollIntoViewIfNeeded();
  await expect(f.locator('canvas')).toBeVisible({ timeout: 20000 });
  const n = await page.evaluate(i => window.MFT.fig3d.frames(i), id);
  await expect.poll(() => page.evaluate(i => window.MFT.fig3d.frames(i), id), { timeout: 20000 }).toBeGreaterThan(n);
  return f;
};

test('lướt qua mọi bài 3D: 3D không tắt, tối đa 8 canvas, quay lại vẫn chạy', async ({ page }) => {
  test.setTimeout(240000);
  const errs = await open(page);
  test.skip(!(await page.evaluate(() => window.MFT.fig3d.supported)), 'không có WebGL');
  const ids = await page.evaluate(() => Object.keys(window.MFT.fig3d.figs));
  expect(ids.length).toBeGreaterThan(16);
  let max = 0;
  for (const id of ids) {
    await showFig(page, id);
    expect(await page.evaluate(() => window.MFT.fig3d.supported), 'sau ' + id).toBe(true);
    max = Math.max(max, await page.locator('figure.anim canvas').count());
  }
  expect(max).toBeLessThanOrEqual(8);
  await showFig(page, ids[0]);
  expect(errs).toEqual([]);
});

test('mất một khung WebGL: chỉ dựng lại hình đó, không tắt 3D cả app', async ({ page }) => {
  const errs = await open(page);
  test.skip(!(await page.evaluate(() => window.MFT.fig3d.supported)), 'không có WebGL');
  const f = await showFig(page, 'nguc|b');
  await f.locator('canvas').evaluate(c => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await page.waitForTimeout(300);
  await showFig(page, 'nguc|b');
  await expect(f).toHaveAttribute('data-f3', '3d');
  expect(await page.evaluate(() => window.MFT.fig3d.supported)).toBe(true);
  expect(errs).toEqual([]);
});
