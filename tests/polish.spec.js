const { test, expect } = require('@playwright/test');
// H. Chốt thêm 06/12 tối: bước tạ cáp/máy nhẹ, Smith, sửa lỗi nhỏ GĐ2 a–f.
const TODAY = '2026-03-10', D1 = '2026-03-03', D2 = '2026-03-06';
const c = (k, r) => ({ k, r, t: 1 });
async function open(page, log, today = TODAY) {
  await page.goto('/?test');
  await page.evaluate(l => window.MFT.save('log', l), log);
  await page.goto(`/?test&today=${today}`);
}
const row = (page, view, ex, i) => page.locator(`#v-${view} .lr[data-ex="${ex}"][data-i="${i}"]`);

let errs;
test.beforeEach(async ({ page }) => {
  errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
});
test.afterEach(async ({ page }) => {
  expect(errs).toEqual([]);
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter(k => !k.startsWith('test:'))).toEqual([]);
});

test.describe('1. Bước tạ cáp/máy nhẹ', () => {
  test('ép cáp 7,5 kg/bên, 2 buổi đạt → 10 kg/bên, lý do ghi tăng 2,5 kg', async ({ page }) => {
    const s = [c(7.5, 15), c(7.5, 15), c(7.5, 15)];
    await open(page, { 'nguc.d': { [D1]: s, [D2]: s } });
    for (const i of [0, 1, 2]) {
      await expect(row(page, 'nguc', 'd', i).locator('input.lkg')).toHaveValue('10');
      await expect(row(page, 'nguc', 'd', i).locator('input.lrep')).toHaveValue('12');
    }
    const tag = row(page, 'nguc', 'd', 0).locator('.ltag');
    await expect(tag).toHaveText('↑ tăng tạ');
    await tag.click();
    await expect(page.locator('#lwhy-nguc-d')).toHaveText('2 buổi liền đủ 15 rep ở 7,5 kg → tăng 2,5 kg');
  });

  test('máy 25 kg, 2 buổi đạt → 30 kg (từ 20 kg giữ bước 5)', async ({ page }) => {
    const s = [c(25, 15), c(25, 15)];
    await open(page, { 'nguc.a': { [D1]: s, [D2]: s } });
    await expect(row(page, 'nguc', 'a', 0).locator('input.lkg')).toHaveValue('30');
    const tag = row(page, 'nguc', 'a', 0).locator('.ltag');
    await tag.click();
    await expect(page.locator('#lwhy-nguc-a')).toHaveText('2 buổi liền đủ 15 rep ở 25 kg → tăng 5 kg');
  });

  test('máy 15 kg, 2 buổi thiếu → giảm 10% làm tròn theo bước 2,5: 12,5 kg', async ({ page }) => {
    const s = [c(15, 12), c(15, 9)];
    await open(page, { 'nguc.a': { [D1]: s, [D2]: s } });
    await expect(row(page, 'nguc', 'a', 0).locator('input.lkg')).toHaveValue('12,5');
    const tag = row(page, 'nguc', 'a', 0).locator('.ltag');
    await expect(tag).toHaveText('↓ giảm tạ');
    await tag.click();
    await expect(page.locator('#lwhy-nguc-a')).toHaveText('2 buổi liền có set dưới 15 rep ở 15 kg → giảm 10%, còn 12,5 kg');
  });

  test('Smith dưới 20 kg/bên vẫn bước tạ đòn: 10 → 11,25 kg/bên', async ({ page }) => {
    const s = Array.from({ length: 5 }, () => c(10, 8));
    await open(page, { 'nguc.b~smith': { [D1]: s, [D2]: s } });
    await page.evaluate(() => window.MFT.swap.apply('nguc', 'b', 'smith'));
    await expect(row(page, 'nguc', 'b', 4).locator('input.lkg')).toHaveValue('11,25');
  });
});

test.describe('2. Lỗi a: đồng hồ nghỉ dùng tên bài thay', () => {
  test('nhãn "Nghỉ ·", "tiếp theo:" và dòng thời gian theo bài thay', async ({ page }) => {
    await page.goto(`/?test&today=${TODAY}`);
    await page.evaluate(() => { window.MFT.swap.apply('nguc', 'a', 'cap-ngang'); window.MFT.swap.apply('nguc', 'b', 'smith'); });
    expect(await page.evaluate(() => window.MFT.swap.nameOf('nguc', 'a'))).toContain('Ép cáp ngang ngực');
    await expect(page.locator('#v-nguc .tl [data-to="n-a"]')).toHaveAttribute('aria-label', /Ép cáp ngang ngực/);
    await row(page, 'nguc', 'a', 0).locator('button.set').click();
    await expect(page.locator('#tlbl')).toHaveText(/^Nghỉ · Ép cáp ngang ngực/);
    await row(page, 'nguc', 'a', 1).locator('button.set').click();
    await expect(page.locator('#tlbl')).toHaveText(/^Nghỉ · tiếp theo: Đẩy ngực máy Smith/);
    // về bài gốc → tên gốc
    await page.evaluate(() => window.MFT.swap.apply('nguc', 'a', ''));
    await expect(page.locator('#v-nguc .tl [data-to="n-a"]')).toHaveAttribute('aria-label', /máy bướm/);
    expect(await page.evaluate(() => window.MFT.swap.nameOf('nguc', 'a'))).toContain('máy bướm');
  });
});

test.describe('3–7. Nội dung bài thay', () => {
  test('b: ép cáp thấp lên không còn máy bướm, có bài nhắm ngực trên', async ({ page }) => {
    await page.goto('/?test');
    const A = await page.evaluate(() => window.MFT_ALTS['nguc.d'].map(x => ({ id: x.id, n: x.n, why: x.why, form: x.form.join(' ') })));
    expect(A.some(x => /bướm|pec deck/i.test(x.n))).toBe(false);
    expect(A.length).toBeGreaterThanOrEqual(2);
    expect(A.every(x => /ngực trên|thấp lên|dốc/i.test(x.n + ' ' + x.why + ' ' + x.form))).toBe(true);
  });

  test('c: đạp đùi chân thấp: tên và form cùng "rộng bằng hông"', async ({ page }) => {
    await page.goto('/?test');
    const x = await page.evaluate(() => window.MFT_ALTS['chan.e'].find(x => x.id === 'leg-press-hep'));
    expect(x.n).toContain('rộng bằng hông');
    expect(x.n).not.toMatch(/hẹp/);
    expect(x.form.join(' ')).toContain('rộng bằng hông');
    expect(x.form.join(' ')).not.toMatch(/rộng hơn hông|hẹp/);
  });

  test('d: mọi bài Smith trừ thanh 15 kg', async ({ page }) => {
    await page.goto('/?test');
    const bad = await page.evaluate(() => {
      const M = window.MFT, out = [], V = k => M.VIEWS.find(v => v.key === k).args();
      const side = tot => { const w = Math.max(0, M.r((tot - 15) / 2)); return w > 0 ? M.kg(w, '/bên') : '0 kg/bên'; };
      const T = [
        ['nguc', 'b', 'smith', 2, a => .72 * a.R],
        ['nguc', 'e', 'smith', 0, a => .6 * a.R],
        ['taysau', 'a', 'smith-tay-hep', 0, a => a.pd * 1.7],
        ['lung', 'b', 'smith', 1, a => a.rs * 2 + 20],
        ['chan', 'a', 'smith', 2, a => a.sq * 2 + 20],
        ['chan', 'c', 'smith-chan-truoc', 0, a => a.bw * .75],
        ['chan', 'f', 'smith-kieng', 0, a => a.bw * .9],
      ];
      T.forEach(([v, id, alt, i, tot]) => { const a = V(v), x = window.MFT_ALTS[v + '.' + id].find(x => x.id === alt);
        const got = x.ld(a)[i], want = side(tot(a));
        if (got !== want) out.push(`${v}.${id}~${alt}: ${got} ≠ ${want}`);
        if (!/thanh Smith 15 kg/.test(x.ln || '')) out.push(`${v}.${id}~${alt}: ghi chú chưa nói thanh 15 kg`); });
      // không còn bài Smith nào ngoài danh sách
      Object.entries(window.MFT_ALTS).forEach(([k, L]) => L.forEach(x => { if (/smith/i.test(x.n) && !T.some(t => `${t[0]}.${t[1]}` === k && t[2] === x.id)) out.push('thiếu kiểm: ' + k + '~' + x.id); }));
      return out;
    });
    expect(bad).toEqual([]);
  });

  test('e: đạp đùi nặng 1,0 × cân nặng mỗi bên', async ({ page }) => {
    await page.goto('/?test');
    const r = await page.evaluate(() => { const M = window.MFT, a = M.VIEWS.find(v => v.key === 'chan').args();
      const L = window.MFT_ALTS['chan.a'].find(x => x.id === 'leg-press').ld(a); return [L[2], L[4], M.kg(a.bw, '/bên')]; });
    expect(r[0]).toBe(r[2]); expect(r[1]).toBe(r[2]);
  });

  test('f: khởi động xoay vai ngoài với cáp có nút Đổi bài: dây kháng lực, tạ đơn nằm nghiêng', async ({ page }) => {
    await page.goto(`/?test&today=${TODAY}#vai`);
    await expect(page.locator('#v-vai')).toBeVisible();
    const card = page.locator('#v-vai #v-w');
    const btn = card.getByRole('button', { name: 'Đổi bài' });
    await expect(btn).toBeVisible();
    await btn.click();
    const opts = card.locator('.swp button[data-alt]:not([data-alt=""])');
    await expect(opts).toHaveCount(2);
    await expect(opts.nth(0)).toContainText('dây kháng lực');
    await expect(opts.nth(1)).toContainText('tạ đơn');
    await expect(opts.nth(1)).toContainText('nằm nghiêng');
    for (const b of await card.locator('.swp button').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await opts.nth(0).click();
    await expect(card.locator('h3')).toContainText('dây kháng lực');
    await expect(card.locator('.meta .mw')).toHaveText('Mức dây nhẹ');
    await btn.click();
    await opts.nth(1).click();
    await expect(card.locator('h3')).toContainText('nằm nghiêng');
    await expect(card.locator('.meta .mw')).toHaveText('Tạ nhẹ · 1–2 kg');
    await expect(card.locator('ul.form')).toContainText('khuỷu');
    await expect(card.locator('.lr input.lkg')).toHaveCount(0);
    await expect(card.locator('.lr input.lrep').first()).toHaveValue('12');
    await card.locator('.lr').first().locator('button.set').click();
    await expect(page.locator('#tlbl')).toHaveText(/nằm nghiêng/);
  });
});

test('hình bài giãn cơ (1 tư thế) chạy qua nửa nhịp không lỗi JS', async ({ page }) => {
  await page.goto('/?test#vai');
  await page.evaluate(() => { const a = window.MFT.ANS.find(x => x.fig.dataset.a === 'vai|z'); a.el = 1.5; a.playing = true; a.vis = true; });
  await page.locator('#v-vai figure.anim[data-a="vai|z"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.evaluate(() => { const a = window.MFT.ANS.find(x => x.fig.dataset.a === 'vai|z'); a.el = 1.5; });
  await page.waitForTimeout(200);
});

test('máy 20 kg 2 buổi thiếu rep → giảm còn 17,5 (bước 2,5 dưới 20 kg)', async ({ page }) => {
  await page.goto('/?test&today=2026-04-10');
  await page.evaluate(() => { const set = () => ({ k: 20, r: 6, t: 1 }); window.MFT.save('log', { 'x.m': { '2026-04-01': [set(), set(), set()], '2026-04-05': [set(), set(), set()] } }); });
  await page.goto('/?test&today=2026-04-10');
  const d = await page.evaluate(() => window.MFT.log.decide('x.m', { n: 'Máy thử', eq: 'mach', warm: 0, meta: [['Set chính', '3 × 10–12']] }, ['20 kg', '20 kg', '20 kg'], 'kg', 3, '2026-04-10'));
  expect(d.dir).toBe('down'); expect(d.k).toBe(17.5);
});
