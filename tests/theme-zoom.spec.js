const { test, expect } = require('@playwright/test');
const hot = page => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--hot').trim().toLowerCase());

test('đổi màu vàng chanh: biến --hot, chữ tối trên tab, giữ sau khi tải lại', async ({ page }) => {
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto('/?test');
  expect(await hot(page)).toBe('#ff4d2e');
  const btn = page.getByRole('button', { name: 'Đổi màu' });
  await expect(btn).toBeVisible();
  const bb = await btn.boundingBox(); expect(bb.height).toBeGreaterThanOrEqual(44); expect(bb.width).toBeGreaterThanOrEqual(44);
  await btn.click();
  const lime = page.getByRole('menuitemradio', { name: /Vàng chanh/ });
  await expect(lime).toBeVisible();
  await expect(page.getByRole('menuitemradio')).toHaveCount(3);
  await lime.click();
  expect(await hot(page)).toBe('#d4e600');
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'lime');
  const tab = page.locator('.tabin button[aria-selected=true]');
  await expect(tab).toHaveCSS('color', 'rgb(22, 24, 29)');
  await expect(tab).toHaveCSS('background-color', 'rgb(212, 230, 0)');
  // marker mũi tên đi theo biến
  const mk = await page.evaluate(() => getComputedStyle(document.querySelector('#ah path')).fill);
  expect(mk).toBe('rgb(212, 230, 0)');
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter(k => !k.startsWith('test:'))).toEqual([]);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('test:theme')).accent)).toBe('lime');
  await page.reload();
  expect(await hot(page)).toBe('#d4e600');
  await expect(page.locator('.tabin button[aria-selected=true]')).toHaveCSS('color', 'rgb(22, 24, 29)');
  // đổi lại thép xám: chữ trên nền nhấn màu trắng
  await page.getByRole('button', { name: 'Đổi màu' }).click();
  await page.getByRole('menuitemradio', { name: /Thép xám/ }).click();
  expect(await hot(page)).toBe('#64748b');
  await expect(page.locator('.tabin button[aria-selected=true]')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(page.getByRole('menuitemradio').first()).toBeHidden();
  expect(errs).toEqual([]);
});

test('bảng màu đóng khi bấm ra ngoài hoặc Esc', async ({ page }) => {
  await page.goto('/?test');
  await page.getByRole('button', { name: 'Đổi màu' }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toBeHidden();
  await page.getByRole('button', { name: 'Đổi màu' }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.locator('h1').click();
  await expect(page.getByRole('menu')).toBeHidden();
});

test('chạm hình chuyển động: phóng to hết chiều ngang, hình vẫn chạy, Đóng thu lại', async ({ page }) => {
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto('/?test');
  await page.evaluate(() => { window.__z = []; document.addEventListener('mft:zoom', e => window.__z.push(e.detail.on)); });
  const fig = page.locator('#v-nguc figure.anim[data-a]').first();
  const stage = fig.locator('.stage');
  await stage.scrollIntoViewIfNeeded();
  const vw = await page.evaluate(() => document.documentElement.clientWidth);
  const w0 = (await stage.boundingBox()).width;
  expect(w0).toBeLessThan(vw - 10);
  await stage.click();
  await expect(fig).toHaveClass(/\bzm\b/, { timeout: 10000 });
  const b1 = await stage.boundingBox();
  expect(Math.abs(b1.width - vw)).toBeLessThanOrEqual(2);
  expect(Math.abs(b1.x)).toBeLessThanOrEqual(2);
  // hình vẫn chạy
  const s1 = await fig.locator('.sv').innerHTML();
  // chạy song song nặng (WebGL phần mềm) có thể làm chậm khung hình → chờ tối đa 4 s
  await expect.poll(() => fig.locator('.sv').innerHTML(), { timeout: 4000 }).not.toBe(s1);
  const close = fig.getByRole('button', { name: 'Đóng' });
  await expect(close).toBeVisible();
  const cb = await close.boundingBox(); expect(cb.height).toBeGreaterThanOrEqual(44); expect(cb.width).toBeGreaterThanOrEqual(44);
  await close.click();
  await expect(fig).not.toHaveClass(/\bzm\b/);
  expect(Math.abs((await stage.boundingBox()).width - w0)).toBeLessThanOrEqual(2);
  // chạm lần nữa mở, chạm tiếp thu lại
  await stage.click();
  await expect(fig).toHaveClass(/\bzm\b/);
  await stage.click({ position: { x: 60, y: 120 } });
  await expect(fig).not.toHaveClass(/\bzm\b/);
  expect(await page.evaluate(() => window.__z)).toEqual([true, false, true, false]);
  // bấm Tạm dừng / Xem chậm không phóng to
  await fig.locator('.play').click();
  await fig.locator('.spd').click();
  await expect(fig).not.toHaveClass(/\bzm\b/);
  expect(errs).toEqual([]);
});

test('không bắt nhầm: nút trong .stage và thao tác kéo không phóng to', async ({ page }) => {
  await page.goto('/?test');
  const fig = page.locator('#v-nguc figure.anim[data-a]').first();
  const stage = fig.locator('.stage');
  await stage.scrollIntoViewIfNeeded();
  await page.evaluate(() => { const b = document.createElement('button'); b.type = 'button'; b.className = 'tstbtn'; b.textContent = 'Bên'; b.style.cssText = 'position:absolute;bottom:6px;left:6px;min-height:44px';
    document.querySelector('#v-nguc figure.anim[data-a] .stage').appendChild(b); });
  await stage.locator('.tstbtn').click();
  await expect(fig).not.toHaveClass(/\bzm\b/);
  const b = await stage.boundingBox();
  await page.mouse.move(b.x + 80, b.y + 100); await page.mouse.down();
  await page.mouse.move(b.x + 140, b.y + 104, { steps: 5 }); await page.mouse.up();
  await expect(fig).not.toHaveClass(/\bzm\b/);
});

test('hình 2 tư thế (.stage.two) cũng phóng to được', async ({ page }) => {
  await page.goto('/?test');
  const views = await page.evaluate(() => [...document.querySelectorAll('.stage.two')].map(s => s.closest('.view').dataset.view));
  test.skip(!views.length, 'không có .stage.two');
  await page.locator(`.tabin button[data-go="${views[0]}"]`).click();
  const stage = page.locator(`#v-${views[0]} .stage.two`).first();
  await stage.scrollIntoViewIfNeeded();
  await stage.click();
  const vw = await page.evaluate(() => document.documentElement.clientWidth);
  expect(Math.abs((await stage.boundingBox()).width - vw)).toBeLessThanOrEqual(2);
  await stage.locator('xpath=..').getByRole('button', { name: 'Đóng' }).click();
  await expect(stage.locator('xpath=..')).not.toHaveClass(/\bzm\b/);
});

test('nút phút chính trên dải thời gian đổi theo màu nhấn', async ({ page }) => {
  await page.goto('/?test');
  await page.evaluate(() => { document.documentElement.dataset.accent = 'lime'; });
  const bg = await page.locator('#v-nguc .tl button.k').first().evaluate(e => getComputedStyle(e).backgroundColor);
  expect(bg).toBe('rgb(212, 230, 0)');
});
