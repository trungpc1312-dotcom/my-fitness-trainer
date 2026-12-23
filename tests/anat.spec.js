const { test, expect } = require('@playwright/test');

/* Mục F: hình 3D giải phẫu thật (BodyParts3D). Tiêu chí 13–15.
   WebGL phần mềm (SwiftShader) cho Chromium headless, như tests/fig3d.spec.js. */
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
test.use({
  launchOptions: [async ({ launchOptions, browserName }, use) => {
    await use(browserName === 'chromium' ? { ...launchOptions, args: [...(launchOptions.args || []), ...GL] } : launchOptions);
  }, { scope: 'worker' }],
});
test.setTimeout(90000);

const SAMPLES = [
  { tab: 'nguc', id: 'nguc|b', main: { chest: 'Ngực lớn' } },
  { tab: 'vai', id: 'vai|b', main: { sdelt: 'Vai giữa' } },
  { tab: 'chan', id: 'chan|a', main: { quad: 'Đùi trước', glute: 'Mông lớn' } },
];
const BACK = ['traps', 'lats', 'rdelt', 'lowb', 'glute'];
const fig = (page, id) => page.locator(`figure.anim[data-a="${id}"]`);

async function open(page) {
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await page.goto('/?test');
  await page.waitForFunction(() => window.MFT && window.MFT.fig3d && window.MFT.fig3d.ready);
  const gl = await page.evaluate(() => window.MFT.fig3d.supported);
  return { errs, gl };
}
async function show(page, s) {
  await page.evaluate(t => { location.hash = t; }, s.tab);
  const f = fig(page, s.id);
  await f.scrollIntoViewIfNeeded();
  await expect(f.locator('canvas')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.MFT.fig3d.anat), { timeout: 30000 }).toBe('ok');
  await expect.poll(() => page.evaluate(id => window.MFT.fig3d.isAnat(id), s.id), { timeout: 15000 }).toBe(true);
  return f;
}
/* dừng hình ở một pha cho chắc */
async function freeze(page, f) {
  await f.locator('.play').click();
  await page.waitForTimeout(150);
}

test('13: hình là cơ thể giải phẫu; nhìn từ sau thấy cơ thang, cơ xô, vai sau, cơ dựng sống, mông', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  for (const s of SAMPLES) {
    const f = await show(page, s);
    await freeze(page, f);
    const keys = await page.evaluate(id => window.MFT.fig3d.keys(id), s.id);
    for (const k of BACK) expect(keys, s.id + ' thiếu lưới ' + k).toContain(k);
    expect(await page.evaluate(id => window.MFT.fig3d.tris(id), s.id)).toBeGreaterThan(40000);
    await page.evaluate(id => window.MFT.fig3d.setView(id, 'b'), s.id);
    await expect(f.locator('.vw')).toHaveText('Nhìn từ sau');
    await page.waitForTimeout(500);
    const seen = await page.evaluate(id => window.MFT.fig3d.seen(id), s.id);
    for (const k of BACK) expect(seen[k] || 0, `${s.id} nhìn từ sau không thấy ${k} (${JSON.stringify(seen)})`).toBeGreaterThan(25);
    // cơ xô hai bên tạo chữ V: rộng ở trên, hẹp ở dưới
    const v = await page.evaluate(id => window.MFT.fig3d.spread(id, 'lats'), s.id);
    expect(v.top, s.id + ' cơ xô không tạo chữ V').toBeGreaterThan(v.bottom * 1.3);
  }
  // ghi nguồn mô hình, chữ ≥ 12px
  const c = page.locator('#bk p', { hasText: 'BodyParts3D' }); await c.scrollIntoViewIfNeeded();
  await expect(c).toBeVisible();
  await expect(c).toContainText('BodyParts3D');
  expect(parseFloat(await c.evaluate(e => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(12);
  expect(errs).toEqual([]);
});

test('đầu có da (không còn sọ lộ xương): có lưới da, tóc, mắt; nhìn thấy mặt từ trước, chéo, bên, sau', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  const parts = await page.evaluate(() => window.MFT.fig3d.parts());
  expect(parts.filter(n => /frontal bone|parietal bone|occipital bone|temporal bone|zygomatic|maxilla|mandible|nasal bone|sphenoid/i.test(n))).toEqual([]);
  for (const s of SAMPLES) {
    const f = await show(page, s);
    await freeze(page, f);
    const keys = await page.evaluate(id => window.MFT.fig3d.keys(id), s.id);
    for (const k of ['skin', 'hair', 'sclera', 'iris']) expect(keys, s.id + ' thiếu ' + k).toContain(k);
    for (const v of s.id === 'nguc|b' ? ['t', 's', 'b'] : ['f', 's', 'b']) {
      await page.evaluate(([id, v]) => window.MFT.fig3d.setView(id, v), [s.id, v]);
      await page.waitForTimeout(450);
      const seen = await page.evaluate(id => window.MFT.fig3d.seen(id), s.id);
      expect((seen.skin || 0) + (seen.hair || 0), `${s.id} góc ${v}: không thấy da/tóc đầu`).toBeGreaterThan(40);
    }
  }
  expect(errs).toEqual([]);
});

test('vai giữa giữ khối tròn khi tay ngang vai (nâng tạ sang ngang); vai không dẹt ở 2 bài kia', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  const s = SAMPLES[1];
  const f = await show(page, s);
  await freeze(page, f);
  const px = {};
  for (const v of ['f', 'b']) for (const k of [0, 1]) {
    await page.evaluate(([id, k, v]) => { window.MFT.fig3d.phase(id, k); window.MFT.fig3d.setView(id, v); }, [s.id, k, v]);
    await page.waitForTimeout(500);
    px[v + k] = (await page.evaluate(id => window.MFT.fig3d.seen(id), s.id)).sdelt || 0;
  }
  console.log('vai giữa (điểm ảnh)', JSON.stringify(px));
  for (const v of ['f', 'b']) expect(px[v + 1], `nhìn ${v}: vai giữa lúc tay ngang còn ${px[v + 1]} so với ${px[v + 0]}`).toBeGreaterThanOrEqual(px[v + 0] * 0.7);
  for (const id of ['vai|b', 'nguc|b', 'chan|a']) {
    const b = await page.evaluate(id => [0, .5, 1].map(k => window.MFT.fig3d.bulk(id, 'sdelt', k)), id);
    console.log('độ dày delta', id, JSON.stringify(b));
    for (const x of b) expect(x, id + ' khối delta dẹt').toBeGreaterThanOrEqual(b[0] * 0.75);
    expect((await page.evaluate(id => window.MFT.fig3d.stretch(id), id)).shoulder).toBeLessThanOrEqual(2.5);
  }
  expect(errs).toEqual([]);
});

test('14: hết một lượt — tay cầm tạ, chân trên sàn, cơ không rách/kéo dài bất thường ở vai, hông, gối', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  for (const s of SAMPLES) {
    await show(page, s);
    const c = await page.evaluate(id => window.MFT.fig3d.check(id), s.id);
    expect(c.hand, s.id + ' tay lệch tạ').toBeLessThan(0.6);
    expect(c.foot, s.id + ' chân rời sàn').toBeLessThan(0.6);
    expect(c.pen, s.id + ' xuyên ghế/dụng cụ').toBeLessThan(0.8);
    const r = await page.evaluate(id => window.MFT.fig3d.stretch(id), s.id);
    console.log('stretch', s.id, JSON.stringify(r));
    expect(r.nan, s.id + ' có NaN').toBe(false);
    expect(r.phases).toBe(21);
    for (const k of ['shoulder', 'hip', 'knee', 'neck']) expect(r[k], `${s.id} cạnh tam giác vùng ${k} giãn quá`).toBeLessThanOrEqual(2.5);
    expect(Math.abs(r.sole), s.id + ' lòng bàn chân lệch sàn').toBeLessThan(1.2);
    expect(r.grip, s.id + ' lòng bàn tay xa tạ').toBeLessThan(3.5);
    expect(r.bench, s.id + ' thân chìm vào ghế').toBeLessThan(1.5);
  }
  expect(errs).toEqual([]);
});

test('15: chạm vào cơ chính hiện tên cơ tiếng Việt và "cơ chính"', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  for (const s of SAMPLES) {
    const f = await show(page, s);
    await freeze(page, f);
    for (const [k, name] of Object.entries(s.main)) {
      // góc nhìn thấy rõ cơ đó: mông nhìn từ sau, còn lại góc mặc định/chính diện
      await page.evaluate(([id, v]) => window.MFT.fig3d.setView(id, v), [s.id, k === 'glute' ? 'b' : (k === 'chest' ? 't' : 'f')]);
      await page.waitForTimeout(500);
      const p = await page.evaluate(([id, key]) => window.MFT.fig3d.spot(id, key), [s.id, k]);
      expect(p, `${s.id}: không tìm thấy ${k} trên hình`).toBeTruthy();
      const t = await page.evaluate(([id, x, y]) => window.MFT.fig3d.label(id, x, y), [s.id, p.x, p.y]);
      expect(t).toContain(name);
      expect(t).toContain('cơ chính');
      await expect(f.locator('.m3l')).toHaveText(t);
    }
  }
  expect(errs).toEqual([]);
});

test('tải mô hình giải phẫu lỗi thì giữ người khối, không lỗi JS', async ({ page }) => {
  await page.route('**/vendor/anat/**', r => r.abort());
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  const s = SAMPLES[0];
  await page.evaluate(t => { location.hash = t; }, s.tab);
  const f = fig(page, s.id);
  await f.scrollIntoViewIfNeeded();
  await expect(f.locator('canvas')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.MFT.fig3d.anat), { timeout: 15000 }).toBe('fail');
  expect(await page.evaluate(id => window.MFT.fig3d.isAnat(id), s.id)).toBe(false);
  const n0 = await page.evaluate(id => window.MFT.fig3d.frames(id), s.id);
  await expect.poll(() => page.evaluate(id => window.MFT.fig3d.frames(id), s.id)).toBeGreaterThan(n0);
  await expect(f).toHaveAttribute('data-f3', '3d');
  await expect(f.locator('.f3c')).toBeHidden();
  const c = await page.evaluate(id => window.MFT.fig3d.check(id), s.id);
  expect(c.hand).toBeLessThan(0.6);
  expect(errs).toEqual([]);
});

test('mô hình giải phẫu được service worker cache để chạy offline', async ({ request }) => {
  const sw = await (await request.get('/sw.js')).text();
  expect(sw).toContain('vendor/anat/body.bin');
  expect(sw).toContain('vendor/anat/body.json');
  const bin = await request.get('/vendor/anat/body.bin');
  expect(bin.status()).toBe(200);
  expect((await bin.body()).length).toBeGreaterThan(200000);
});
