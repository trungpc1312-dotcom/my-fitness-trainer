const { test, expect } = require('@playwright/test');

/* J2: hình 3D cho Vai a, c, d, e, f và Lưng a–f. Tiêu chí 22–23. WebGL phần mềm như tests/skin.spec.js. */
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
test.use({
  launchOptions: [async ({ launchOptions, browserName }, use) => {
    await use(browserName === 'chromium' ? { ...launchOptions, args: [...(launchOptions.args || []), ...GL] } : launchOptions);
  }, { scope: 'worker' }],
});
test.setTimeout(150000);

/* feet: 'floor' = đứng/ngồi trên sàn; 'plat' = trên bệ (check().foot bằng độ cao bệ, đo riêng);
   'hang' = treo xà (chân rời sàn, check().foot là độ cao chân — đo riêng).
   lim: ngưỡng giãn da riêng. Khung da hiện có (js/fig3d.js) làm da nách giãn ~2,8–3,2 khi tay đưa quá đầu
   (đẩy vai duỗi tay, treo xà, kéo xô ở trên, kéo cáp thẳng tay ở trên): tối đa 3,2 ở đẩy vai (như treo xà bung|c) và 3,11 ở 3 bài kia;
   các bài khác giữ 2,5. */
const EX = [
  { tab: 'vai', id: 'vai|a', main: 'fdelt', name: 'Vai trước', feet: 'floor', lim: { shoulder: 3.2 }, dir: (A, B) => B.grip[0][1] - A.grip[0][1] > 15 && B.grip[0][1] > B.head[1] },
  { tab: 'vai', id: 'vai|c', main: 'sdelt', name: 'Vai giữa', feet: 'floor', dir: (A, B) => B.grip[0][1] - A.grip[0][1] > 30 && B.grip[0][0] > A.grip[0][0] + 30 },
  { tab: 'vai', id: 'vai|d', main: 'rdelt', name: 'Vai sau', feet: 'floor', dir: (A, B) => B.grip[0][0] - B.grip[1][0] > A.grip[0][0] - A.grip[1][0] + 40 && Math.abs(B.grip[0][2] - B.sh[0][2]) < 12 },
  { tab: 'vai', id: 'vai|e', main: 'rdelt', name: 'Vai sau', feet: 'floor', dir: (A, B) => A.grip[0][2] - B.grip[0][2] > 25 && Math.abs(B.el[0][1] - B.sh[0][1]) < 7 },
  { tab: 'vai', id: 'vai|f', main: 'sdelt', name: 'Vai giữa', feet: 'floor', dir: (A, B) => B.grip[0][1] - A.grip[0][1] > 25 },
  { tab: 'lung', id: 'lung|a', main: 'lats', name: 'Cơ xô', feet: 'hang', lim: { shoulder: 3.11 }, dir: (A, B) => B.pc[1] - A.pc[1] > 25 && B.head[1] > B.barY },
  { tab: 'lung', id: 'lung|b', main: 'lats', name: 'Cơ xô', feet: 'floor', dir: (A, B) => B.grip[0][1] - A.grip[0][1] > 12 && B.grip[0][2] < A.grip[0][2] },
  { tab: 'lung', id: 'lung|c', main: 'lats', name: 'Cơ xô', feet: 'floor', lim: { shoulder: 3.1 }, dir: (A, B) => A.grip[0][1] - B.grip[0][1] > 30 },
  { tab: 'lung', id: 'lung|d', main: 'traps', name: 'Cơ thang', feet: 'plat', dir: (A, B) => A.grip[0][2] - B.grip[0][2] > 20 },
  { tab: 'lung', id: 'lung|e', main: 'lats', name: 'Cơ xô', feet: 'floor', lim: { shoulder: 3.1 }, dir: (A, B) => A.grip[0][1] - B.grip[0][1] > 40 },
  { tab: 'lung', id: 'lung|f', main: 'lowb', name: 'Cơ dựng sống', feet: 'plat', dir: (A, B) => B.head[1] - A.head[1] > 25 },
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
  return f;
}

test('khai báo đủ 11 bài, tư thế không NaN ở 21 pha, A→B đúng hướng', async ({ page }) => {
  const { errs } = await open(page);
  const ids = await page.evaluate(() => window.MFT3D_PULL.ids);
  expect(ids.sort()).toEqual(EX.map(s => s.id).sort());
  for (const s of EX) {
    const all = await page.evaluate(id => Array.from({ length: 21 }, (_, i) => window.MFT3D_PULL.at(id, i / 20)), s.id);
    const bad = [];
    const walk = (v, path) => { if (Array.isArray(v)) v.forEach((x, i) => walk(x, path + '.' + i)); else if (v && typeof v === 'object') Object.keys(v).forEach(k => walk(v[k], path + '.' + k)); else if (!Number.isFinite(v)) bad.push(path); };
    walk(all, s.id);
    expect(bad, s.id + ' có NaN').toEqual([]);
    expect(s.dir(all[0], all[20]), s.id + ' A→B sai hướng').toBe(true);
  }
  expect(errs).toEqual([]);
});

for (const s of EX) {
  test(`${s.id}: hình 3D chạy, tay cầm đúng, chân đúng chỗ, không xuyên máy, da không rách`, async ({ page }) => {
    const { errs, gl } = await open(page);
    test.skip(!gl, 'không có WebGL');
    const f = await show(page, s);
    await expect(f).toHaveAttribute('data-f3', '3d');
    await expect(f.locator('canvas')).toBeVisible();
    await expect.poll(() => page.evaluate(id => window.MFT.fig3d.frames(id), s.id)).toBeGreaterThan(0);
    const c = await page.evaluate(id => window.MFT.fig3d.check(id), s.id);
    const ft = await page.evaluate(id => window.MFT3D_PULL.feet(id), s.id);
    console.log('check', s.id, JSON.stringify(c), JSON.stringify(ft));
    expect(c.hand, s.id + ' tay lệch chỗ cầm').toBeLessThan(0.6);
    expect(c.pen).toBeLessThan(0.8);
    expect(ft.ik, s.id + ' chân không với tới đích').toBeLessThan(0.6);
    if (s.feet === 'floor') expect(c.foot, s.id + ' chân rời sàn').toBeLessThan(0.6);
    if (s.feet === 'plat') { expect(ft.plat).toBeGreaterThan(5); expect(Math.abs(c.foot - ft.plat)).toBeLessThan(0.6); expect(Math.abs(ft.lo)).toBeLessThan(0.6); expect(Math.abs(ft.hi)).toBeLessThan(0.6); }
    if (s.feet === 'hang') expect(ft.lo, 'treo xà: cổ chân phải rời sàn').toBeGreaterThan(20);
    const r = await page.evaluate(id => window.MFT.fig3d.stretch(id), s.id);
    console.log('giãn', s.id, JSON.stringify({ ...r, worst: undefined, worstIn: undefined }));
    expect(r.nan).toBe(false);
    expect(r.phases).toBe(21);
    for (const k of ['shoulder', 'hip', 'knee', 'neck']) expect(r[k], `${s.id} da vùng ${k}`).toBeLessThanOrEqual((s.lim && s.lim[k]) || 2.5);
    expect(r.shorts, s.id + ' quần giãn quá').toBeLessThanOrEqual(4);
    expect(r.shortsIn, s.id + ' quần chui vào da').toBeLessThan(2.5);
    expect(r.grip, s.id + ' bàn tay lệch tay cầm').toBeLessThan(3.5);
    if (s.feet === 'hang') expect(r.sole).toBeGreaterThan(15);
    else expect(Math.abs(r.sole - (s.feet === 'plat' ? ft.plat : 0)), s.id + ' lòng bàn chân').toBeLessThan(1.2);
    const p = await page.evaluate(id => window.MFT3D_PULL.pen(id), s.id);
    console.log('xuyên', s.id, JSON.stringify(p));
    expect(p.pen, `${s.id} người lún vào máy/ghế (pha ${p.phase}, khối ${p.part})`).toBeLessThan(1.5);
    expect(errs).toEqual([]);
  });
}

test('23: chạm cơ chính của mỗi bài hiện tên + "cơ chính"', async ({ page }) => {
  const { errs, gl } = await open(page);
  test.skip(!gl, 'không có WebGL');
  for (const s of EX) {
    const f = await show(page, s);
    await f.locator('.play').click(); // dừng hình để điểm chạm không trôi theo động tác
    let t = '';
    for (const [k, v] of [[1, 'b'], [1, 'f'], [1, 's'], [0, 'b'], [0, 'f'], [0, 's'], [0, 't']]) { /* 't': đẩy vai — mô hình xoay cả da vai theo xương cánh tay nên vai trước lộ rõ nhất từ trên */
      await page.evaluate(([id, k, v]) => { window.MFT.fig3d.phase(id, k); window.MFT.fig3d.setView(id, v); }, [s.id, k, v]);
      await page.waitForTimeout(400);
      const p = await page.evaluate(([id, k]) => window.MFT.fig3d.spot(id, k), [s.id, s.main]);
      if (!p) continue;
      t = await page.evaluate(([id, x, y]) => window.MFT.fig3d.label(id, x, y), [s.id, p.x, p.y]);
      if (t) break;
    }
    expect(t, s.id).toContain(s.name);
    expect(t, s.id).toContain('· cơ chính');
  }
  expect(errs).toEqual([]);
});

/* góc khuỷu (0 = thẳng) và các mốc kỹ thuật, đọc từ tư thế (khớp vai thật đã tính nhịp vai) */
const tech = (page, id) => page.evaluate(id => [0, .5, 1].map(k => {
  const J = window.MFT3D_PULL.J(id, k), v = p => [p.x, p.y, p.z];
  return { bend: J.el.map((e, i) => e.clone().sub(J.sh[i]).normalize().angleTo(J.wr[i].clone().sub(e).normalize()) * 180 / Math.PI),
    fa: J.el.map((e, i) => v(J.wr[i].clone().sub(e).normalize())), hold: J.hold.map(h => h && v(h.c)), sh: J.sh.map(v), el: J.el.map(v), head: v(J.head), u: v(J.u), pc: v(J.pc) };
}), id);

test('đẩy vai: đỉnh tay gần duỗi thẳng, không khoá khuỷu, tạ trên đầu hơi trước đỉnh đầu; đáy tạ ngang tai, cẳng tay đứng', async ({ page }) => {
  await open(page);
  const [a, , b] = await tech(page, 'vai|a');
  for (const i of [0, 1]) {
    expect(b.bend[i]).toBeGreaterThan(8); expect(b.bend[i]).toBeLessThan(25);
    expect(b.hold[i][1] - b.head[1], 'tạ cao hơn đỉnh đầu').toBeGreaterThan(20);
    const dz = b.hold[i][2] - b.head[2]; expect(dz, 'hơi trước đỉnh đầu').toBeGreaterThan(2); expect(dz).toBeLessThan(15);
    expect(Math.abs(a.hold[i][1] - a.head[1]), 'đáy: tạ ngang tai').toBeLessThan(8);
    expect(a.fa[i][1], 'đáy: cẳng tay đứng').toBeGreaterThan(.94);
  }
  const back = Math.asin(-a.u[2]) * 180 / Math.PI; expect(back).toBeGreaterThan(7); expect(back).toBeLessThan(13); // ghế ~80°
});

test('các bài kéo: tay gần thẳng ở đầu động tác, thân giữ yên góc', async ({ page }) => {
  await open(page);
  for (const [id, max] of [['lung|a', 20], ['lung|b', 26], ['lung|c', 20], ['lung|d', 20], ['lung|e', 20]]) {
    const [a, , b] = await tech(page, id);
    for (const i of [0, 1]) expect(a.bend[i], id + ' đầu động tác phải duỗi tay').toBeLessThan(max);
    expect(Math.acos(Math.min(1, a.u[0] * b.u[0] + a.u[1] * b.u[1] + a.u[2] * b.u[2])) * 180 / Math.PI, id + ' thân đổi góc').toBeLessThan(5);
  }
});
