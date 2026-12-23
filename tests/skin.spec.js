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
    const d = window.MFT.fig3d._d(), O = d.m.outline.chest, P = O.poly, I = O.ins;
    /* viền giải tích: mép trơn (góc gãy lớn nhất giữa hai đoạn liền nhau, trừ mũi nhọn ở nách) */
    let turn = 0; for (let i = 0; i < P.length; i++) { const a = P[(i + P.length - 1) % P.length], b = P[i], c = P[(i + 1) % P.length]; if (Math.hypot(b[0] - I[0], b[1] - I[1]) < 0.03) continue; const t = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))); turn = Math.max(turn, t * 180 / Math.PI); }
    /* hình quạt: bề cao ở sát xương ức lớn, thu dần về điểm hội tụ */
    const hAt = x => { const ys = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) ys.push(a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])); } return Math.max(...ys) - Math.min(...ys); };
    const F = window.MFT.fig3d.figs['nguc|b'], u = F.g.anat.mat[0].userData.u;
    /* nhóm cơ của đỉnh (chạm hiện tên) khớp vùng tô */
    const gi = d.groups.findIndex(g => g.k === 'chest'), sk = d.layers.skin; let out = 0, n = 0;
    for (let i = sk.v0; i < sk.v0 + sk.nv; i++) if (d.gid[i] === gi) { n++; const x = Math.abs(d.pos[i * 3]), y = d.pos[i * 3 + 1]; if (x > 0.2 || y < 1.2 || y > 1.42) out++; }
    return { turn, h: [0.05, 0.1, 0.15, 0.175].map(hAt), role: [u.uPec.value.x, u.uPec.value.y], n, out };
  });
  console.log('quạt ngực', JSON.stringify(r));
  expect(r.turn, 'mép vùng ngực gãy góc').toBeLessThan(15);
  expect(r.h[0]).toBeGreaterThan(0.15);
  expect(r.h[1]).toBeLessThan(r.h[0] + 0.01); expect(r.h[2]).toBeLessThan(r.h[1] * 0.7); expect(r.h[3]).toBeLessThan(r.h[0] * 0.25);
  expect(r.role).toEqual([1, 2]);
  expect(r.n).toBeGreaterThan(300); expect(r.out).toBe(0);
  /* vẽ thật: thớ ngực là các tia quanh điểm hội tụ → đỏ hiện rõ khi nhìn từ trên */
  await page.evaluate(() => window.MFT.fig3d.setView('nguc|b', 't')); await page.waitForTimeout(450);
  const px = await page.evaluate(() => window.MFT.fig3d.redPx('nguc|b'));
  expect(px.red / px.body).toBeGreaterThan(0.04);
  expect(errs).toEqual([]);
});

test('thân đi cùng dụng cụ: khung vẽ ngay sau lượt bóng vẫn cập nhật xương', async ({ page }) => {
  const { gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  await show(page, SAMPLES[0]);
  const r = await page.evaluate(async () => {
    const F = window.MFT.fig3d.figs['nguc|b'], sk = F.g.anat.mesh.skeleton, out = [];
    for (let i = 0; i < 6; i++) { window.MFT.fig3d.phase('nguc|b', i % 2); await new Promise(r => setTimeout(r, 200)); out.push([...sk.boneMatrices.slice(0, 1200)].reduce((a, v, k) => a + v * (k % 7), 0).toFixed(2)); }
    return out;
  });
  expect(new Set([r[0], r[2], r[4]]).size).toBe(1); expect(new Set([r[1], r[3], r[5]]).size).toBe(1); expect(r[0]).not.toBe(r[1]);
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
    let hem = 0; for (let i = sh.v0; i < sh.v0 + sh.nv; i++) if (Math.abs(d.aux2[i * 4] * 0.0002 - 0.014) < 0.002) hem++;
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

test('K2: có xương 3 đốt cho mỗi ngón + ngón cái; bài không khai báo tay cầm (J.hold) thì đi cứng theo bàn tay', async ({ page }) => {
  const { gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  await show(page, SAMPLES[0]);
  const r = await page.evaluate(() => {
    const d = window.MFT.fig3d._d(), B = d.m.bones, N = ['idx', 'mid', 'rng', 'lit', 'pol'], w = {}; const M = window.MFT.fig3d._pose('bung|a', 1) /* bài không cầm gì (vai|b từ mục M5 đã dùng J.hold) */;
    for (let i = 0; i < d.nv; i++) for (let k = 0; k < 4; k++) if (d.sw[i * 4 + k] > 60) w[B[d.si[i * 4 + k]]] = (w[B[d.si[i * 4 + k]]] || 0) + 1;
    const o = []; let diff = 0; for (const f of N) for (const k of [1, 2, 3]) for (const s of ['L', 'R']) { o.push(w[f + k + s] || 0); const a = M[B.indexOf(f + k + s)].elements, b = M[B.indexOf((f === 'pol' ? 'hand' : 'fing') + s)].elements; diff = Math.max(diff, ...a.map((v, j) => Math.abs(v - b[j]))); }
    return { min: Math.min(...o), diff, fj: N.every(f => d.m.joints.fj[f].length === 2 && d.m.joints.fj[f][0].length === 4) };
  });
  console.log('đốt ngón', JSON.stringify(r));
  expect(r.min).toBeGreaterThan(8); expect(r.diff).toBe(0); expect(r.fj).toBe(true);
});
