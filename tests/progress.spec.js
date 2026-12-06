const { test, expect } = require('@playwright/test');

// D. Gợi ý tạ buổi sau — tiêu chí 8–10 và các luật đã chốt.
const TODAY = '2026-03-10', D1 = '2026-03-03', D2 = '2026-03-06';
const c = (k, r) => ({ k, r, t: 1 });
// Dựng lịch sử rồi mở trang ở "hôm nay" giả.
async function open(page, log, today = TODAY) {
  await page.goto('/?test');
  await page.evaluate(l => window.MFT.save('log', l), log);
  await page.goto(`/?test&today=${today}`);
}
const row = (page, view, ex, i) => page.locator(`#v-${view} .lr[data-ex="${ex}"][data-i="${i}"]`);
const W = [c(5, 10), c(10, 5)]; // 2 set khởi động của đẩy ngực tạ đòn

test.describe('D. Gợi ý tạ buổi sau', () => {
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

  test('tiêu chí 8: 2 buổi liền đủ 8 rep ở 15 kg/bên → 16,25 × 6, "↑ tăng tạ"', async ({ page }) => {
    await open(page, { 'nguc.b': { [D1]: [...W, c(15, 8), c(15, 8), c(15, 8)], [D2]: [...W, c(15, 8), c(15, 8), c(15, 8)] } });
    for (const i of [2, 3, 4]) {
      const r = row(page, 'nguc', 'b', i);
      await expect(r.locator('input.lkg')).toHaveValue('16,25');
      await expect(r.locator('input.lrep')).toHaveValue('6');
      await expect(r.locator('.ltag')).toHaveText('↑ tăng tạ');
    }
    // set khởi động không bị đổi: vẫn số lần trước
    await expect(row(page, 'nguc', 'b', 0).locator('input.lkg')).toHaveValue('5');
    await expect(row(page, 'nguc', 'b', 0).locator('input.lrep')).toHaveValue('10');
    await expect(row(page, 'nguc', 'b', 0).locator('.ltag')).toHaveText('lần trước');
    await expect(row(page, 'nguc', 'b', 1).locator('input.lkg')).toHaveValue('10');
    await expect(row(page, 'nguc', 'b', 1).locator('.ltag')).toHaveText('lần trước');
  });

  test('tiêu chí 9: chỉ 1 buổi đạt (buổi kia 7 rep) → 15, "giữ tạ"', async ({ page }) => {
    await open(page, { 'nguc.b': { [D1]: [...W, c(15, 8), c(15, 8), c(15, 7)], [D2]: [...W, c(15, 8), c(15, 8), c(15, 8)] } });
    for (const i of [2, 3, 4]) {
      const r = row(page, 'nguc', 'b', i);
      await expect(r.locator('input.lkg')).toHaveValue('15');
      await expect(r.locator('.ltag')).toHaveText('giữ tạ');
    }
  });

  test('chỉ 1 buổi có lịch sử → điền lần trước như giai đoạn 1 (tiêu chí 4)', async ({ page }) => {
    await open(page, { 'nguc.b': { [D2]: [...W, c(15, 8), 0, c(15, 8)] } });
    await expect(row(page, 'nguc', 'b', 2).locator('input.lkg')).toHaveValue('15');
    await expect(row(page, 'nguc', 'b', 2).locator('input.lrep')).toHaveValue('8');
    await expect(row(page, 'nguc', 'b', 2).locator('.ltag')).toHaveText('lần trước');
    await expect(row(page, 'nguc', 'b', 3).locator('.ltag')).toHaveText('đề xuất');
  });

  test('tiêu chí 10: 2 buổi liền có set 5 rep ở 15 → 13,75, "↓ giảm tạ"', async ({ page }) => {
    await open(page, { 'nguc.b': { [D1]: [...W, c(15, 7), c(15, 6), c(15, 5)], [D2]: [...W, c(15, 6), c(15, 5), c(15, 5)] } });
    for (const i of [2, 3, 4]) {
      const r = row(page, 'nguc', 'b', i);
      await expect(r.locator('input.lkg')).toHaveValue('13,75');
      await expect(r.locator('.ltag')).toHaveText('↓ giảm tạ');
    }
    await expect(row(page, 'nguc', 'b', 0).locator('input.lkg')).toHaveValue('5');
  });

  test('1 buổi thiếu, 1 buổi đủ → giữ tạ', async ({ page }) => {
    await open(page, { 'nguc.b': { [D1]: [...W, c(15, 8), c(15, 8), c(15, 8)], [D2]: [...W, c(15, 6), c(15, 5), c(15, 5)] } });
    await expect(row(page, 'nguc', 'b', 2).locator('input.lkg')).toHaveValue('15');
    await expect(row(page, 'nguc', 'b', 2).locator('.ltag')).toHaveText('giữ tạ');
  });

  test('chỉ xét 2 buổi gần nhất trước hôm nay', async ({ page }) => {
    const ok = [...W, c(15, 8), c(15, 8), c(15, 8)];
    await open(page, { 'nguc.b': { '2026-02-20': [...W, c(15, 5), c(15, 5), c(15, 5)], [D1]: ok, [D2]: ok } });
    await expect(row(page, 'nguc', 'b', 2).locator('input.lkg')).toHaveValue('16,25');
  });

  test('bài tạ đơn +2 kg/tay, rep về mức dưới', async ({ page }) => {
    const s = [c(12, 10), c(12, 10), c(12, 10)];
    await open(page, { 'nguc.c': { [D1]: s, [D2]: s } });
    await expect(row(page, 'nguc', 'c', 0).locator('input.lkg')).toHaveValue('14');
    await expect(row(page, 'nguc', 'c', 0).locator('input.lrep')).toHaveValue('8');
    await expect(row(page, 'nguc', 'c', 2).locator('.ltag')).toHaveText('↑ tăng tạ');
  });

  test('bài máy +5 kg (2 × 15: rep trên = rep dưới = 15)', async ({ page }) => {
    const s = [c(25, 15), c(25, 15)];
    await open(page, { 'nguc.a': { [D1]: s, [D2]: s } });
    await expect(row(page, 'nguc', 'a', 0).locator('input.lkg')).toHaveValue('30');
    await expect(row(page, 'nguc', 'a', 1).locator('input.lkg')).toHaveValue('30');
    await expect(row(page, 'nguc', 'a', 1).locator('input.lrep')).toHaveValue('15');
    await expect(row(page, 'nguc', 'a', 1).locator('.ltag')).toHaveText('↑ tăng tạ');
  });

  test('bài máy giảm 10% làm tròn theo bước 5 kg', async ({ page }) => {
    const s = [c(40, 12), c(40, 9)];
    await open(page, { 'nguc.a': { [D1]: s, [D2]: s } });
    await expect(row(page, 'nguc', 'a', 0).locator('input.lkg')).toHaveValue('35');
    await expect(row(page, 'nguc', 'a', 0).locator('.ltag')).toHaveText('↓ giảm tạ');
  });

  test('bài không tạ +1 rep; bài giữ +5 giây', async ({ page }) => {
    const s = [c(null, 12), c(null, 12), c(null, 12)];
    const p = [c(null, 30), c(null, 30)];
    await open(page, { 'bung.c': { [D1]: s, [D2]: s }, 'bung.e': { [D1]: p, [D2]: p } });
    const r = row(page, 'bung', 'c', 1);
    await expect(r.locator('input.lkg')).toHaveCount(0);
    await expect(r.locator('input.lrep')).toHaveValue('13');
    await expect(r.locator('.ltag')).toHaveText('↑ tăng rep');
    await expect(row(page, 'bung', 'e', 0).locator('input.lrep')).toHaveValue('35');
    await expect(row(page, 'bung', 'e', 0).locator('.ltag')).toHaveText('↑ tăng giây');
  });

  test('bài drop set không gợi ý tăng/giảm', async ({ page }) => {
    const s = [c(40, 12), c(40, 12)];
    await open(page, { 'nguc.e': { [D1]: s, [D2]: s } });
    await expect(row(page, 'nguc', 'e', 0).locator('input.lkg')).toHaveValue('40');
    await expect(row(page, 'nguc', 'e', 0).locator('.ltag')).toHaveText('lần trước');
  });

  test('đã ghi hôm nay → giữ số hôm nay; sửa ô → dùng số người dùng', async ({ page }) => {
    const ok = [...W, c(15, 8), c(15, 8), c(15, 8)];
    await open(page, { 'nguc.b': { [D1]: ok, [D2]: ok, [TODAY]: [0, 0, c(15, 7)] } });
    await expect(row(page, 'nguc', 'b', 2).locator('input.lkg')).toHaveValue('15');
    await expect(row(page, 'nguc', 'b', 2).locator('.ltag')).toHaveText('hôm nay');
    const r3 = row(page, 'nguc', 'b', 3);
    await expect(r3.locator('input.lkg')).toHaveValue('16,25');
    await r3.locator('input.lkg').fill('17,5');
    await expect(r3.locator('input.lkg')).toHaveValue('17,5');
    await expect(r3.locator('.ltag')).not.toHaveText('↑ tăng tạ');
    await r3.locator('button.set').click();
    const log = await page.evaluate(() => window.MFT.load('log'));
    expect(log['nguc.b'][TODAY][3]).toMatchObject({ k: 17.5 });
  });

  test('chạm nhãn hiện lý do một câu, chạm lại ẩn; vùng chạm ≥ 44px', async ({ page }) => {
    const ok = [...W, c(15, 8), c(15, 8), c(15, 8)];
    await open(page, { 'nguc.b': { [D1]: ok, [D2]: ok } });
    const tag = row(page, 'nguc', 'b', 2).locator('.ltag');
    const why = page.locator('#v-nguc #n-b .lwhy');
    await expect(why).toBeHidden();
    const box = await tag.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    await expect(tag).toHaveAttribute('aria-expanded', 'false');
    await tag.click();
    await expect(why).toBeVisible();
    await expect(why).toHaveText('2 buổi liền đủ 8 rep ở 15 kg → tăng 1,25 kg');
    await expect(tag).toHaveAttribute('aria-expanded', 'true');
    // chạm nhãn không bấm nhầm nút set
    await expect(row(page, 'nguc', 'b', 2).locator('button.set')).toHaveAttribute('aria-pressed', 'false');
    await tag.click();
    await expect(why).toBeHidden();
    // bàn phím: Enter mở lý do
    await tag.focus();
    await page.keyboard.press('Enter');
    await expect(why).toBeVisible();
    // chữ đủ tương phản ở 3 màu nhấn, nền sáng và tối
    for (const accent of ['red', 'lime', 'slate']) for (const scheme of ['light', 'dark']) {
      const ratio = await page.evaluate(([a, s]) => {
        document.documentElement.dataset.accent = a; document.documentElement.style.colorScheme = s;
        const lum = c => { const m = c.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * m[0] + .7152 * m[1] + .0722 * m[2]; };
        const bgOf = el => { while (el) { const b = getComputedStyle(el).backgroundColor; if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b)) return b; el = el.parentElement; } return 'rgb(255,255,255)'; };
        const out = [];
        for (const el of [document.querySelector('#n-b .lwhy'), document.querySelector('#n-b .lr[data-i="2"] .ltag')]) {
          const f = lum(getComputedStyle(el).color), b = lum(bgOf(el));
          out.push((Math.max(f, b) + .05) / (Math.min(f, b) + .05));
        }
        return Math.min(...out);
      }, [accent, scheme]);
      expect(ratio, `${accent}/${scheme}`).toBeGreaterThanOrEqual(3);
    }
  });

  test('API: MFT.log.suggest trả quyết định cho bài', async ({ page }) => {
    const ok = [...W, c(15, 8), c(15, 8), c(15, 8)];
    await open(page, { 'nguc.b': { [D1]: ok, [D2]: ok } });
    const s = await page.evaluate(() => window.MFT.log.suggest('nguc', 'b'));
    expect(s).toMatchObject({ dir: 'up', k: 16.25, r: 6 });
  });
});
