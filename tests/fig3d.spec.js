const { test, expect } = require('@playwright/test');

/* Bật WebGL phần mềm (SwiftShader) cho Chromium headless; trình khác giữ nguyên. */
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
test.use({
  launchOptions: [async ({ launchOptions, browserName }, use) => {
    await use(browserName === 'chromium' ? { ...launchOptions, args: [...(launchOptions.args || []), ...GL] } : launchOptions);
  }, { scope: 'worker' }],
});

const SAMPLES = [
  { tab: 'nguc', id: 'nguc|b', vw: 'Nhìn ngang' },
  { tab: 'vai', id: 'vai|b', vw: 'Nhìn chính diện' },
  { tab: 'chan', id: 'chan|a', vw: 'Nhìn ngang' },
];
const fig = (page, id) => page.locator(`figure.anim[data-a="${id}"]`);

async function open(page, hash = '') {
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await page.goto('/?test' + hash);
  await page.waitForFunction(() => window.MFT && window.MFT.fig3d && window.MFT.fig3d.ready);
  const gl = await page.evaluate(() => window.MFT.fig3d.supported);
  return { errs, gl };
}
async function show(page, s) {
  await page.evaluate(t => { location.hash = t; }, s.tab);
  const f = fig(page, s.id);
  await f.scrollIntoViewIfNeeded();
  return f;
}

test('3 bài mẫu hiện hình 3D (hoặc giữ 2D khi không có WebGL), bài khác vẫn 2D', async ({ page }) => {
  const { errs, gl } = await open(page);
  for (const s of SAMPLES) {
    const f = await show(page, s);
    if (gl) {
      await expect(f.locator('canvas')).toBeVisible();
      await expect(f.locator('.sv')).toBeHidden();
      await expect(f).toHaveAttribute('data-f3', '3d');
      await expect(f.locator('.vw')).toHaveText(s.vw);
      await expect.poll(() => page.evaluate(id => window.MFT.fig3d.frames(id), s.id)).toBeGreaterThan(0);
    } else {
      await expect(f.locator('.sv svg')).toBeVisible();
    }
  }
  // các bài khác không có canvas
  expect(await page.locator('figure.anim:not([data-a="nguc|b"]):not([data-a="vai|b"]):not([data-a="chan|a"]) canvas').count()).toBe(0);
  await page.evaluate(() => { location.hash = 'nguc'; });
  await expect(fig(page, 'nguc|a').locator('.sv svg')).toBeVisible();
  expect(errs).toEqual([]);
});

test('tay cầm đúng tạ, chân trên sàn, không xuyên ghế ở mọi pha', async ({ page }) => {
  const { gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  for (const s of SAMPLES) {
    const c = await page.evaluate(id => window.MFT.fig3d.check(id), s.id);
    expect(c.hand, s.id + ' tay lệch tạ').toBeLessThan(0.6);
    expect(c.foot, s.id + ' chân rời sàn').toBeLessThan(0.6);
    expect(c.pen, s.id + ' xuyên ghế/dụng cụ').toBeLessThan(0.8);
  }
});

test('vuốt ngang xoay camera, nút Trước/Bên/Trên đổi nhãn góc nhìn', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  const f = await show(page, SAMPLES[0]);
  const cv = f.locator('canvas');
  const yaw0 = Number(await f.getAttribute('data-yaw'));
  const b = await cv.boundingBox();
  const y = b.y + b.height / 2;
  await page.mouse.move(b.x + b.width * 0.3, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(b.x + b.width * 0.3 + i * 15, y + 2);
  await page.mouse.up();
  const yaw1 = Number(await f.getAttribute('data-yaw'));
  expect(Math.abs(yaw1 - yaw0)).toBeGreaterThan(20);
  await expect(f.locator('.vw')).toHaveText('Xoay tự do');
  // kéo dọc không xoay
  await page.mouse.move(b.x + b.width / 2, b.y + 40);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 3, b.y + 120, { steps: 6 });
  await page.mouse.up();
  expect(Number(await f.getAttribute('data-yaw'))).toBe(yaw1);

  const btn = n => f.getByRole('button', { name: n, exact: true });
  for (const n of ['Trước', 'Bên', 'Trên']) {
    const bb = await btn(n).boundingBox();
    expect(bb.height).toBeGreaterThanOrEqual(44);
  }
  await btn('Trước').click();
  await expect(f.locator('.vw')).toHaveText('Nhìn chính diện');
  await btn('Trên').click();
  await expect(f.locator('.vw')).toHaveText('Nhìn từ trên xuống');
  await btn('Bên').click();
  await expect(f.locator('.vw')).toHaveText('Nhìn ngang');
  expect(errs).toEqual([]);
});

test('nút 2D/3D chuyển hình và giữ sau khi tải lại', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  let f = await show(page, SAMPLES[1]);
  const t = f.locator('.f3t');
  const tb = await t.boundingBox();
  expect(tb.height).toBeGreaterThanOrEqual(44);
  await t.click();
  await expect(f).toHaveAttribute('data-f3', '2d');
  await expect(f.locator('.sv svg')).toBeVisible();
  await expect(f.locator('canvas')).toBeHidden();
  await expect(f.locator('.vw')).toHaveText('Nhìn chính diện');
  expect(await page.evaluate(() => window.MFT.load('fig3d'))).toMatchObject({ on: false });
  await page.reload();
  await page.waitForFunction(() => window.MFT && window.MFT.fig3d && window.MFT.fig3d.ready);
  f = await show(page, SAMPLES[1]);
  await expect(f).toHaveAttribute('data-f3', '2d');
  await expect(f.locator('.sv svg')).toBeVisible();
  await f.locator('.f3t').click();
  await expect(f).toHaveAttribute('data-f3', '3d');
  await expect(f.locator('canvas')).toBeVisible();
  // không chạm dữ liệu thật
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => !k.startsWith('test:')))).toEqual([]);
  expect(errs).toEqual([]);
});

test('Tạm dừng: thời gian và tư thế 3D đứng yên; Xem chậm vẫn chạy', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  const s = SAMPLES[2];
  const f = await show(page, s);
  const el = () => page.evaluate(id => window.MFT.ANS.find(a => a.fig.dataset.a === id).el, s.id);
  await expect.poll(el).toBeGreaterThan(0.3);
  await f.locator('.play').click();
  const e1 = await el(), k1 = await f.getAttribute('data-k');
  await page.waitForTimeout(600);
  expect(await el()).toBe(e1);
  expect(await f.getAttribute('data-k')).toBe(k1);
  await f.locator('.play').click();
  await f.locator('.spd').click();
  const e2 = await el();
  await page.waitForTimeout(600);
  expect(await el()).toBeGreaterThan(e2);
  await expect(f.locator('.ph')).not.toHaveText('');
  const perf = await page.evaluate(() => window.MFT.fig3d.perf());
  console.log('fig3d perf', JSON.stringify(perf));
  expect(errs).toEqual([]);
});

test('bật giảm chuyển động thì giữ hình 2D, module 3D không gây lỗi', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.stack || e)));
  await page.goto('/?test');
  await page.waitForLoadState('load');
  await page.waitForTimeout(300);
  const f = fig(page, 'nguc|b');
  await f.scrollIntoViewIfNeeded();
  await expect(f.locator('.sv svg')).toBeVisible();
  expect(await page.locator('figure.anim canvas').count()).toBe(0);
  // Lỗi có sẵn trong app.js (ANIM.nguc.e.B thiếu `l` khi vẽ bóng mờ lúc dừng) nằm ngoài vùng việc C; chỉ bắt lỗi từ fig3d.js.
  expect(errs.filter(e => /fig3d|three/.test(e))).toEqual([]);
  const ready = await page.evaluate(() => !window.MFT || !window.MFT.fig3d || window.MFT.fig3d.supported === false);
  expect(ready).toBe(true);
});
