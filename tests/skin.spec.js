const { test, expect } = require('@playwright/test');

/* Mục G: nhân vật có da thịt kiểu hình mẫu. Tiêu chí 16–18. WebGL phần mềm như tests/fig3d.spec.js. */
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
test.use({
  launchOptions: [async ({ launchOptions, browserName }, use) => {
    await use(browserName === 'chromium' ? { ...launchOptions, args: [...(launchOptions.args || []), ...GL] } : launchOptions);
  }, { scope: 'worker' }],
});
test.setTimeout(120000);

const SAMPLES = [
  { tab: 'nguc', id: 'nguc|b', front: 't' },
  { tab: 'vai', id: 'vai|b', front: 'f' },
  { tab: 'chan', id: 'chan|a', front: 'f' },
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
async function show(page, s) {
  await page.evaluate(t => { location.hash = t; }, s.tab);
  const f = fig(page, s.id);
  await f.scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(id => window.MFT.fig3d.isAnat(id), s.id), { timeout: 40000 }).toBe(true);
  await f.locator('.play').click();
  await page.waitForTimeout(150);
  return f;
}
const BONES = /bone|vertebra|clavicle|scapula|sternum|sacrum|humerus|ulna|radius|femur|tibia|fibula|patella|phalanx|metacarpal|metatarsal|carpal|talus|calcaneus|cuboid|cuneiform|navicular|mandible|maxilla/i;

test('16: nhân vật có da, quần short, không lộ xương hay thớ cơ xám; thấy rõ ngực, bụng, vai, lưng qua da', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  expect((await page.evaluate(() => window.MFT.fig3d.parts())).filter(n => BONES.test(n))).toEqual([]);
  for (const s of SAMPLES) {
    await show(page, s);
    const L = await page.evaluate(id => window.MFT.fig3d.layers(id), s.id);
    expect(L.map(x => x.name), s.id).toEqual(['skin', 'shorts', 'hair', 'sclera', 'iris']);
    expect(L.find(x => x.name === 'shorts').tris).toBeGreaterThan(2000);
    // ngực, bụng, vai nhìn từ trước; lưng nhìn từ sau — vùng cơ trên da
    await page.evaluate(([id, v]) => window.MFT.fig3d.setView(id, v), [s.id, s.front]);
    await page.waitForTimeout(450);
    const fr = await page.evaluate(id => window.MFT.fig3d.seen(id), s.id);
    for (const k of ['chest', 'abs', 'fdelt']) expect(fr[k] || 0, `${s.id}: không thấy ${k} (${JSON.stringify(fr)})`).toBeGreaterThan(10);
    await page.evaluate(id => window.MFT.fig3d.setView(id, 'b'), s.id);
    await page.waitForTimeout(450);
    const bk = await page.evaluate(id => window.MFT.fig3d.seen(id), s.id);
    for (const k of ['traps', 'lats']) expect(bk[k] || 0, `${s.id}: không thấy ${k} từ sau`).toBeGreaterThan(10);
  }
  expect(errs).toEqual([]);
});

test('17: cơ chính đỏ có vân thớ, cơ phụ đỏ nhạt; đổi màu nhấn không đổi màu đỏ', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  for (const s of SAMPLES) {
    await show(page, s);
    const t = await page.evaluate(id => window.MFT.fig3d.tint(id), s.id);
    console.log('màu', s.id, JSON.stringify(t));
    const [r, g, b] = t.main;
    expect(r, s.id + ' cơ chính không đỏ').toBeGreaterThan(0.55); // màu tuyến tính: #D8392B ≈ (0,69; 0,04; 0,02)
    expect(g, s.id + ' cơ chính không đỏ').toBeLessThan(0.15);
    expect(b).toBeLessThan(0.12);
    expect(t.fiber, s.id + ' cơ chính thiếu vân thớ').toBeGreaterThan(0.8);
    expect(t.shader).toBe(true);
    if (t.sec) { expect(t.sec[0]).toBeGreaterThan(t.sec[1] + 0.15); expect(t.sec[1]).toBeGreaterThan(g); } // đỏ nhạt hơn
    expect(t.skin[0]).toBeGreaterThan(t.skin[2] + 0.15); // da ấm, không xám
    // đổi màu nhấn app (vàng chanh) → màu đỏ của cơ giữ nguyên
    await page.evaluate(() => document.documentElement.style.setProperty('--hot', '#D4E600'));
    await page.waitForTimeout(300);
    const t2 = await page.evaluate(id => window.MFT.fig3d.tint(id), s.id);
    expect(t2.main).toEqual(t.main);
    await page.evaluate(() => document.documentElement.style.removeProperty('--hot'));
  }
  expect(errs).toEqual([]);
});

test('18: hết một lượt — da và quần không rách, quần không chui vào da, không xuyên tạ/ghế, tay cầm đúng tạ', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  for (const s of SAMPLES) {
    await show(page, s);
    const c = await page.evaluate(id => window.MFT.fig3d.check(id), s.id);
    expect(c.hand).toBeLessThan(0.6); expect(c.foot).toBeLessThan(0.6); expect(c.pen).toBeLessThan(0.8);
    const r = await page.evaluate(id => window.MFT.fig3d.stretch(id), s.id);
    console.log('giãn', s.id, JSON.stringify({ ...r, worst: undefined, worstIn: undefined }));
    expect(r.nan).toBe(false);
    for (const k of ['shoulder', 'hip', 'knee', 'neck']) expect(r[k], `${s.id} da vùng ${k}`).toBeLessThanOrEqual(2.5);
    expect(r.shorts, s.id + ' quần giãn quá').toBeLessThanOrEqual(4); // vải đáy quần căng khi dạng chân trên ghế
    expect(r.shortsIn, s.id + ' quần chui vào da').toBeLessThan(2.5);
    expect(r.grip).toBeLessThan(3.5);
    expect(r.bench).toBeLessThan(1.5);
    expect(Math.abs(r.sole)).toBeLessThan(1.2);
  }
  expect(errs).toEqual([]);
});

test('chạm vào da trên cơ chính vẫn hiện tên cơ', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  const s = SAMPLES[1];
  await show(page, s);
  await page.evaluate(id => window.MFT.fig3d.setView(id, 'f'), s.id);
  await page.waitForTimeout(450);
  const p = await page.evaluate(id => window.MFT.fig3d.spot(id, 'sdelt'), s.id);
  expect(p).toBeTruthy();
  const t = await page.evaluate(([id, x, y]) => window.MFT.fig3d.label(id, x, y), [s.id, p.x, p.y]);
  expect(t).toContain('Vai giữa');
  expect(t).toContain('cơ chính');
  expect(errs).toEqual([]);
});

test('nách không có tam giác lật khi dang/giơ tay (cả 3 bài)', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  for (const s of SAMPLES) {
    await show(page, s);
    const r = await page.evaluate(id => window.MFT.fig3d.flips(id), s.id);
    console.log('nách', s.id, JSON.stringify(r));
    expect(r.tris).toBeGreaterThan(500);
    expect(r.flipped, `${s.id}: ${r.flipped}% tam giác nách lật (pha ${r.phase})`).toBeLessThanOrEqual(8);
  }
  expect(errs).toEqual([]);
});

test('squat: cơ chính (đùi trước, mông) hiện đỏ rõ khi nhìn chéo sau', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  const s = SAMPLES[2];
  await show(page, s);
  for (const k of [0, 1]) {
    const r = await page.evaluate(([id, k]) => { window.MFT.fig3d.phase(id, k); const F = window.MFT.fig3d.figs[id]; F.cam.yaw = 140; F.cam.pitch = 12; F.anim = null; return window.MFT.fig3d.redPx(id); }, [s.id, k]);
    console.log('đỏ squat', k, JSON.stringify(r));
    expect(r.red / r.body, `pha ${k}: điểm ảnh đỏ ${r.red}/${r.body}`).toBeGreaterThanOrEqual(0.07);
  }
  expect(errs).toEqual([]);
});

/* ---------- Mục K (tiêu chí 25–26): cơ ngực hình quạt, bóng, sắc độ da, mặt, quần ---------- */
test('25: cơ ngực hình quạt — thớ hội tụ về nách, có ranh bó đòn/bó ức, mép vùng tô mượt', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  await show(page, SAMPLES[0]);
  const r = await page.evaluate(() => {
    const d = window.MFT.fig3d._d(), gi = d.groups.findIndex(g => g.k === 'chest'), sk = d.layers.skin, fib = d.geo.getAttribute('fib');
    const P = [], F = []; let split = 0, chest = 0;
    for (let i = sk.v0; i < sk.v0 + sk.nv; i++) {
      if (d.gid[i] !== gi) continue; chest++;
      if (d.aux2[i * 4] !== 255 && Math.abs(d.aux2[i * 4] - 128) <= 10) split++;
      if (d.pos[i * 3] > 0.02) { P.push([d.pos[i * 3], d.pos[i * 3 + 1]]); F.push(fib.getX(i)); }
    }
    /* điểm hội tụ: phần ngoài cùng của vùng ngực (nách) */
    const xs = P.map(p => p[0]).sort((a, b) => b - a), x0 = xs[Math.floor(xs.length * 0.02)];
    const ins = P.filter(p => p[0] >= x0).reduce((a, p, _, A) => [a[0] + p[0] / A.length, a[1] + p[1] / A.length], [0, 0]);
    const ang = P.map(p => Math.atan2(p[1] - ins[1], ins[0] - p[0]));
    const rank = a => { const o = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = new Array(a.length); o.forEach((e, k) => { r[e[1]] = k; }); return r; };
    const ra = rank(ang), rf = rank(F), n = ra.length, m = (n - 1) / 2; let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) { sxy += (ra[i] - m) * (rf[i] - m); sxx += (ra[i] - m) ** 2; syy += (rf[i] - m) ** 2; }
    /* mép vùng: đỉnh sát biên ngực có giá trị dốc trung gian (không nhị phân) */
    const mw = window.MFT.fig3d.figs['nguc|b'].g.anat.mesh.geometry.getAttribute('mw').array; let edge = 0, mid = 0;
    for (let i = sk.v0; i < sk.v0 + sk.nv; i++) { const dd = d.aux[i * 4 + 1]; if (dd < 60 && (d.gid[i] === gi || d.gid2[i] === gi)) { edge++; const v = mw[i * 4]; if (v > 10 && v < 245) mid++; } }
    return { chest, split, rho: sxy / Math.sqrt(sxx * syy), edge, mid };
  });
  console.log('quạt ngực', JSON.stringify(r));
  expect(r.rho, 'thớ ngực không toả theo góc quanh nách').toBeGreaterThan(0.9);
  expect(r.split, 'không có ranh bó đòn / bó ức').toBeGreaterThan(15);
  expect(r.mid / r.edge, 'mép vùng ngực tô nhị phân (răng cưa)').toBeGreaterThan(0.8);
  expect(errs).toEqual([]);
});

test('26: bóng đổ trên người (chỉ hình chính), bóng khe, sắc độ da, mắt cân đối, quần liền không lỗ có viền gấu', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  await show(page, SAMPLES[0]);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const F = window.MFT.fig3d.figs['nguc|b'], d = window.MFT.fig3d._d(), sk = d.layers.skin, sh = d.layers.shorts;
    let ao = 0, blush = 0, palm = 0; for (let i = sk.v0; i < sk.v0 + sk.nv; i++) { if (d.aux[i * 4 + 3] > 60) ao++; if (d.aux2[i * 4 + 1] > 60) blush++; if (d.aux2[i * 4 + 2] > 60) palm++; }
    /* lòng trắng mắt hai bên đối xứng qua x = 0 */
    const sc = d.layers.sclera, c = [[0, 0, 0, 0], [0, 0, 0, 0]];
    for (let i = sc.v0; i < sc.v0 + sc.nv; i++) { const s = d.pos[i * 3] > 0 ? 0 : 1; c[s][0] += d.pos[i * 3]; c[s][1] += d.pos[i * 3 + 1]; c[s][2] += d.pos[i * 3 + 2]; c[s][3]++; }
    const eL = c[0].map(v => v / c[0][3]), eR = c[1].map(v => v / c[1][3]);
    /* quần: số vòng mép (cạp + 2 gấu gập = 3), không lỗ */
    const cnt = new Map(); for (let t = sh.start; t < sh.start + sh.count; t += 3) for (let k = 0; k < 3; k++) { const a = d.idx[t + k], b = d.idx[t + (k + 1) % 3], key = a < b ? a * 65536 + b : b * 65536 + a; cnt.set(key, (cnt.get(key) || 0) + 1); }
    const nb = new Map(); for (const [key, n] of cnt) if (n === 1) { const a = Math.floor(key / 65536), b = key % 65536; (nb.get(a) || nb.set(a, []).get(a)).push(b); (nb.get(b) || nb.set(b, []).get(b)).push(a); }
    const seen = new Set(); let loops = 0; for (const s of nb.keys()) { if (seen.has(s)) continue; loops++; const st = [s]; seen.add(s); while (st.length) { const v = st.pop(); for (const w of nb.get(v)) if (!seen.has(w)) { seen.add(w); st.push(w); } } }
    let hem = 0; for (let i = sh.v0; i < sh.v0 + sh.nv; i++) if (d.aux2[i * 4] < 255 && Math.abs(d.aux2[i * 4] * 0.0002 - 0.014) < 0.002) hem++;
    return { shadow: F.r.shadowMap.enabled, main: F.main !== false, ao, blush, palm, eyeDx: Math.abs(eL[0] + eR[0]), eyeDy: Math.abs(eL[1] - eR[1]), loops, hem };
  });
  console.log('K26', JSON.stringify(r));
  expect(r.shadow && r.main, 'hình chính không có bóng đổ').toBe(true);
  expect(r.ao, 'không có bóng khe nướng sẵn').toBeGreaterThan(500);
  expect(r.blush, 'da thiếu vùng ửng hồng').toBeGreaterThan(300);
  expect(r.palm, 'thiếu lòng bàn tay sáng').toBeGreaterThan(100);
  expect(r.eyeDx, 'mắt lệch trái/phải').toBeLessThan(0.0015);
  expect(r.eyeDy, 'mắt lệch cao thấp').toBeLessThan(0.0015);
  expect(r.loops, 'quần có lỗ hở (số vòng mép khác 3)').toBe(3);
  expect(r.hem, 'quần thiếu đường may gấu/cạp').toBeGreaterThan(30);
  expect(errs).toEqual([]);
});
