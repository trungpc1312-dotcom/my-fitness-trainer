const { test, expect } = require('@playwright/test');

/* Mục M (phần còn lại): M2 một chân, M4 nút "Trước", M5 nắm tạ vai|b + chan|a, M6 hai tạ ngang bằng. WebGL phần mềm như tests/skin.spec.js. */
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
test.use({
  launchOptions: [async ({ launchOptions, browserName }, use) => {
    await use(browserName === 'chromium' ? { ...launchOptions, args: [...(launchOptions.args || []), ...GL] } : launchOptions);
  }, { scope: 'worker' }],
});
test.setTimeout(240000);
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
  return f;
}

test('M2: móc đùi cáp — chỉ chân đang móc (trái) tô đỏ và hiện tên cơ; chân trụ để màu da', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  await show(page, 'chan|d');
  const r = await page.evaluate(() => {
    const A = window.MFT.fig3d, F = A.figs['chan|d'], d = A._d(), mw = F.g.anat.mesh.geometry.getAttribute('mw').array;
    const o = { L: 0, R: 0, L2: 0, R2: 0 }, sk = d.layers.skin, sh = d.layers.shorts;
    for (let i = sk.v0; i < sh.v0 + sh.nv; i++) { const s = d.pos[i * 3] >= 0 ? 'L' : 'R'; if (mw[i * 4] > 127) o[s]++; if (mw[i * 4 + 1] > 127) o[s + 2]++; }
    A.phase('chan|d', 0); F.anim = null; F.cam.yaw = 180; F.cam.pitch = 8; F.dirty = true;
    /* chạm đùi sau hai chân: vị trí giữa đùi trên màn hình */
    const m = A._pose('chan|d', 0), rc = F.wrap.getBoundingClientRect(), J = d.m.joints, B = d.m.bones, tap = {};
    A.seen('chan|d');
    for (const [s, n] of [[0, 'L'], [1, 'R']]) {
      const e = m[B.indexOf('th' + n)].elements, h = J.hip[s], k = J.kn[s], p = h.map((v, c) => v + (k[c] - v) * .72), w = [0, 1, 2].map(c => e[c] * p[0] + e[4 + c] * p[1] + e[8 + c] * p[2] + e[12 + c]);
      const v = F.g.cam.position.clone().set(...w).project(F.g.cam); tap[n] = A.label('chan|d', rc.left + (v.x + 1) / 2 * rc.width, rc.top + (1 - v.y) / 2 * rc.height);
    }
    return { o, tap };
  });
  console.log('một chân', JSON.stringify(r));
  expect(r.o.L).toBeGreaterThan(150); expect(r.o.L2).toBeGreaterThan(50);
  expect(r.o.R + r.o.R2, 'chân trụ còn tô màu').toBe(0);
  expect(r.tap.L).toBe('Đùi sau · cơ chính'); expect(r.tap.R, 'chân trụ không phải cơ đang tập').toBe('');
  expect(errs).toEqual([]);
});

test('M4: nút "Trước" ở mọi bài thấy người và cơ chính, người nằm trong khung', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  const ids = await page.evaluate(() => Object.keys(window.MFT.fig3d.figs)), bad = [];
  expect(ids.length).toBeGreaterThanOrEqual(31);
  for (const id of ids) {
    const f = await show(page, id);
    await f.locator('.cv[data-v="f"]').click(); await page.waitForTimeout(450);
    await expect(f.locator('.cv[data-v="f"]')).toHaveAttribute('aria-pressed', 'true');
    const r = await page.evaluate(id => {
      const A = window.MFT.fig3d, F = A.figs[id], d = A._d(), R = F.cfg.roles, o = { yaw: Math.round(F.cam.yaw), main: [], body: [], edge: 0 };
      for (const k of [0, 1]) {
        A.phase(id, k); const s = A.seen(id); let m = 0, t = 0; for (const g in s) { t += s[g]; const q = d.groups.find(x => x.k === g); if (q && R[q.role] === 1) m += s[g]; } o.main.push(m); o.body.push(t);
        const M = A._pose(id, k), p = [0, 0, 0], v = F.g.cam.position.clone(); F.g.cam.updateMatrixWorld();
        for (let i = 0; i < d.nv; i += 7) { A._skin(i, M, p); v.set(...p).project(F.g.cam); o.edge = Math.max(o.edge, Math.abs(v.x), Math.abs(v.y)); }
      }
      return o;
    }, id);
    console.log('trước', id, JSON.stringify(r));
    /* đo ở nửa độ phân giải: thấy phần lớn người; cơ chính thấy ở cả hai pha và rõ ở ít nhất một pha */
    if (Math.min(...r.body) < 1000 || Math.min(...r.main) < 10 || Math.max(...r.main) < 25 || r.edge > .97) bad.push(id + ' ' + JSON.stringify(r));
  }
  expect(bad).toEqual([]); expect(errs).toEqual([]);
});

test('M5: nâng tạ ngang và squat — bàn tay ôm cán tạ/thanh đòn bằng J.hold, tạ vẽ trùng chỗ nắm', async ({ page }) => {
  const { gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  for (const id of ['vai|b', 'chan|a']) {
    await show(page, id);
    for (const k of [0, .5, 1]) {
      const g = await page.evaluate(([i, k]) => window.MFT.fig3d.gripAngles(i, k), [id, k]);
      console.log('nắm', id, k, JSON.stringify(g));
      expect(g.length, id + ' chưa có J.hold').toBe(2);
      for (const h of g) { expect(h.fold, `${id}@${k} ngón gập`).toBeGreaterThan(90); expect(h.pen, `${id}@${k} ngón lún vào tay cầm`).toBeLessThan(.4); expect(h.thumb, `${id}@${k} ngón cái hở`).toBeLessThan(2); }
    }
    const e = await page.evaluate(id => {
      const A = window.MFT.fig3d, F = A.figs[id]; let c = 0, a = 1;
      for (const k of [0, 1]) { A.phase(id, k); A.seen(id); const J = A._J(id, k);
        J.hold.forEach((h, i) => { const m = F.g.E.db ? F.g.E.db[i] : F.g.E.bar, p = m.position.clone(), ax = p.clone().set(1, 0, 0).applyQuaternion(m.quaternion), w = h.c.clone().sub(p); w.addScaledVector(ax, -w.dot(ax)); c = Math.max(c, w.length()); a = Math.min(a, Math.abs(ax.dot(h.ax))); }); }
      return { c, a };
    }, id);
    expect(e.c, id + ' tạ lệch chỗ nắm').toBeLessThan(.05); expect(e.a, id + ' tạ lệch trục').toBeGreaterThan(.999);
  }
});

test('M6: đẩy tạ đơn ghế dốc — hai tạ nằm ngang, cao bằng nhau suốt lượt', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => { let tilt = 0, dy = 0; for (let f = 0; f <= 20; f++) { const J = window.MFT3D_PUSH.J('nguc|c', f / 20); J.db.forEach(d => { tilt = Math.max(tilt, Math.asin(Math.min(1, Math.abs(d.ax.y))) * 180 / Math.PI); }); dy = Math.max(dy, Math.abs(J.db[0].c.y - J.db[1].c.y)); } return { tilt, dy }; });
  console.log('tạ ngang', JSON.stringify(r));
  expect(r.tilt).toBeLessThan(2); expect(r.dy).toBeLessThan(.1);
});
