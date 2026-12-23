// Giai đoạn 2 — bấm thử tìm lỗi khó thấy quanh D (gợi ý tạ) và E (đổi bài).
// Lỗi tìm được giữ bằng test.fail(!SHOW_BUGS, 'BUG-1x …') để bộ test vẫn xanh.
// SHOW_BUGS=1 npx playwright test tests/explore2.spec.js để thấy lỗi thật.
const { test, expect } = require('@playwright/test');
const SHOW_BUGS = !!process.env.SHOW_BUGS;

const D1 = '2026-05-04', D2 = '2026-05-06', D3 = '2026-05-08';
const c = (k, r) => ({ k, r, t: 1 });
const goDay = async (page, d, hash = 'nguc') => {
  await page.goto(`/?test&today=${d}#${hash}`);
  await expect(page.locator(`#v-${hash}`)).toBeVisible();
};
// Dựng lịch sử (chỉ dùng cho tình huống dữ liệu cũ/khó dựng bằng tay), rồi mở ngày giả.
async function seed(page, log, d, hash) {
  await page.goto('/?test');
  await page.evaluate(l => window.MFT.save('log', l), log);
  await goDay(page, d, hash);
}
const row = (page, sel, i) => page.locator(`${sel} .lr[data-i="${i}"]`);
async function skipTimer(page) {
  const t = page.locator('#timer');
  if (await t.evaluate(el => el.classList.contains('show'))) { await page.locator('#tskip').click(); await expect(t).not.toHaveClass(/show/); }
}
async function tap(page, sel, i, kg, rep) {
  const r = row(page, sel, i);
  if (kg != null) await r.locator('input.lkg').fill(String(kg));
  if (rep != null) await r.locator('input.lrep').fill(String(rep));
  await r.locator('button.set').click();
  await skipTimer(page);
}
async function pickAlt(page, sel, name) {
  const card = page.locator(sel);
  await card.getByRole('button', { name: 'Đổi bài' }).click();
  await card.locator('.swp button', { hasText: name }).click();
  await expect(card.locator('h3')).toContainText(name);
}
const shot = async (page, name, loc) => {
  if (test.info().project.name !== 'phone-360') return;
  if (loc) await loc.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `/home/claude/shots/p2-${name}.png` });
};
const hscroll = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

let errs;
test.beforeEach(async ({ page }) => {
  errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
  page.on('dialog', d => { errs.push('dialog: ' + d.message()); d.dismiss(); });
});
test.afterEach(async ({ page }) => {
  if (page.isClosed()) return;
  expect(errs, 'không có lỗi JS').toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => !k.startsWith('test:')))).toEqual([]);
});

/* ---------------- E. Đổi bài: trạng thái nút set, Buổi mới, Về bài gốc ---------------- */



test('đổi bài sau khi bấm set: nút theo bài đang hiện, dữ liệu hai bài tách riêng (hồi quy BUG nút set)', async ({ page }) => {
  await goDay(page, D1);
  await tap(page, '#n-a', 0, '25', '15');
  await pickAlt(page, '#n-a', 'Ép cáp ngang ngực');
  await expect(row(page, '#n-a', 0).locator('button.set')).toHaveAttribute('aria-pressed', 'false');
  await tap(page, '#n-a', 0, '6', '15');
  await expect(row(page, '#n-a', 0).locator('button.set')).toHaveAttribute('aria-pressed', 'true');
  await tap(page, '#n-a', 0); // bỏ tick bài thay
  await expect(row(page, '#n-a', 0).locator('button.set')).toHaveAttribute('aria-pressed', 'false');
  let log = await page.evaluate(() => window.MFT.load('log'));
  expect(log['nguc.a~cap-ngang']).toBeUndefined();
  expect(log['nguc.a'][D1][0]).toMatchObject({ k: 25, r: 15 });
  await page.locator('#n-a').getByRole('button', { name: 'Về bài gốc' }).click();
  await expect(row(page, '#n-a', 0).locator('button.set')).toHaveAttribute('aria-pressed', 'true');
  await expect(row(page, '#n-a', 0).locator('.ltag')).toHaveText('hôm nay');
  await tap(page, '#n-a', 0); // bỏ tick bài gốc → xoá bản ghi
  log = await page.evaluate(() => window.MFT.load('log'));
  expect(log['nguc.a']).toBeUndefined();
});

test('"Buổi mới" sau khi đổi bài xoá cả set đã ghi ở bài gốc (hồi quy, đã sửa ở 1a48cdf)', async ({ page }) => {
  await goDay(page, D1);
  await tap(page, '#n-a', 0, '25', '15');
  await tap(page, '#n-a', 1, '25', '15');
  await pickAlt(page, '#n-a', 'Ép cáp ngang ngực');
  await page.locator('#v-nguc .reset').click(); await page.locator('#v-nguc .rcy').click();
  await expect(page.locator('#v-nguc .ptxt')).toHaveText(/^0\//);
  const log = await page.evaluate(() => window.MFT.load('log'));
  expect(log['nguc.a'], 'Buổi mới phải xoá set hôm nay').toBeUndefined();
});

test('đổi bài, tick ở bài thay, tải lại trang: vẫn bài thay, nút sáng, ô giữ số', async ({ page }) => {
  await goDay(page, D1);
  await pickAlt(page, '#n-d', 'Ép cáp thấp lên cao, một tay');
  await tap(page, '#n-d', 0, '30', '13');
  await page.reload();
  await expect(page.locator('#n-d h3')).toContainText('Ép cáp thấp lên cao, một tay');
  await expect(row(page, '#n-d', 0).locator('button.set')).toHaveAttribute('aria-pressed', 'true');
  await expect(row(page, '#n-d', 0).locator('input.lkg')).toHaveValue('30');
  await expect(row(page, '#n-d', 0).locator('.ltag')).toHaveText('hôm nay');
  // Buổi mới khi đang ở bài thay xoá đúng khoá bài thay
  await page.locator('#v-nguc .reset').click(); await page.locator('#v-nguc .rcy').click();
  const log = await page.evaluate(() => window.MFT.load('log'));
  expect(log['nguc.d~cap-mot-tay']).toBeUndefined();
  // sang ngày khác: bài gốc, nút tắt
  await goDay(page, D2);
  await expect(page.locator('#n-d h3')).toContainText('Ép cáp từ thấp lên cao');
  await expect(row(page, '#n-d', 0).locator('button.set')).toHaveAttribute('aria-pressed', 'false');
});

test('[đã sửa BUG-11] đồng hồ nghỉ khi đang tập bài thay ghi tên bài thay', async ({ page }) => {
  await goDay(page, D1);
  await pickAlt(page, '#n-a', 'Ép cáp ngang ngực');
  await row(page, '#n-a', 0).locator('button.set').click();
  await expect(page.locator('#timer')).toHaveClass(/show/);
  await shot(page, 'bug11-dong-ho-ten-goc');
  await expect(page.locator('#tlbl')).not.toContainText('máy bướm');
  await expect(page.locator('#tlbl')).toContainText('Ép cáp ngang ngực');
});

test('đổi bài khi đang ở Chế độ tập: nút ≥44px, ô đủ số set, không tràn ngang', async ({ page }) => {
  await goDay(page, D1);
  await page.locator('#gymbtn').click();
  await expect(page.locator('body')).toHaveClass(/gym/);
  const card = page.locator('#n-b');
  await card.getByRole('button', { name: 'Đổi bài' }).click();
  for (const b of await card.locator('.swp button').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await card.locator('.swp button', { hasText: 'Đẩy tạ đơn ghế phẳng' }).click();
  await expect(card.locator('.swl')).toBeVisible();
  await expect(card.locator('.lr input.lkg')).toHaveCount(5);
  await expect(card.locator('.lh span').nth(1)).toHaveText('kg/tay');
  await tap(page, '#n-b', 2, '20', '8');
  expect(await hscroll(page)).toBeLessThanOrEqual(0);
  await page.locator('#gymbtn').click();
  await expect(card.locator('ul.form li').first()).toBeVisible();
  await expect(card.locator('details:not(.lnote)')).toBeHidden(); // "Lỗi hay gặp" của bài gốc bị ẩn
});

test('đổi bài khi hình đang phóng to: hình vẫn chạy, nút Đóng còn, không tràn ngang', async ({ page }) => {
  await goDay(page, D1, 'lung');
  const card = page.locator('#l-c');
  const fig = card.locator('figure.anim').first();
  await fig.locator('.stage').click();
  await expect(fig).toHaveClass(/zm/);
  await card.getByRole('button', { name: 'Đổi bài' }).click();
  await card.locator('.swp button[data-alt]:not([data-alt=""])').first().click();
  await expect(card.locator('.swfig')).toBeVisible();
  await expect(fig).toHaveClass(/zm/);
  expect(await hscroll(page)).toBeLessThanOrEqual(0);
  const sv = fig.locator('.sv');
  if (await sv.count()) { const s1 = await sv.innerHTML(); await expect.poll(() => sv.innerHTML(), { timeout: 3000 }).not.toBe(s1); }
  await fig.getByRole('button', { name: 'Đóng' }).click();
  await expect(fig).not.toHaveClass(/zm/);
  await card.getByRole('button', { name: 'Về bài gốc' }).click();
  await expect(card.locator('.swfig')).toHaveCount(0);
});

test('đổi cân nặng và 1RM khi đang ở bài thay: nút set và ô "đề xuất" theo bài thay', async ({ page }) => {
  await goDay(page, D1);
  await pickAlt(page, '#n-b', 'Đẩy tạ đơn ghế phẳng');
  const calc = page.locator('#v-nguc details.calc');
  await calc.locator('summary').click();
  await calc.locator('#n-bk').fill('80');
  await calc.locator('#n-br').fill('5');
  const L = await page.evaluate(() => window.MFT_ALTS['nguc.b'].find(x => x.id === 'ta-don-phang').ld(window.MFT.VIEWS[0].args()));
  expect(L[2]).toMatch(/kg\/tay/);
  await expect(page.locator('#n-b [data-w="b-2"]')).toHaveText(L[2]);
  await expect(row(page, '#n-b', 2).locator('input.lkg')).toHaveValue(L[2].replace(/ kg.*/, ''));
  await expect(page.locator('#n-b .meta [data-swmw]')).toHaveText(L[2]);
  await calc.locator('.bw').fill('80');
  await expect(page.locator('#n-b [data-w="b-2"]')).toHaveText(/kg\/tay/);
  // về bài gốc → mức tạ đòn (kg/bên) theo 1RM mới
  await page.locator('#n-b').getByRole('button', { name: 'Về bài gốc' }).click();
  await expect(page.locator('#n-b [data-w="b-2"]')).toHaveText(/kg\/bên|đòn không/);
  await expect(page.locator('#n-b .lh span').nth(1)).toHaveText('kg/bên');
});

test('đổi bài ở mọi thẻ có nút (bấm như người dùng): không lỗi JS, không tràn ngang, ô kg × rep đúng số set', async ({ page }) => {
  test.setTimeout(120000);
  // không kiểm 3D: tắt hình 3D để bấm qua mọi thẻ cho nhanh (WebGL phần mềm trên máy test rất chậm)
  await page.addInitScript(() => localStorage.setItem('test:fig3d', JSON.stringify({ on: false })));
  await goDay(page, D1);
  const views = await page.evaluate(() => window.MFT.VIEWS.map(V => ({ key: V.key, ex: V.ex.map(e => ({ id: e.id, n: e.sets.length })) })));
  const W = page.viewportSize().width, bad = [];
  for (const V of views) {
    await page.locator(`.tabin button[data-go="${V.key}"]`).click();
    await expect(page.locator(`#v-${V.key}`)).toBeVisible();
    for (const e of V.ex) {
      const sel = `#${V.key[0]}-${e.id}`, card = page.locator(`#v-${V.key} ${sel}`);
      if (!(await card.locator('.swbtn').count())) continue;
      const k = await card.locator('.swp button[data-alt]').count();
      for (let j = 0; j < k - 1; j++) {
        await card.locator('.swbtn').click();
        const opt = card.locator('.swp button[data-alt]').nth(j);
        const name = (await opt.locator('b').textContent()).trim();
        await opt.click();
        const tag = `${V.key}.${e.id}#${j}`;
        if (!(await card.locator('h3').textContent()).includes(name)) bad.push(tag + ' tiêu đề');
        if (await card.locator('.lr').count() !== e.n) bad.push(tag + ' số dòng');
        const nk = await card.locator('.lr input.lrep').count(); if (nk !== e.n) bad.push(tag + ' số ô rep');
        const over = await card.evaluate((a, W) => [...a.querySelectorAll('*')].filter(n => { const b = n.getBoundingClientRect(); return b.width && b.right > W + 0.5 && !n.closest('figure.anim'); }).map(n => n.className).slice(0, 3), W);
        if (over.length) bad.push(tag + ' tràn ' + over.join(','));
        if (await hscroll(page) > 0) bad.push(tag + ' cuộn ngang');
      }
      await card.getByRole('button', { name: 'Về bài gốc' }).click();
    }
  }
  expect(bad).toEqual([]);
});

/* ---------------- D. Gợi ý tạ: bài thay, dữ liệu cũ, bài không tạ ---------------- */

test('bài thay dùng tạ đơn (đơn vị "kg") tăng +2 kg (hồi quy, đã sửa ở 1a48cdf)', async ({ page }) => {
  const s = [c(20, 15), c(20, 15), c(20, 15)];
  await seed(page, { 'chan.e~goblet-got-cao': { [D1]: s, [D2]: s } }, D3, 'chan');
  await pickAlt(page, '#c-e', 'Squat tạ đơn trước ngực');
  await expect(row(page, '#c-e', 0).locator('.ltag')).toHaveText('↑ tăng tạ');
  await shot(page, 'hoiquy-buoc-ta-don', page.locator('#c-e .track'));
  await expect(row(page, '#c-e', 0).locator('input.lkg')).toHaveValue('22');
});

test('bài thay Smith (kg/bên) giảm 10% theo bước 1,25: 15 → 13,75 (hồi quy, đã sửa ở 1a48cdf)', async ({ page }) => {
  const W = [c(5, 10), c(10, 5)], sm = [...W, c(15, 5), c(15, 5), c(15, 5)];
  await seed(page, { 'nguc.b~smith': { [D1]: sm, [D2]: sm } }, D3);
  await pickAlt(page, '#n-b', 'Smith');
  await expect(row(page, '#n-b', 2).locator('.ltag')).toHaveText('↓ giảm tạ');
  // giảm khoảng 10% theo bước nhỏ của thanh đòn/Smith: 13,75 kg/bên (không phải 10)
  await expect(row(page, '#n-b', 2).locator('input.lkg')).toHaveValue('13,75');
});

test('[đã sửa BUG-12] đang mở lý do của bài gốc, đổi sang bài thay cũng có gợi ý → dòng lý do cũ vẫn hiện', async ({ page }) => {
  const W = [c(5, 10), c(10, 5)], ok = [...W, c(15, 8), c(15, 8), c(15, 8)];
  const sm = [...W, c(15, 5), c(15, 5), c(15, 5)];
  await seed(page, { 'nguc.b': { [D1]: ok, [D2]: ok }, 'nguc.b~smith': { [D1]: sm, [D2]: sm } }, D3);
  await row(page, '#n-b', 2).locator('.ltag').click();
  const why = page.locator('#n-b .lwhy');
  await expect(why).toContainText('tăng');
  await pickAlt(page, '#n-b', 'Smith');
  await expect(row(page, '#n-b', 2).locator('.ltag')).toHaveText('↓ giảm tạ');
  await shot(page, 'bug12-ly-do-cu', why);
  // lý do đang hiện phải khớp nhãn hiện tại (hoặc ẩn đi)
  if (await why.isVisible()) await expect(why).not.toContainText('tăng');
});

test('[đã sửa BUG-13] bỏ tick một set đang có gợi ý → nhãn gợi ý biến mất, không quay lại "↑ tăng tạ"', async ({ page }) => {
  const W = [c(5, 10), c(10, 5)], ok = [...W, c(15, 8), c(15, 8), c(15, 8)];
  await seed(page, { 'nguc.b': { [D1]: ok, [D2]: ok } }, D3);
  const r = row(page, '#n-b', 2);
  await tap(page, '#n-b', 2);
  await expect(r.locator('.ltag')).toHaveText('hôm nay');
  await tap(page, '#n-b', 2); // bỏ tick, không sửa ô
  await expect(r.locator('input.lkg')).toHaveValue('16,25');
  await shot(page, 'bug13-nhan-trong', r);
  await expect(r.locator('.ltag')).toHaveText('↑ tăng tạ');
});

test('dữ liệu cũ có bản ghi {k:null}: không lỗi JS, ô có số, nhãn hợp lệ', async ({ page }) => {
  const W = [c(5, 10), c(10, 5)];
  const cases = [
    { [D1]: [...W, c(null, 8), c(null, 8), c(null, 8)], [D2]: [...W, c(null, 8), c(null, 8), c(null, 8)] },
    { [D1]: [...W, c(15, 8), c(15, 8), c(15, 8)], [D2]: [...W, c(15, 8), c(null, 8), c(15, 8)] },
    { [D1]: [0, 0, c(15, null), c(15, 8)], [D2]: [...W, c(15, 8), 0, c(null, null)] },
  ];
  for (const h of cases) {
    await seed(page, { 'nguc.b': h }, D3);
    for (const i of [2, 3, 4]) {
      const r = row(page, '#n-b', i);
      await expect(r.locator('input.lkg')).toHaveValue(/^\d/);
      await expect(r.locator('input.lrep')).toHaveValue(/^\d/);
      await expect(r.locator('.ltag')).toHaveText(/^(giữ tạ|lần trước|đề xuất|↑ tăng tạ|↓ giảm tạ)$/);
    }
    // không bao giờ tăng khi buổi gần nhất thiếu kg
    if (h[D2][3] && h[D2][3].k === null) await expect(row(page, '#n-b', 2).locator('.ltag')).not.toHaveText('↑ tăng tạ');
  }
});

test('bài không tạ (hít xà) qua UI: 2 buổi 8 rep → "↑ tăng rep" 9; bài giữ giây (plank) → "↑ tăng giây"', async ({ page }) => {
  for (const d of [D1, D2]) {
    await goDay(page, d, 'lung');
    for (let i = 0; i < 4; i++) await tap(page, '#l-a', i, null, '8');
    await page.locator('.tabin button[data-go="bung"]').click();
    for (let i = 0; i < 2; i++) await tap(page, '#b-e', i, null, '30');
  }
  await goDay(page, D3, 'lung');
  await expect(row(page, '#l-a', 0).locator('input.lkg')).toHaveCount(0);
  await expect(row(page, '#l-a', 0).locator('.ltag')).toHaveText('↑ tăng rep');
  await expect(row(page, '#l-a', 0).locator('input.lrep')).toHaveValue('9');
  await page.locator('.tabin button[data-go="bung"]').click();
  await expect(row(page, '#b-e', 0).locator('.ltag')).toHaveText('↑ tăng giây');
  await expect(row(page, '#b-e', 0).locator('input.lrep')).toHaveValue('35');
  await row(page, '#b-e', 0).locator('.ltag').click();
  await expect(page.locator('#b-e .lwhy')).toContainText('giây');
});

test('drop set (vai F, máy đẩy ngực E và bài thay drop set): không gợi ý tăng/giảm', async ({ page }) => {
  const s = [c(7.5, 12), c(7.5, 12)];
  await seed(page, { 'vai.f': { [D1]: s, [D2]: s }, 'nguc.e': { [D1]: [c(40, 12), c(40, 12)], [D2]: [c(40, 12), c(40, 12)] },
    'nguc.e~smith': { [D1]: [c(15, 12), c(15, 12)], [D2]: [c(15, 12), c(15, 12)] } }, D3);
  await expect(row(page, '#n-e', 0).locator('.ltag')).toHaveText('lần trước');
  await pickAlt(page, '#n-e', 'Smith');
  await expect(row(page, '#n-e', 0).locator('.ltag')).toHaveText('lần trước');
  await expect(row(page, '#n-e', 0).locator('input.lkg')).toHaveValue('15');
  await page.locator('.tabin button[data-go="vai"]').click();
  await expect(row(page, '#v-f', 0).locator('.ltag')).toHaveText('lần trước');
});

/* ---------------- Màu: nhãn và lý do đọc được ở 3 màu × sáng/tối ---------------- */

const contrastOf = (page, sel) => page.evaluate(sel => {
  const el = document.querySelector(sel); if (!el) return null;
  const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  let bg = null, n = el;
  while (n && n.nodeType === 1) { const x = rgb(getComputedStyle(n).backgroundColor); if (x.length >= 3 && (x.length < 4 || x[3] > 0.5)) { bg = x; break; } n = n.parentElement; }
  bg = bg || [255, 255, 255];
  const a = lum(rgb(getComputedStyle(el).color)), b = lum(bg);
  return +((Math.max(a, b) + .05) / (Math.min(a, b) + .05)).toFixed(2);
}, sel);

for (const scheme of ['light', 'dark']) {
  test(`nhãn ↑/↓/giữ và dòng lý do đọc được ở 3 màu nhấn, nền ${scheme === 'light' ? 'sáng' : 'tối'}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const W = [c(5, 10), c(10, 5)], ok = [...W, c(15, 8), c(15, 8), c(15, 8)], sm = [...W, c(15, 5), c(15, 5), c(15, 5)];
    // b: tăng, c: giảm, a: giữ
    await seed(page, { 'nguc.b': { [D1]: ok, [D2]: ok }, 'nguc.c': { [D1]: [c(18, 6), c(18, 6), c(18, 6)], [D2]: [c(18, 6), c(18, 6), c(18, 6)] },
      'nguc.a': { [D1]: [c(25, 15), c(25, 12)], [D2]: [c(25, 15), c(25, 15)] } }, D3);
    await expect(row(page, '#n-b', 2).locator('.ltag')).toHaveText('↑ tăng tạ');
    await expect(row(page, '#n-c', 0).locator('.ltag')).toHaveText('↓ giảm tạ');
    await expect(row(page, '#n-a', 0).locator('.ltag')).toHaveText('giữ tạ');
    for (const sel of ['#n-b', '#n-c', '#n-a']) await row(page, sel, sel === '#n-b' ? 2 : 0).locator('.ltag').click();
    for (const [name, key] of [['Đỏ cam', 'red'], ['Vàng chanh', 'lime'], ['Thép xám', 'slate']]) {
      await page.getByRole('button', { name: 'Đổi màu' }).click();
      await page.getByRole('menuitemradio', { name: new RegExp(name) }).click();
      await expect(page.locator('html')).toHaveAttribute('data-accent', key);
      for (const s of ['#n-b .lr[data-i="2"] .ltag', '#n-c .lr[data-i="0"] .ltag', '#n-a .lr[data-i="0"] .ltag', '#n-b .lwhy', '#n-c .lwhy', '#n-a .lwhy'])
        expect(await contrastOf(page, s), `${key}/${scheme} ${s}`).toBeGreaterThanOrEqual(4.5);
      if (key === 'lime') await shot(page, `mau-lime-${scheme}`, page.locator('#n-b .lwhy'));
    }
  });
}
