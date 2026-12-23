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
  { id: 'nguc|b', main: 'chest', name: 'Ngực lớn', view: 't' },
  { id: 'nguc|c', main: 'chest', name: 'Ngực lớn', view: 'f' },
  { id: 'nguc|d', main: 'chest', name: 'Ngực lớn', view: 'f' },
  { id: 'nguc|e', main: 'chest', name: 'Ngực lớn', view: 'f' },
  { id: 'taysau|a', main: 'tri', name: 'Tay sau', view: 'b' },
  { id: 'taysau|b', main: 'tri', name: 'Tay sau', view: 's' },
  { id: 'taysau|c', main: 'tri', name: 'Tay sau', view: 's' },
];
/* ngưỡng giãn da vai riêng từng bài (nếu cần); mặc định 2,5 */
const SHOULDER = {};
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

test('22: 8 bài đẩy có hình 3D, check() đạt, không NaN qua 21 pha', async ({ page }) => {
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
    for (const k of ['shoulder', 'hip', 'knee', 'neck']) expect(r[k], `${s.id} da vùng ${k}`).toBeLessThanOrEqual(k === 'shoulder' && SHOULDER[s.id] || 2.5);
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
  const elMove = id => Math.max(...P[id].map(q => Math.max(dist(q.el[0], P[id][0].el[0]), dist(q.el[1], P[id][0].el[1]))));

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

  // Tay sau a — đẩy cáp xuống: khuỷu cố định sát sườn; cẳng tay cao hơn song song sàn → duỗi xuống, tách dây ra hai bên đùi
  a = A('taysau|a'); b = B('taysau|a');
  expect(elMove('taysau|a')).toBeLessThan(3);
  expect(a.wr[0][1]).toBeGreaterThan(a.el[0][1]);
  expect(b.grip[0][1]).toBeLessThan(b.el[0][1] - 20);
  expect(spread(b.grip)).toBeGreaterThan(spread(a.grip) + 10);
  expect(Math.abs(a.el[0][0])).toBeLessThan(20);

  // Tay sau b — duỗi qua đầu: bắp tay cạnh đầu đứng yên; tay gập sau đầu → duỗi ra trước theo hướng bắp tay
  a = A('taysau|b'); b = B('taysau|b');
  expect(elMove('taysau|b')).toBeLessThan(3);
  expect(a.el[0][1]).toBeGreaterThan(a.sh[0][1] + 8); // bắp tay giơ cao cạnh đầu
  expect(dist(a.el[0], a.head)).toBeLessThan(22);
  expect(180 - deg(sub(a.sh[0], a.el[0]), sub(a.wr[0], a.el[0]))).toBeGreaterThan(100);
  expect(180 - deg(sub(b.sh[0], b.el[0]), sub(b.wr[0], b.el[0]))).toBeLessThan(20);
  expect(Math.abs(a.an[0][2] - a.an[1][2])).toBeGreaterThan(15);

  // Tay sau c — nằm duỗi tay: cánh tay nghiêng về phía đầu, đứng yên; tạ xuống hai bên đầu ngang tai → duỗi lên
  a = A('taysau|c'); b = B('taysau|c');
  expect(elMove('taysau|c')).toBeLessThan(3);
  expect(b.grip[0][1] - a.grip[0][1]).toBeGreaterThan(25);
  expect(a.grip[0][2]).toBeLessThan(a.head[2] + 4); // tạ ngang/sau tai
  expect(Math.abs(a.grip[0][0])).toBeGreaterThan(11);
  for (const q of P['taysau|c']) expect(q.el[0][2]).toBeLessThan(q.sh[0][2] - 2); // khuỷu hơi về phía đầu
  expect(errs).toEqual([]);
});

test('23: chạm cơ chính của 8 bài đẩy hiện tên + "cơ chính"', async ({ page }) => {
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

/* bàn tay ôm tay cầm (J.hold): điểm giữa lòng bàn tay (da) cách trục tay cầm ≤ bán kính + 1,5 và không lún vào tay cầm;
   đầu ngón không xuyên tay cầm. Đo trên da đã skin, 6 pha. */
const gripFit = (page, id) => page.evaluate((id) => {
  const A = window.MFT.fig3d, d = A._d(), X = window.MFT3D_PUSH, J0 = d.m.joints;
  const BONES = ['torso', 'head', ...['L', 'R'].flatMap(s => ['ua', 'fa', 'faA', 'faB', 'hand', 'fing', 'th', 'sn', 'foot'].map(b => b + s))];
  const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const H = [0, 1].map(s => {
    const wr = J0.wr[s], mcp = J0.mcp[s], ax = nrm(sub(mcp, wr)), pl = J0.palm[s], pn = nrm(sub(pl, ax.map(v => v * dot(pl, ax)))), side = cr(ax, pn);
    const hb = BONES.indexOf('hand' + 'LR'[s]), fb = BONES.indexOf('fing' + 'LR'[s]);
    let palm = -1, best = -1e9; const fing = [];
    for (let i = 0; i < d.nv; i++) {
      let wh = 0, wf = 0; for (let k = 0; k < 4; k++) { if (d.si[i * 4 + k] === hb) wh = d.sw[i * 4 + k]; if (d.si[i * 4 + k] === fb) wf = d.sw[i * 4 + k]; }
      const r = sub([d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2]], wr), a = dot(r, ax) * 82, n = dot(r, pn) * 82, sd = dot(r, side) * 82;
      if (wh > 200 && Math.abs(sd) < 1.2 && a > 6 && a < 8 && n > best) { best = n; palm = i; }
      if (wf > 120) fing.push([i, Math.hypot(...sub([d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2]], mcp))]);
    }
    fing.sort((p, q) => q[1] - p[1]);
    return { palm, tips: fing.slice(0, 40).map(p => p[0]), fing: fing.map(p => p[0]) };
  });
  const o = { palm: 0, palmMin: 1e9, tip: 1e9, fingIn: 0, slide: 0 }, p = [0, 0, 0];
  const dAx = (q, h) => { const w = [q[0] - h.c.x, q[1] - h.c.y, q[2] - h.c.z], ax = [h.ax.x, h.ax.y, h.ax.z], t = dot(w, ax); return Math.sqrt(Math.max(0, dot(w, w) - t * t)); };
  for (let f = 0; f <= 20; f += 4) {
    const J = X.J(id, f / 20), mats = A._pose(id, f / 20);
    if (!J.hold) return null;
    [0, 1].forEach(s => {
      const h = J.hold[s];
      A._skin(H[s].palm, mats, p); const dp = dAx(p, h) - h.r; o.slide = Math.max(o.slide, Math.abs((p[0] - h.c.x) * h.ax.x + (p[1] - h.c.y) * h.ax.y + (p[2] - h.c.z) * h.ax.z)); o.palm = Math.max(o.palm, dp); o.palmMin = Math.min(o.palmMin, dp);
      for (const i of H[s].tips) { A._skin(i, mats, p); o.tip = Math.min(o.tip, dAx(p, h) - h.r); }
      for (const i of H[s].fing) { A._skin(i, mats, p); const w = [p[0] - h.c.x, p[1] - h.c.y, p[2] - h.c.z], t = Math.abs(dot(w, [h.ax.x, h.ax.y, h.ax.z])); if (t < 6) o.fingIn = Math.max(o.fingIn, h.r - dAx(p, h)); }
    });
  }
  for (const k in o) o[k] = +o[k].toFixed(2);
  return o;
}, id);

test('24: tư thế 5 bài Ngực ở đầu/cuối động tác (mục 1–3) và bàn tay ôm tay cầm (mục 4)', async ({ page }) => {
  const { errs, gl } = await open(page);
  await page.waitForFunction(() => window.MFT3D_PUSH);
  const ang = (a, b, c) => 180 - deg(sub(a, b), sub(c, b));
  const P = {};
  for (const id of ['nguc|a', 'nguc|b', 'nguc|d']) P[id] = await poses(page, id);
  // 1. Ép cáp cuối: tay gần duỗi, gặp nhau giữa cằm và ngực trên, cách mặt ~35–45 cm (1 m = 82 đơn vị)
  let b = P['nguc|d'][20];
  const mid = b.grip[0].map((v, i) => (v + b.grip[1][i]) / 2);
  const face = await page.evaluate(() => { const J = window.MFT3D_PUSH.J('nguc|d', 1); return J.head.clone().addScaledVector(J.fw, 8.6).toArray(); });
  const cm = dist(mid, face) / 0.82;
  expect(cm, 'tay–mặt (cm)').toBeGreaterThanOrEqual(35); expect(cm).toBeLessThanOrEqual(46);
  expect(spread(b.grip)).toBeLessThanOrEqual(13);
  expect(mid[1]).toBeGreaterThan(b.sh[0][1]); expect(mid[1]).toBeLessThan(b.head[1] - 6);
  for (const s of [0, 1]) { const e = ang(b.sh[s], b.el[s], b.wr[s]); expect(e, 'khuỷu ép cáp').toBeLessThan(35); expect(e).toBeGreaterThan(8); }
  // 2. Máy bướm: góc khuỷu không đổi (±10°) suốt động tác; cuối: hai tay gặp nhau trước ngực, xa ngực gần một sải tay
  const bends = P['nguc|a'].map(q => ang(q.sh[0], q.el[0], q.wr[0]));
  expect(Math.max(...bends) - Math.min(...bends)).toBeLessThanOrEqual(10);
  expect(Math.min(...bends)).toBeGreaterThan(8); expect(Math.max(...bends)).toBeLessThan(30);
  const ch = await page.evaluate(() => { const J = window.MFT3D_PUSH.J('nguc|a', 1), m = J.grip[0].clone().add(J.grip[1]).multiplyScalar(.5), c = J.pc.clone().addScaledVector(J.u, 31);
    return { axis: m.distanceTo(c), skin: m.distanceTo(c.clone().addScaledVector(J.fw, 11)) }; });
  expect(ch.axis, 'tay–giữa ngực').toBeGreaterThanOrEqual(42);
  expect(ch.skin / 0.82, 'tay–mặt da ngực (cm)').toBeGreaterThanOrEqual(38);
  expect(spread(P['nguc|a'][20].grip)).toBeLessThan(12);
  // 3. Đẩy ngực tạ đòn: nắm ~1,5 lần bề rộng mỏm vai (27 đơn vị), cẳng tay gần thẳng đứng ở đáy, khuỷu 45–65° so với thân
  b = P['nguc|b'][20];
  const w = spread(b.grip) / 27.3;
  expect(w).toBeGreaterThanOrEqual(1.4); expect(w).toBeLessThanOrEqual(1.8);
  expect(deg(sub(b.wr[0], b.el[0]), [0, 1, 0]), 'cẳng tay ở đáy').toBeLessThan(10);
  const abd = deg(sub(b.el[0], b.sh[0]), b.u.map(v => -v));
  expect(abd).toBeGreaterThan(45); expect(abd).toBeLessThan(65);
  // 4. Bàn tay ôm tay cầm
  test.skip(!gl, 'không có WebGL');
  for (const id of EX.map(e => e.id)) {
    await show(page, id);
    const g = await gripFit(page, id);
    console.log('nắm', id, JSON.stringify(g));
    expect(g, id + ' thiếu J.hold').toBeTruthy();
    expect(g.palm, id + ' lòng bàn tay xa tay cầm').toBeLessThanOrEqual(1.5);
    expect(g.palmMin, id + ' tay cầm lún vào lòng bàn tay').toBeGreaterThanOrEqual(-0.3);
    expect(g.tip, id + ' đầu ngón xuyên tay cầm').toBeGreaterThanOrEqual(0);
  }
  expect(errs).toEqual([]);
});

test('24: 8 bài đẩy — ngón tay gập từng đốt quanh tay cầm, ngón cái không đi cứng theo bàn tay', async ({ page }) => {
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('/?test');
  await page.waitForFunction(() => window.MFT && window.MFT.fig3d && window.MFT.fig3d.ready);
  test.skip(!(await page.evaluate(() => window.MFT.fig3d.supported)), 'không có WebGL');
  await page.waitForFunction(() => window.MFT.fig3d.gripAngles && window.MFT.fig3d.gripAngles('nguc|b', 0), null, { timeout: 60000 });
  for (const id of EX.map(e => e.id)) for (const k of [0, 1]) {
    const g = await page.evaluate(([i, k]) => window.MFT.fig3d.gripAngles(i, k), [id, k]);
    for (const h of g) {
      expect(h.fold, `${id}${k} ngón gập quanh tay cầm (độ)`).toBeGreaterThan(90);
      expect(h.pen, `${id}${k} đốt ngón lún vào tay cầm`).toBeLessThan(0.4);
      expect(h.thumb, `${id}${k} đầu ngón cái cách mặt tay cầm`).toBeLessThan(2);
    }
  }
  expect(errs).toEqual([]);
});
