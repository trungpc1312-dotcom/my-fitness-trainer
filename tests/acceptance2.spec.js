// Nghiệm thu giai đoạn 2 — tiêu chí 8–12 trong spec.md, thao tác qua giao diện như người dùng:
// gõ kg/rep vào ô, bấm nút set, đổi ngày bằng /?test&today=YYYY-MM-DD, bấm "Đổi bài".
// Không dựng sẵn log bằng MFT.save: mọi buổi tập đều "tập thật" qua UI.
const { test, expect } = require('@playwright/test');
// SHOW_BUGS=1 npx playwright test … để xem lỗi thật của các test BUG-xx (bỏ test.fail).
const SHOW_BUGS = !!process.env.SHOW_BUGS;

const D = ['2026-04-06', '2026-04-08', '2026-04-10', '2026-04-13', '2026-04-15'];
const goDay = async (page, d, hash = 'nguc') => {
  await page.goto(`/?test&today=${d}#${hash}`);
  await expect(page.locator(`#v-${hash}`)).toBeVisible();
};
const row = (page, sel, i) => page.locator(`${sel} .lr[data-i="${i}"]`);

// Một set như người dùng: (sửa ô nếu cần) → bấm nút set → bỏ qua đồng hồ nghỉ.
async function doSet(page, sel, i, kg, rep) {
  const r = row(page, sel, i);
  if (kg != null) await r.locator('input.lkg').fill(String(kg));
  if (rep != null) await r.locator('input.lrep').fill(String(rep));
  await r.locator('button.set').click();
  await expect(r.locator('button.set')).toHaveAttribute('aria-pressed', 'true');
  const t = page.locator('#timer');
  if (await t.evaluate(el => el.classList.contains('show'))) { await page.locator('#tskip').click(); await expect(t).not.toHaveClass(/show/); }
}
// Buổi đẩy ngực tạ đòn: 2 set khởi động giữ số điền sẵn, 3 set làm việc theo reps.
async function benchSession(page, day, kg, reps) {
  await goDay(page, day);
  await doSet(page, '#n-b', 0);
  await doSet(page, '#n-b', 1);
  for (let j = 0; j < 3; j++) await doSet(page, '#n-b', 2 + j, kg, reps[j]);
}
async function pickAlt(page, sel, altName) {
  const c = page.locator(sel);
  await c.getByRole('button', { name: 'Đổi bài' }).click();
  await expect(c.locator('.swp')).toBeVisible();
  await c.locator('.swp button', { hasText: altName }).click();
  await expect(c.locator('.swp')).toBeHidden();
  await expect(c.locator('h3')).toContainText(altName);
}

let errs;
test.beforeEach(async ({ page }) => {
  errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
  page.on('dialog', d => { errs.push('dialog: ' + d.message()); d.dismiss(); });
});
test.afterEach(async ({ page }) => {
  expect(errs, 'không có lỗi JS').toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => !k.startsWith('test:')))).toEqual([]);
});

test.describe('Tiêu chí 8: 2 buổi liền đủ 8 rep ở 15 kg/bên → 16,25 × 6, "↑ tăng tạ"', () => {
  test('tập thật 2 buổi qua UI, buổi 3 điền 16,25 × 6, chạm nhãn thấy lý do', async ({ page }) => {
    await benchSession(page, D[0], 15, [8, 8, 8]);
    // buổi 2: chỉ có 1 buổi trước → điền "lần trước" 15 × 8 (giai đoạn 1), không gợi ý
    await goDay(page, D[1]);
    for (const i of [2, 3, 4]) {
      await expect(row(page, '#n-b', i).locator('input.lkg')).toHaveValue('15');
      await expect(row(page, '#n-b', i).locator('input.lrep')).toHaveValue('8');
      await expect(row(page, '#n-b', i).locator('.ltag')).toHaveText('lần trước');
    }
    for (const i of [0, 1, 2, 3, 4]) await doSet(page, '#n-b', i); // bấm Xong, giữ số điền sẵn
    await goDay(page, D[2]);
    for (const i of [2, 3, 4]) {
      const r = row(page, '#n-b', i);
      await expect(r.locator('input.lkg')).toHaveValue('16,25');
      await expect(r.locator('input.lrep')).toHaveValue('6');
      await expect(r.locator('.ltag')).toHaveText('↑ tăng tạ');
    }
    // set khởi động K1, K2 không bị tính, giữ số lần trước
    await expect(row(page, '#n-b', 0).locator('.ltag')).toHaveText('lần trước');
    await expect(row(page, '#n-b', 1).locator('.ltag')).toHaveText('lần trước');
    // chạm nhãn → lý do một câu
    const why = page.locator('#n-b .lwhy');
    await expect(why).toBeHidden();
    await row(page, '#n-b', 3).locator('.ltag').click();
    await expect(why).toBeVisible();
    await expect(why).toContainText('8 rep');
    await expect(why).toContainText('15 kg');
    expect(((await why.textContent()).match(/[.!?](\s|$)/g) || []).length, 'một câu').toBeLessThanOrEqual(1);
    await expect(row(page, '#n-b', 3).locator('button.set')).toHaveAttribute('aria-pressed', 'false');
    // nhãn không tràn khỏi màn hình
    const W = page.viewportSize().width;
    for (const i of [2, 3, 4]) { const b = await row(page, '#n-b', i).locator('.ltag').boundingBox(); expect(b.x + b.width).toBeLessThanOrEqual(W + 0.5); }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    // bấm Xong với số gợi ý → lưu 16,25 × 6
    await doSet(page, '#n-b', 2);
    const log = await page.evaluate(() => window.MFT.load('log'));
    expect(log['nguc.b'][D[2]][2]).toMatchObject({ k: 16.25, r: 6 });
    if (test.info().project.name === 'phone-360') { await row(page, '#n-b', 3).locator('.ltag').scrollIntoViewIfNeeded(); await page.screenshot({ path: '/home/claude/shots/p2-tc8-tang-ta.png' }); }
  });

  test('người dùng sửa ô gợi ý → lưu số người dùng nhập', async ({ page }) => {
    await benchSession(page, D[0], 15, [8, 8, 8]);
    await benchSession(page, D[1], 15, [8, 8, 8]);
    await goDay(page, D[2]);
    await expect(row(page, '#n-b', 2).locator('input.lkg')).toHaveValue('16,25');
    await doSet(page, '#n-b', 2, '15', '8');
    await expect(row(page, '#n-b', 2).locator('.ltag')).not.toHaveText('↑ tăng tạ');
    const log = await page.evaluate(() => window.MFT.load('log'));
    expect(log['nguc.b'][D[2]][2]).toMatchObject({ k: 15, r: 8 });
  });
});

test.describe('Tiêu chí 9: chỉ 1 buổi đạt rep trên → vẫn 15 kg, "giữ tạ"', () => {
  test('buổi 1 đạt 8-8-8, buổi 2 được 8-8-7 → buổi 3 giữ 15 kg', async ({ page }) => {
    await benchSession(page, D[0], 15, [8, 8, 8]);
    await benchSession(page, D[1], 15, [8, 8, 7]);
    await goDay(page, D[2]);
    for (const i of [2, 3, 4]) {
      await expect(row(page, '#n-b', i).locator('input.lkg')).toHaveValue('15');
      await expect(row(page, '#n-b', i).locator('.ltag')).toHaveText('giữ tạ');
    }
    await row(page, '#n-b', 2).locator('.ltag').click();
    await expect(page.locator('#n-b .lwhy')).toBeVisible();
    await expect(page.locator('#n-b .lwhy')).toContainText('15 kg');
  });

  test('buổi 1 được 7, buổi 2 và 3 đạt 8 → buổi 4 tăng (chỉ xét 2 buổi gần nhất)', async ({ page }) => {
    await benchSession(page, D[0], 15, [8, 7, 7]);
    await benchSession(page, D[1], 15, [8, 8, 8]);
    await goDay(page, D[2]);
    await expect(row(page, '#n-b', 2).locator('.ltag')).toHaveText('giữ tạ');
    for (let j = 0; j < 5; j++) await doSet(page, '#n-b', j, j < 2 ? null : '15', j < 2 ? null : '8');
    await goDay(page, D[3]);
    await expect(row(page, '#n-b', 2).locator('input.lkg')).toHaveValue('16,25');
    await expect(row(page, '#n-b', 2).locator('.ltag')).toHaveText('↑ tăng tạ');
  });
});

test.describe('Tiêu chí 10: 2 buổi liền có set dưới 6 rep ở 15 kg → 13,75, "↓ giảm tạ"', () => {
  test('buổi 1: 7-6-5, buổi 2: 6-5-5 → buổi 3 điền 13,75', async ({ page }) => {
    await benchSession(page, D[0], 15, [7, 6, 5]);
    await benchSession(page, D[1], 15, [6, 5, 5]);
    await goDay(page, D[2]);
    for (const i of [2, 3, 4]) {
      await expect(row(page, '#n-b', i).locator('input.lkg')).toHaveValue('13,75');
      await expect(row(page, '#n-b', i).locator('.ltag')).toHaveText('↓ giảm tạ');
    }
    await row(page, '#n-b', 4).locator('.ltag').click();
    await expect(page.locator('#n-b .lwhy')).toContainText('13,75');
    if (test.info().project.name === 'phone-360') { await page.locator('#n-b .lwhy').scrollIntoViewIfNeeded(); await page.screenshot({ path: '/home/claude/shots/p2-tc10-giam-ta.png' }); }
  });

  test('chỉ 1 buổi thiếu rep → giữ tạ (không giảm)', async ({ page }) => {
    await benchSession(page, D[0], 15, [8, 8, 8]);
    await benchSession(page, D[1], 15, [6, 5, 5]);
    await goDay(page, D[2]);
    await expect(row(page, '#n-b', 2).locator('input.lkg')).toHaveValue('15');
    await expect(row(page, '#n-b', 2).locator('.ltag')).toHaveText('giữ tạ');
  });
});

// "máy ép ngực": nguc.a là "Ép ngực máy bướm", nguc.e là "Máy đẩy ngực ngồi" — kiểm cả hai.
for (const [sel, origRe] of [['#n-a', /Ép ngực máy bướm/], ['#n-e', /Máy đẩy ngực/]]) {
  test.describe(`Tiêu chí 11: đổi bài ở ${sel}`, () => {
    test(`bấm "Đổi bài", chọn bài thay → form, hít thở, ô kg × rep; hôm sau về bài gốc (${sel})`, async ({ page }) => {
      await goDay(page, D[0]);
      const c = page.locator(sel);
      await expect(c.locator('h3')).toHaveText(origRe);
      const n = await c.locator('.lr').count();
      const origForm = await c.locator('ul.form li').first().textContent();
      await c.getByRole('button', { name: 'Đổi bài' }).click();
      const opts = c.locator('.swp button[data-alt]:not([data-alt=""])');
      expect(await opts.count()).toBeGreaterThanOrEqual(2);
      expect(await opts.count()).toBeLessThanOrEqual(3);
      const altName = (await opts.first().locator('b').textContent()).trim();
      await opts.first().click();
      await expect(c.locator('h3')).toContainText(altName);
      await expect(c.locator('.swl')).toBeVisible();
      await expect(c.locator('ul.form li').first()).toBeVisible();
      await expect(c.locator('ul.form li').first()).not.toHaveText(origForm);
      await expect(c.locator('.breath')).toContainText('Hít vào');
      await expect(c.locator('.breath')).toContainText('Thở ra');
      await expect(c.locator('.meta')).toContainText(/\d+\s*×\s*\d+/); // khoảng rep
      await expect(c.locator('.meta')).toContainText(/Tạ\s*\d/);       // mức tạ gợi ý
      await expect(c.locator('.lr')).toHaveCount(n);
      await expect(c.locator('.lr input.lkg')).toHaveCount(n);
      await expect(c.locator('.lr input.lrep')).toHaveCount(n);
      for (let i = 0; i < n; i++) await expect(row(page, sel, i).locator('input.lkg')).toHaveValue(/^\d/);
      // nhập được và lưu riêng cho bài thay
      await doSet(page, sel, 0, '10', '12');
      const altId = await c.locator('.swp button[aria-pressed="true"]').getAttribute('data-alt');
      const log = await page.evaluate(() => window.MFT.load('log'));
      expect(log[`nguc.${sel.slice(3)}~${altId}`][D[0]][0]).toMatchObject({ k: 10, r: 12 });
      if (test.info().project.name === 'phone-360' && sel === '#n-a') { await c.locator('h3').scrollIntoViewIfNeeded(); await page.screenshot({ path: '/home/claude/shots/p2-tc11-bai-thay.png' }); }
      // hôm sau: bài gốc
      await goDay(page, D[1]);
      await expect(c.locator('h3')).toHaveText(origRe);
      await expect(c.locator('.swl')).toBeHidden();
      await expect(c.locator('ul.form li').first()).toHaveText(origForm);
      await expect(c.locator('.swback')).toBeHidden();
    });
  });
}

test.describe('Tiêu chí 12: chọn lại bài thay buổi khác → điền sẵn số lần trước của bài thay', () => {
  test('ngày 1 tập cáp thay máy bướm, ngày 2 bài gốc, ngày 3 chọn lại cáp → 6 × 15', async ({ page }) => {
    await goDay(page, D[0]);
    await pickAlt(page, '#n-a', 'Ép cáp ngang ngực');
    await doSet(page, '#n-a', 0, '6', '15');
    await doSet(page, '#n-a', 1, '6', '14');
    // ngày 2: bài gốc, ô không mang số bài thay
    await goDay(page, D[1]);
    await expect(page.locator('#n-a h3')).toHaveText(/Ép ngực máy bướm/);
    await expect(row(page, '#n-a', 0).locator('input.lkg')).not.toHaveValue('6');
    await expect(row(page, '#n-a', 0).locator('.ltag')).toHaveText('đề xuất');
    await doSet(page, '#n-a', 0, '25', '15');
    // ngày 3: chọn bài thay khác trước → không mang số của cáp
    await goDay(page, D[2]);
    await pickAlt(page, '#n-a', 'Bay tạ đơn');
    await expect(row(page, '#n-a', 0).locator('input.lkg')).not.toHaveValue('6');
    await expect(row(page, '#n-a', 0).locator('.ltag')).toHaveText('đề xuất');
    // chọn lại cáp → số lần trước của cáp
    await pickAlt(page, '#n-a', 'Ép cáp ngang ngực');
    await expect(row(page, '#n-a', 0).locator('input.lkg')).toHaveValue('6');
    await expect(row(page, '#n-a', 0).locator('input.lrep')).toHaveValue('15');
    await expect(row(page, '#n-a', 1).locator('input.lrep')).toHaveValue('14');
    await expect(row(page, '#n-a', 0).locator('.ltag')).toHaveText('lần trước');
    // về bài gốc → số của bài gốc (25 × 15 ngày 2)
    await page.locator('#n-a').getByRole('button', { name: 'Về bài gốc' }).click();
    await expect(row(page, '#n-a', 0).locator('input.lkg')).toHaveValue('25');
  });

  test('bài thay cũng có gợi ý tạ: 2 buổi cáp đủ 15 rep → buổi 3 "↑ tăng tạ"', async ({ page }) => {
    for (const d of [D[0], D[1]]) {
      await goDay(page, d);
      await pickAlt(page, '#n-a', 'Ép cáp ngang ngực');
      await doSet(page, '#n-a', 0, '5', '15');
      await doSet(page, '#n-a', 1, '5', '15');
    }
    await goDay(page, D[2]);
    await expect(row(page, '#n-a', 0).locator('.ltag')).toHaveText('đề xuất'); // bài gốc chưa tập
    await pickAlt(page, '#n-a', 'Ép cáp ngang ngực');
    await expect(row(page, '#n-a', 0).locator('.ltag')).toHaveText('↑ tăng tạ');
    await expect(row(page, '#n-a', 0).locator('input.lkg')).toHaveValue('7,5'); // cáp nhẹ < 20 kg: +2,5 kg (chốt 06/12 tối)
    await expect(row(page, '#n-a', 0).locator('input.lrep')).toHaveValue('15');
  });
});
