const { test, expect } = require('@playwright/test');

// Ngày theo giờ máy của trình duyệt, cộng thêm n ngày.
const dayOf = (page, n) => page.evaluate(n => {
  const d = new Date(); d.setDate(d.getDate() + n);
  const p = x => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}, n);

const row = (page, ex, i) => page.locator(`#v-nguc .lr[data-ex="${ex}"][data-i="${i}"]`);

test.describe('B. Ghi kg × rep', () => {
  let errs;
  test.beforeEach(async ({ page }) => {
    errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    // favicon.ico chưa có (việc của builder A) nên bỏ qua lỗi tải tài nguyên
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  });
  test.afterEach(async ({ page }) => {
    // (d) không lỗi JS; (e) chỉ có khoá test:
    expect(errs).toEqual([]);
    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys.filter(k => !k.startsWith('test:'))).toEqual([]);
  });

  test('(c) chưa có lịch sử: điền mức đề xuất và rep thấp nhất', async ({ page }) => {
    await page.goto('/?test');
    const r = row(page, 'b', 2);
    await expect(r.locator('input.lkg')).toHaveValue('15');
    await expect(r.locator('input.lrep')).toHaveValue('6');
    await expect(r.locator('.ltag')).toHaveText('đề xuất');
    // ô "Thực tế" cũ đã bỏ
    await expect(page.locator('label.kg')).toHaveCount(0);
    // ô nhập không làm iOS phóng to, đủ cao để bấm
    const box = await r.locator('input.lkg').boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    const fs = await r.locator('input.lrep').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    expect(fs).toBeGreaterThanOrEqual(16);
    // làm nóng K1: 10 rep; bài không tạ chỉ có ô rep
    await expect(row(page, 'b', 0).locator('input.lrep')).toHaveValue('10');
    await expect(page.locator('#v-bung .lr[data-ex="c"][data-i="0"] input.lkg')).toHaveCount(0);
    await expect(page.locator('#v-bung .lr[data-ex="c"][data-i="0"] input.lrep')).toHaveValue('8');
  });

  test('(c) đổi cân nặng: ô đề xuất cập nhật, ô đã sửa giữ nguyên', async ({ page }) => {
    await page.goto('/?test');
    await row(page, 'b', 3).locator('input.lkg').fill('12,5');
    await page.locator('#v-nguc details.calc summary').click();
    await page.locator('#v-nguc .bw').fill('90');
    await page.locator('#v-nguc .bw').dispatchEvent('input');
    await expect(row(page, 'b', 2).locator('input.lkg')).toHaveValue('22,5');
    await expect(row(page, 'b', 3).locator('input.lkg')).toHaveValue('12,5');
  });

  test('(a) tiêu chí 4: nhập 15 × 8 set 1 đẩy ngực, Xong → lần sau điền sẵn 15 × 8', async ({ page }) => {
    await page.goto('/?test');
    const r = row(page, 'b', 2);
    await r.locator('input.lkg').fill('15');
    await r.locator('input.lrep').fill('8');
    await r.locator('button.set').click();
    await expect(r.locator('button.set')).toHaveAttribute('aria-pressed', 'true');
    const today = await dayOf(page, 0);
    const log = await page.evaluate(() => window.MFT.load('log'));
    expect(log['nguc.b'][today][2]).toMatchObject({ k: 15, r: 8 });
    // sửa sau khi Xong → cập nhật bản ghi hôm nay
    await r.locator('input.lrep').fill('9');
    let log2 = await page.evaluate(() => window.MFT.load('log'));
    expect(log2['nguc.b'][today][2]).toMatchObject({ k: 15, r: 9 });
    await r.locator('input.lrep').fill('8');

    const tomorrow = await dayOf(page, 1);
    await page.goto(`/?test&today=${tomorrow}`);
    const r2 = row(page, 'b', 2);
    await expect(r2.locator('input.lkg')).toHaveValue('15');
    await expect(r2.locator('input.lrep')).toHaveValue('8');
    await expect(r2.locator('.ltag')).toHaveText('lần trước');
    // set khác chưa ghi → vẫn đề xuất
    await expect(row(page, 'b', 3).locator('.ltag')).toHaveText('đề xuất');
  });

  test('bỏ đánh dấu cùng ngày thì xoá bản ghi', async ({ page }) => {
    await page.goto('/?test');
    const b = row(page, 'b', 2).locator('button.set');
    await b.click();
    const today = await dayOf(page, 0);
    expect((await page.evaluate(() => window.MFT.load('log')))['nguc.b'][today][2]).toBeTruthy();
    // Thanh đồng hồ nghỉ (có sẵn) làm Playwright khó bấm lần hai trên khổ giả lập điện thoại: bấm bằng JS.
    await b.evaluate(el => el.click());
    const log = await page.evaluate(() => window.MFT.load('log'));
    expect(log['nguc.b']).toBeUndefined();
  });

  test('(b) tiêu chí 5: bấm Xong thì đồng hồ nghỉ chạy đúng 2:30', async ({ page }) => {
    await page.goto('/?test');
    await row(page, 'b', 2).locator('button.set').click();
    await expect(page.locator('#timer')).toHaveClass(/show/);
    await expect(page.locator('#tt')).toHaveText(/^2:(30|29)$/);
  });

  test('chế độ tập vẫn hiện ô kg × rep', async ({ page }) => {
    await page.goto('/?test');
    await page.locator('#gymbtn').click();
    await expect(row(page, 'b', 2).locator('input.lkg')).toBeVisible();
    await expect(row(page, 'b', 2).locator('input.lrep')).toBeVisible();
  });

  test('hàng set gọn trong khung, không tràn ngang', async ({ page }) => {
    await page.goto('/?test');
    const over = await page.evaluate(() => {
      const W = document.documentElement.clientWidth;
      return [...document.querySelectorAll('#v-nguc .lg *')].some(el => el.getBoundingClientRect().right > W + 0.5);
    });
    expect(over).toBe(false);
    const art = await page.locator('#n-b').boundingBox();
    const tag = await row(page, 'b', 2).locator('.ltag').boundingBox();
    expect(tag.x + tag.width).toBeLessThanOrEqual(art.x + art.width + 1);
  });
});
