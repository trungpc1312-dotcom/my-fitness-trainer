const { test, expect } = require('@playwright/test');

/* Mục M1 (cơ thể cân đối) + M3 (vai khi tay giơ cao / ra trước). WebGL phần mềm như tests/skin.spec.js. */
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
test.use({
  launchOptions: [async ({ launchOptions, browserName }, use) => {
    await use(browserName === 'chromium' ? { ...launchOptions, args: [...(launchOptions.args || []), ...GL] } : launchOptions);
  }, { scope: 'worker' }],
});
test.setTimeout(120000);

async function open(page) {
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto('/?test');
  await page.waitForFunction(() => window.MFT && window.MFT.fig3d && window.MFT.fig3d.ready);
  const gl = await page.evaluate(() => window.MFT.fig3d.supported);
  if (gl) await expect.poll(() => page.evaluate(() => window.MFT.fig3d.anat), { timeout: 30000 }).toBe('ok');
  return { errs, gl };
}
async function show(page, id) {
  await page.evaluate(t => { location.hash = t; }, id.split('|')[0]);
  const f = page.locator(`figure.anim[data-a="${id}"]`);
  await f.scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(id => window.MFT.fig3d.isAnat(id), id), { timeout: 40000 }).toBe(true);
  await f.locator('.play').click();
  await page.waitForTimeout(150);
  return f;
}

/* mục tiêu trong spec.md (cm) */
const GOAL = { bapTay: [35, 37], cangTay: [29, 31], duiLon: [57, 60], duiGiua: [51, 54], bapChan: [37, 39], co: [38, 40], nguc: [102, 106], eo: [76, 80], hong: [95, 99], vai: [49, 51] };

test('M1: chu vi tay, chân, thân trên lưới da lúc nghỉ nằm trong khoảng cân đối; khớp và bàn tay giữ nhỏ gọn', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  const r = await page.evaluate(async () => {
    const g = await import('/tools/anat/girth.mjs'), d = window.MFT.fig3d._d(), sk = d.layers.skin, sh = d.layers.shorts, J = d.m.joints;
    const mesh = g.girths(d.pos, d.idx.slice(sk.start, sk.start + sk.count), J), shorts = d.idx.slice(sh.start, sh.start + sh.count);
    /* da trong quần đã bỏ: hông và đùi lớn nhất lấy số đo lúc dựng (da đầy đủ); vải quần đo được phải ôm ngoài số đó một chút */
    return { mesh, full: d.m.girth, clothHip: Math.max(...[.88, .9, .92, .94].map(y => (g.loopAt(d.pos, shorts, [0, y, -.02], [0, 1, 0]) || { g: 0 }).g)) };
  });
  console.log('số đo', JSON.stringify(r));
  const v = { ...r.mesh, hong: r.full.hong, duiLon: r.full.duiLon };
  for (const k in GOAL) { expect(v[k], `${k} ${v[k]} cm`).toBeGreaterThanOrEqual(GOAL[k][0]); expect(v[k], `${k} ${v[k]} cm`).toBeLessThanOrEqual(GOAL[k][1]); }
  for (const k of ['bapTay', 'cangTay', 'duiGiua', 'bapChan', 'co', 'nguc', 'eo', 'vai']) expect(Math.abs(r.mesh[k] - r.full[k]), k + ' lưới giảm chi tiết lệch số lúc dựng').toBeLessThan(.6);
  expect(r.clothHip).toBeGreaterThan(r.full.hong); expect(r.clothHip).toBeLessThan(r.full.hong + 9);
  /* cổ tay, cổ chân giữ nguyên so với trước (16,1 và 19,5) */
  expect(Math.abs(v.coTay - 16.1)).toBeLessThan(.6); expect(Math.abs(v.coChan - 19.5)).toBeLessThan(.6);
  expect(errs).toEqual([]);
});

test('M1: dữ liệu mô hình không phình (≤ 2 MB gzip, tam giác không quá +10%)', async ({ page, request }) => {
  const zlib = require('zlib');
  const [b, j] = await Promise.all(['bin', 'json'].map(async x => (await request.get('/vendor/anat/body.' + x)).body()));
  expect(zlib.gzipSync(b).length + zlib.gzipSync(j).length).toBeLessThan(2 * 1024 * 1024);
  expect(JSON.parse(j.toString()).tris).toBeLessThan(76726 * 1.1);
});

test('M3: đẩy vai — vai trước nằm phía trước, thấy đỏ khi nhìn từ trước ở cả hai pha', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  const id = 'vai|a';
  await show(page, id);
  for (const k of [0, 1]) {
    const r = await page.evaluate(([id, k]) => {
      const A = window.MFT.fig3d, F = A.figs[id]; A.phase(id, k); F.anim = null; F.cam.yaw = 0; F.cam.pitch = 5;
      const seen = A.seen(id), spot = A.spot(id, 'fdelt');
      /* vai trước sau khi giơ tay: trung bình pháp tuyến da vẫn hướng ra trước ngực */
      const d = A._d(), gi = d.groups.findIndex(g => g.k === 'fdelt'), m = A._pose(id, k), nr = d.geo.getAttribute('normal'); let z = 0, n = 0;
      const C = m[0].elements; for (let i = 0; i < d.nv; i++) if (d.gid[i] === gi) { let o = [0, 0, 0]; for (let q = 0; q < 4; q++) { const w = d.sw[i * 4 + q]; if (!w) continue; const e = m[d.si[i * 4 + q]].elements; for (let c = 0; c < 3; c++) o[c] += w * (e[c] * nr.getX(i) + e[4 + c] * nr.getY(i) + e[8 + c] * nr.getZ(i)); } const l = Math.hypot(...o), f = Math.hypot(C[8], C[9], C[10]); z += (o[0] * C[8] + o[1] * C[9] + o[2] * C[10]) / l / f; n++; }
      return { fd: seen.fdelt || 0, body: Object.values(seen).reduce((a, b) => a + b, 0), spot: !!spot, z: z / n };
    }, [id, k]);
    console.log('vai trước', k, JSON.stringify(r));
    expect(r.spot, `pha ${k}: không thấy vai trước`).toBe(true);
    expect(r.fd / r.body, `pha ${k}: vai trước quá nhỏ`).toBeGreaterThan(.006);
    expect(r.z, `pha ${k}: vai trước quay ra sau`).toBeGreaterThan(.15);
  }
  expect(errs).toEqual([]);
});

test('M3: da vai giãn ≤ 2,5 và nách không gấp nếp ở các bài giơ tay cao / đưa tay ra trước', async ({ page }) => {
  const { gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  for (const id of ['vai|a', 'lung|a', 'lung|c', 'lung|e', 'bung|c', 'bung|a']) {
    const r = await page.evaluate(id => ({ s: window.MFT.fig3d.stretch(id).shoulder, f: window.MFT.fig3d.flips(id).flipped }), id);
    console.log('vai', id, JSON.stringify(r));
    expect(r.s, id + ' da vai').toBeLessThanOrEqual(2.5);
    expect(r.f, id + ' nách gấp nếp').toBeLessThanOrEqual(11); // trước đợt M: 7,6–14,8 (vai|a 13,9)
  }
});
