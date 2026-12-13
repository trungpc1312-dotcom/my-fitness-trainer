const { test, expect } = require('@playwright/test');

/* Mục J1: hình 3D cho Ngực a, c, d, e và Tay sau a, b, c (js/pose3d/push.js). Tiêu chí 22–23.
   WebGL phần mềm như tests/skin.spec.js. */
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
test.use({
  launchOptions: [async ({ launchOptions, browserName }, use) => {
    await use(browserName === 'chromium' ? { ...launchOptions, args: [...(launchOptions.args || []), ...GL] } : launchOptions);
  }, { scope: 'worker' }],
});
test.setTimeout(240000);

const EX = [
  { id: 'nguc|a', main: 'chest', name: 'Ngực lớn', view: 'f' },
  { id: 'nguc|c', main: 'chest', name: 'Ngực lớn', view: 'f' },
  { id: 'nguc|d', main: 'chest', name: 'Ngực lớn', view: 'f' },
  { id: 'nguc|e', main: 'chest', name: 'Ngực lớn', view: 'f' },
];
const fig = (page, id) => page.locator(`figure.anim[data-a="${id}"]`);
async function open(page) {
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await page.goto('/?test');
  await page.waitForFunction(() => window.MFT && window.MFT.fig3d && window.MFT.fig3d.ready);
  return { errs, gl: await page.evaluate(() => window.MFT.fig3d.supported) };
}
async function show(page, id) {
  await page.evaluate(t => { location.hash = t; }, id.split('|')[0]);
  const f = fig(page, id);
  await f.scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(i => window.MFT.fig3d.isAnat(i), id), { timeout: 60000 }).toBe(true);
  await f.locator('.play').click();
  await page.waitForTimeout(150);
  return f;
}

/* khớp và dụng cụ của tư thế qua 21 pha (toạ độ thế giới, đơn vị engine) */
const poses = (page, id) => page.evaluate(id => {
  const X = window.MFT3D_PUSH, o = [];
  const a = v => v && [v.x, v.y, v.z];
  for (let f = 0; f <= 20; f++) {
    const J = X.J(id, f / 20);
    o.push({ pc: a(J.pc), u: a(J.u), head: a(J.head), sh: J.sh.map(a), el: J.el.map(a), wr: J.wr.map(a), an: J.an.map(a), hp: J.hp.map(a), grip: (J.grip || []).slice(0, 2).map(a) });
  }
  return o;
}, id);

/* da (cả quần, tóc) chui vào ghế/máy/tạ: độ sâu lớn nhất qua 21 pha.
   Khối có ex = 'hand' bỏ qua bàn tay (chỗ cầm), ex = 'arm' bỏ qua cả cẳng tay. */
const skinPen = (page, id) => page.evaluate(id => {
  const A = window.MFT.fig3d, d = A._d(), X = window.MFT3D_PUSH;
  const BONES = ['torso', 'head', ...['L', 'R'].flatMap(s => ['ua', 'fa', 'faA', 'faB', 'hand', 'fing', 'th', 'sn', 'foot'].map(b => b + s))];
  const isHand = new Set(['handL', 'fingL', 'handR', 'fingR'].map(b => BONES.indexOf(b)));
  const isFa = new Set(['faL', 'faAL', 'faBL', 'faR', 'faAR', 'faBR'].map(b => BONES.indexOf(b)));
  const end = d.layers.sclera ? d.layers.sclera.v0 : d.nv, dom = new Uint8Array(end);
  for (let i = 0; i < end; i++) { let b = 0, w = -1; for (let k = 0; k < 4; k++) if (d.sw[i * 4 + k] > w) { w = d.sw[i * 4 + k]; b = d.si[i * 4 + k]; } dom[i] = b; }
  let worst = 0, at = null; const p = [0, 0, 0];
  for (let f = 0; f <= 20; f++) {
    const mats = A._pose(id, f / 20), S = X.solids(id, f / 20);
    for (let i = 0; i < end; i++) {
      A._skin(i, mats, p);
      for (let s = 0; s < S.length; s++) {
        const q = S[s];
        if (q.ex && isHand.has(dom[i])) continue;
        if (q.ex === 'arm' && isFa.has(dom[i])) continue;
        let dep;
        if (q.t === 'box') {
          const r = [p[0] - q.c[0], p[1] - q.c[1], p[2] - q.c[2]];
          dep = 1e9;
          for (let a = 0; a < 3; a++) { const l = r[0] * q.ax[a][0] + r[1] * q.ax[a][1] + r[2] * q.ax[a][2]; dep = Math.min(dep, q.h[a] - Math.abs(l)); }
        } else {
          const ab = [q.b[0] - q.a[0], q.b[1] - q.a[1], q.b[2] - q.a[2]], L = Math.hypot(...ab), n = ab.map(v => v / L);
          const r = [p[0] - q.a[0], p[1] - q.a[1], p[2] - q.a[2]], t = r[0] * n[0] + r[1] * n[1] + r[2] * n[2];
          const dd = Math.sqrt(Math.max(0, r[0] ** 2 + r[1] ** 2 + r[2] ** 2 - t * t));
          dep = Math.min(q.r - dd, t, L - t);
        }
        if (dep > worst) { worst = dep; at = { f, solid: q.name || s, bone: BONES[dom[i]] || dom[i] }; }
      }
    }
  }
  return { pen: +worst.toFixed(2), at };
}, id);

const deg = (a, b) => { const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], l = Math.hypot(...a) * Math.hypot(...b); return Math.acos(Math.max(-1, Math.min(1, d / l))) * 180 / Math.PI; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dist = (a, b) => Math.hypot(...sub(a, b));
const spread = g => Math.abs(g[0][0] - g[1][0]);

test('22: 4 bài ngực có hình 3D, check() đạt, không NaN qua 21 pha', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  for (const s of EX) {
    const f = await show(page, s.id);
    await expect(f).toHaveAttribute('data-f3', '3d');
    const c = await page.evaluate(id => window.MFT.fig3d.check(id), s.id);
    expect(c.hand, s.id + ' tay không tới chỗ cầm').toBeLessThanOrEqual(0.05);
    expect(c.foot, s.id + ' chân không chạm sàn').toBeLessThanOrEqual(0.05);
    expect(c.pen, s.id).toBe(0);
    const P = await poses(page, s.id);
    expect(JSON.stringify(P).includes('null'), s.id + ' có NaN').toBe(false);
    expect(P.flatMap(q => [q.pc, ...q.el, ...q.wr, ...q.grip]).flat().every(Number.isFinite), s.id + ' có NaN').toBe(true);
  }
  expect(errs).toEqual([]);
});

test('22: da không rách, tay nắm đúng dụng cụ, chân trên sàn, không xuyên ghế/máy/tạ', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  for (const s of EX) {
    await show(page, s.id);
    const r = await page.evaluate(id => window.MFT.fig3d.stretch(id), s.id);
    console.log('giãn', s.id, JSON.stringify({ ...r, worst: undefined, worstIn: undefined }));
    expect(r.nan, s.id + ' NaN').toBe(false);
    expect(r.phases).toBe(21);
    for (const k of ['shoulder', 'hip', 'knee', 'neck']) expect(r[k], `${s.id} da vùng ${k}`).toBeLessThanOrEqual(2.5);
    expect(r.shorts, s.id + ' quần giãn quá').toBeLessThanOrEqual(4);
    expect(r.shortsIn, s.id + ' quần chui vào da').toBeLessThan(2.5);
    expect(r.grip, s.id + ' bàn tay lệch chỗ cầm').toBeLessThan(3);
    expect(Math.abs(r.sole), s.id + ' bàn chân không trên sàn').toBeLessThan(1.2);
    const q = await skinPen(page, s.id);
    console.log('xuyên', s.id, JSON.stringify(q));
    expect(q.pen, `${s.id} da xuyên ${JSON.stringify(q.at)}`).toBeLessThanOrEqual(1.5);
  }
  expect(errs).toEqual([]);
});

test('22: động tác A → B đúng hướng, đúng kỹ thuật', async ({ page }) => {
  const { errs } = await open(page);
  await page.waitForFunction(() => window.MFT3D_PUSH);
  const P = {};
  for (const s of EX) P[s.id] = await poses(page, s.id);
  const A = id => P[id][0], B = id => P[id][20];

  // Ngực a — ép máy bướm: mở ngang thân → hai tay gặp trước ngực, cùng độ cao, khuỷu hơi cong
  let a = A('nguc|a'), b = B('nguc|a');
  expect(spread(a.grip)).toBeGreaterThan(80);
  expect(spread(b.grip)).toBeLessThan(16);
  expect(b.grip[0][2] - a.grip[0][2]).toBeGreaterThan(25); // tay ra trước ngực
  expect(Math.abs(b.grip[0][1] - a.grip[0][1])).toBeLessThan(4);
  for (const q of P['nguc|a']) { const bend = 180 - deg(sub(q.sh[0], q.el[0]), sub(q.wr[0], q.el[0])); expect(bend).toBeGreaterThan(8); expect(bend).toBeLessThan(45); }

  // Ngực c — ghế dốc 30°: trên cao tạ gần nhau → hạ tới ngang ngực, cẳng tay thẳng đứng
  a = A('nguc|c'); b = B('nguc|c');
  expect(Math.abs(deg(a.u, [0, 1, 0]) - 60)).toBeLessThan(2);
  expect(a.grip[0][1] - b.grip[0][1]).toBeGreaterThan(20);
  expect(spread(a.grip)).toBeLessThan(spread(b.grip) - 10);
  expect(deg(sub(b.wr[0], b.el[0]), [0, 1, 0])).toBeLessThan(25);

  // Ngực d — cáp thấp lên cao: tay thấp mở rộng → gặp nhau ngang cằm
  a = A('nguc|d'); b = B('nguc|d');
  expect(a.grip[0][1]).toBeLessThan(a.pc[1] + 12);
  expect(spread(a.grip)).toBeGreaterThan(50);
  expect(spread(b.grip)).toBeLessThanOrEqual(17); // hai nắm tay chạm nhau
  expect(b.grip[0][1]).toBeGreaterThan(b.sh[0][1]);
  expect(b.grip[0][1]).toBeLessThan(b.head[1] + 2);
  expect(Math.abs(a.an[0][2] - a.an[1][2])).toBeGreaterThan(15); // chân trước chân sau

  // Ngực e — máy đẩy ngực: tay cầm ngang giữa ngực → đẩy ra trước, gần thẳng nhưng không khoá
  a = A('nguc|e'); b = B('nguc|e');
  expect(b.grip[0][2] - a.grip[0][2]).toBeGreaterThan(25);
  expect(Math.abs(b.grip[0][1] - a.grip[0][1])).toBeLessThan(10);
  expect(a.grip[0][1]).toBeLessThan(a.sh[0][1]);
  { const r = dist(b.sh[0], b.wr[0]) / (20.75 + 19.27); expect(r).toBeGreaterThan(0.9); expect(r).toBeLessThan(0.995); }

  expect(errs).toEqual([]);
});

test('23: chạm cơ chính của 4 bài ngực hiện tên + "cơ chính"', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  for (const s of EX) {
    await show(page, s.id);
    await page.evaluate(([id, v]) => window.MFT.fig3d.setView(id, v), [s.id, s.view]);
    await page.waitForTimeout(450);
    const p = await page.evaluate(([id, k]) => window.MFT.fig3d.spot(id, k), [s.id, s.main]);
    expect(p, s.id + ' không thấy cơ chính').toBeTruthy();
    const t = await page.evaluate(([id, x, y]) => window.MFT.fig3d.label(id, x, y), [s.id, p.x, p.y]);
    expect(t, s.id).toBe(s.name + ' · cơ chính');
  }
  expect(errs).toEqual([]);
});
