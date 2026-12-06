// Bấm thử như người dùng thật trên điện thoại, tìm lỗi ngoài 7 tiêu chí nghiệm thu.
// Lỗi tìm được giữ bằng test.fail() và mã BUG-xx trong tên để bộ test vẫn xanh.
const { test, expect } = require('@playwright/test');
// SHOW_BUGS=1 npx playwright test … để xem lỗi thật của các test BUG-xx (bỏ test.fail).
const SHOW_BUGS = !!process.env.SHOW_BUGS;

const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
test.use({
  launchOptions: [async ({ launchOptions, browserName }, use) => {
    await use(browserName === 'chromium' ? { ...launchOptions, args: [...(launchOptions.args || []), ...GL] } : launchOptions);
  }, { scope: 'worker' }],
});

const TABS = ['nguc', 'vai', 'taysau', 'lung', 'taytruoc', 'chan', 'bung'];
const THEMES = [['Đỏ cam', 'red'], ['Vàng chanh', 'lime'], ['Thép xám', 'slate']];
const snap = async (page, name, opts) => { if (test.info().project.name === 'phone-360') await page.screenshot({ path: `/tmp/${name}.png`, ...opts }); };
const go = (page, t) => page.locator(`.tabin button[data-go="${t}"]`).click();
const hscroll = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const isIphone = () => /iphone/i.test(test.info().project.name);

let errs;
test.beforeEach(async ({ page }) => {
  errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
});
test.afterEach(async ({ page }) => {
  if (page.isClosed()) return;
  expect(errs, 'không có lỗi JS').toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => !k.startsWith('test:')))).toEqual([]);
});

async function pickTheme(page, name) {
  await page.getByRole('button', { name: 'Đổi màu' }).click();
  await page.getByRole('menuitemradio', { name: new RegExp(name) }).click();
}

/* Tỉ lệ tương phản WCAG giữa màu chữ và nền thực tế (đi ngược lên cha tới khi gặp nền không trong suốt). */
const contrastOf = (page, sel) => page.evaluate(sel => {
  const el = document.querySelector(sel); if (!el) return null;
  const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  let bg = null, n = el;
  while (n && n.nodeType === 1) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3] > 0.5)) { bg = c; break; } n = n.parentElement; }
  bg = bg || [255, 255, 255];
  const fg = rgb(getComputedStyle(el).color);
  const a = lum(fg), b = lum(bg);
  return +((Math.max(a, b) + .05) / (Math.min(a, b) + .05)).toFixed(2);
}, sel);

test('đi qua cả 7 tab, bật/tắt chế độ tập: mỗi tab có bài và hình, không tràn ngang', async ({ page }) => {
  await page.goto('/?test');
  for (const gym of [false, true, false]) {
    if (gym !== (await page.evaluate(() => document.body.classList.contains('gym')))) await page.locator('#gymbtn').click();
    await expect(page.locator('#gymbtn')).toHaveAttribute('aria-pressed', String(gym));
    for (const t of TABS) {
      await go(page, t);
      await expect(page.locator(`#v-${t}`)).toBeVisible();
      await expect(page.locator('.view:not([hidden])')).toHaveCount(1);
      await expect(page.locator(`.tabin button[data-go="${t}"]`)).toHaveAttribute('aria-selected', 'true');
      await expect(page.locator(`.tabin button[data-go="${t}"]`)).toBeInViewport();
      expect(await page.locator(`#v-${t} article.ex`).count()).toBeGreaterThan(2);
      await expect(page.locator(`#v-${t} figure.anim`).first()).toBeVisible();
      await expect(page.locator(`#v-${t} .lr`).first()).toBeVisible();
      expect(await hscroll(page), `tràn ngang ở tab ${t}, gym=${gym}`).toBeLessThanOrEqual(0);
      expect(await page.evaluate(() => scrollY), 'đổi tab về đầu trang').toBeLessThan(5);
    }
  }
  // chế độ tập giữ sau khi tải lại
  await page.locator('#gymbtn').click();
  await page.reload();
  await expect(page.locator('body')).toHaveClass(/gym/);
});

test('mọi nút và ô nhập đang hiện (trừ dòng thời gian) cao và rộng ≥ 44px ở cả 7 tab', async ({ page }) => {
  await page.goto('/?test');
  const bad = [];
  for (const t of TABS) {
    await go(page, t);
    const small = await page.evaluate(() => [...document.querySelectorAll('button,input,summary,select')]
      .filter(b => b.offsetParent && !b.closest('.tl'))
      .map(b => { const r = b.getBoundingClientRect(); return { k: (b.className || b.tagName) + ' ' + (b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height) }; })
      .filter(x => x.w < 44 || x.h < 44));
    small.forEach(s => bad.push(t + ': ' + JSON.stringify(s)));
  }
  expect(bad).toEqual([]);
});

test('BUG-06 (Vừa) nút trên dòng thời gian hẹp hơn 44px, khó bấm bằng ngón tay', async ({ page }) => {
  test.fail(!SHOW_BUGS, 'BUG-06: các ô bài ngắn (A, E, khởi động, giãn cơ) chỉ rộng ~20–41px ở 360–390px');
  await page.goto('/?test');
  await page.locator('#v-nguc .tl').scrollIntoViewIfNeeded();
  await snap(page, 'bug-06', { clip: { x: 0, y: 0, width: 360, height: 330 } });
  const narrow = [];
  for (const t of TABS) {
    await go(page, t);
    narrow.push(...await page.evaluate(t => [...document.querySelectorAll(`#v-${t} .tl button`)]
      .map(b => ({ t, n: b.getAttribute('aria-label'), w: Math.round(b.getBoundingClientRect().width) })).filter(x => x.w < 44), t));
  }
  expect(narrow).toEqual([]);
});

test('đổi 3 màu: chữ trên nền nhấn và chữ màu nhấn vẫn đọc được (tương phản ≥ 3:1)', async ({ page }) => {
  await page.goto('/?test');
  await page.locator('#n-b .lr[data-i="2"] button.set').click();
  await page.locator('#tskip').click();
  const SEL = {
    'tab đang chọn': '.tabin button[aria-selected=true]',
    'nút set đã xong': '#n-b .lr[data-i="2"] button.set',
    'phút bài (màu nhấn)': '#n-b .min',
    'nhãn Hít vào': '#n-b .breath b',
    'pha hình (.ph)': '#n-a .ph',
    'mức tạ trên thẻ': '#n-b .mw b',
    'Đóng/2D/3D trên hình': '#n-a .ab.play',
  };
  const low = [];
  for (const [name] of THEMES) {
    await pickTheme(page, name);
    for (const [k, s] of Object.entries(SEL)) {
      const c = await contrastOf(page, s);
      if (c !== null && c < 3) low.push(`${name} · ${k}: ${c}`);
    }
    await page.locator('#gymbtn').click();
    const g = await contrastOf(page, '#gymbtn');
    if (g < 3) low.push(`${name} · Chế độ tập bật: ${g}`);
    await page.locator('#gymbtn').click();
  }
  expect(low).toEqual([]);
});

test('BUG-02 (Vừa) màu vàng chanh trên nền sáng: nhãn "hôm nay" cạnh set đã xong gần như không đọc được', async ({ page }) => {
  test.fail(!SHOW_BUGS, 'BUG-02: .lg .lr:has(.set.on) .ltag{color:var(--hot)} — vàng chanh #D4E600 trên trắng ≈ 1,4:1');
  await page.goto('/?test');
  await pickTheme(page, 'Vàng chanh');
  const row = page.locator('#n-b .lr[data-i="2"]');
  await row.locator('button.set').click();
  await page.locator('#tskip').click();
  await expect(row.locator('.ltag')).toHaveText('hôm nay');
  await row.locator('.ltag').scrollIntoViewIfNeeded();
  await snap(page, 'bug-02');
  expect(await contrastOf(page, '#n-b .lr[data-i="2"] .ltag')).toBeGreaterThanOrEqual(3);
});

test('phóng to rồi chuyển tab / bật chế độ tập: hình thu lại, không tràn ngang, quay lại vẫn bấm được', async ({ page }) => {
  await page.goto('/?test');
  const fig = page.locator('#v-nguc figure.anim[data-a="nguc|a"]');
  await fig.locator('.stage').scrollIntoViewIfNeeded();
  await fig.locator('.stage').click();
  await expect(fig).toHaveClass(/\bzm\b/);
  await go(page, 'vai');
  await expect(fig).not.toHaveClass(/\bzm\b/);
  expect(await hscroll(page)).toBeLessThanOrEqual(0);
  await go(page, 'nguc');
  await fig.locator('.stage').scrollIntoViewIfNeeded();
  await fig.locator('.stage').click();
  await expect(fig).toHaveClass(/\bzm\b/);
  await page.locator('#gymbtn').click();
  await expect(fig).not.toHaveClass(/\bzm\b/);
  await page.locator('#gymbtn').click();
  // chỉ một hình phóng to một lúc
  const f2 = page.locator('#v-nguc figure.anim[data-a="nguc|c"]');
  await fig.locator('.stage').scrollIntoViewIfNeeded();
  await fig.locator('.stage').click();
  await f2.locator('.stage').scrollIntoViewIfNeeded();
  await f2.locator('.stage').click({ position: { x: 20, y: 20 } });
  await expect(page.locator('figure.anim.zm')).toHaveCount(1);
  // nút Đóng không bị thanh tab dính đầu trang che
  const close = f2.getByRole('button', { name: 'Đóng' });
  await close.scrollIntoViewIfNeeded();
  const cb = await close.boundingBox(), tb = await page.locator('nav.tabs').boundingBox();
  expect(cb.y).toBeGreaterThanOrEqual(tb.y + tb.height - 1);
  await close.click();
  await expect(page.locator('figure.anim.zm')).toHaveCount(0);
});

test('đổi 2D/3D trong lúc phóng to: vẫn phóng to hết chiều ngang, hình mới hiện và chạy', async ({ page }) => {
  await page.goto('/?test');
  await page.waitForFunction(() => window.MFT && window.MFT.fig3d && window.MFT.fig3d.ready);
  test.skip(!(await page.evaluate(() => window.MFT.fig3d.supported)), 'không có WebGL');
  const fig = page.locator('figure.anim[data-a="nguc|b"]');
  await fig.scrollIntoViewIfNeeded();
  await fig.locator('.stage').click({ position: { x: 20, y: 14 } });
  await expect(fig).toHaveClass(/\bzm\b/);
  const vw = await page.evaluate(() => document.documentElement.clientWidth);
  for (const mode of ['2d', '3d', '2d', '3d']) {
    await fig.locator('.f3t').click();
    await expect(fig).toHaveAttribute('data-f3', mode);
    await expect(fig).toHaveClass(/\bzm\b/);
    expect(Math.abs((await fig.locator('.stage').boundingBox()).width - vw)).toBeLessThanOrEqual(1);
    if (mode === '2d') await expect(fig.locator('.sv svg')).toBeVisible();
    else {
      await expect(fig.locator('canvas')).toBeVisible();
      const cw = (await fig.locator('canvas').boundingBox()).width;
      expect(cw).toBeGreaterThan(vw * 0.8);
    }
    expect(await hscroll(page)).toBeLessThanOrEqual(0);
  }
  await fig.getByRole('button', { name: 'Đóng' }).click();
  await expect(fig).not.toHaveClass(/\bzm\b/);
});

test('BUG-03 (Vừa) sau khi vuốt xoay hình 3D bằng ngón tay, lần chạm kế tiếp bị nuốt (không phóng to)', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'cần CDP để giả lập vuốt cảm ứng');
  test.fail(!SHOW_BUGS, 'BUG-03: fig3d.js đặt F.eat=true khi kéo, nhưng với cảm ứng trình duyệt không bắn click sau khi vuốt nên cờ không được xoá, nuốt mất lần chạm sau');
  await page.goto('/?test');
  await page.waitForFunction(() => window.MFT && window.MFT.fig3d && window.MFT.fig3d.ready);
  test.skip(!(await page.evaluate(() => window.MFT.fig3d.supported)), 'không có WebGL');
  const fig = page.locator('figure.anim[data-a="nguc|b"]');
  await fig.scrollIntoViewIfNeeded();
  const cv = fig.locator('canvas');
  await expect(cv).toBeVisible();
  const b = await cv.boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const y = b.y + b.height / 2, x0 = b.x + b.width * 0.3;
  const yaw0 = await fig.getAttribute('data-yaw');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
  for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + i * 15, y: y + 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  expect(await fig.getAttribute('data-yaw')).not.toBe(yaw0);
  await page.waitForTimeout(300);
  // chạm một lần vào góc nền của hình (không trúng cơ)
  await page.touchscreen.tap(b.x + 12, b.y + 12);
  await page.waitForTimeout(300);
  await snap(page, 'bug-03');
  await expect(fig).toHaveClass(/\bzm\b/, { timeout: 1000 });
});

test('nhập kg có dấu phẩy "17,5": lưu 17.5, lần sau điền sẵn "17,5"', async ({ page }) => {
  await page.goto('/?test&today=2026-12-01');
  const row = p => p.locator('#n-b .lr[data-i="2"]');
  await row(page).locator('input.lkg').fill('17,5');
  await row(page).locator('input.lrep').fill('7');
  await row(page).locator('button.set').click();
  expect((await page.evaluate(() => window.MFT.load('log')))['nguc.b']['2026-12-01'][2]).toMatchObject({ k: 17.5, r: 7 });
  await page.goto('/?test&today=2026-12-03');
  await expect(row(page).locator('input.lkg')).toHaveValue('17,5');
  await expect(row(page).locator('input.lrep')).toHaveValue('7');
  // nhập dấu chấm cũng hiểu là thập phân
  await row(page).locator('input.lkg').fill('20.5');
  await row(page).locator('button.set').click();
  expect((await page.evaluate(() => window.MFT.load('log')))['nguc.b']['2026-12-03'][2].k).toBe(20.5);
});

test('BUG-04 (Vừa) ô kg/rep để trống, số âm hoặc chữ: bấm Xong vẫn lưu, không báo; buổi sau ô bị trống', async ({ page }) => {
  test.fail(!SHOW_BUGS, 'BUG-04: log.js toNum() biến giá trị sai thành null rồi vẫn lưu; ô không báo lỗi; buổi sau "lần trước" điền ô rỗng thay vì số cũ/đề xuất. Rep "8,5" cũng được nhận.');
  await page.goto('/?test&today=2026-12-01');
  const row = page.locator('#n-b .lr[data-i="2"]');
  await row.locator('input.lkg').fill('-5');
  await row.locator('input.lrep').fill('abc');
  await row.locator('button.set').click();
  await page.locator('#tskip').click();
  await row.scrollIntoViewIfNeeded();
  await snap(page, 'bug-04');
  const rec = (await page.evaluate(() => window.MFT.load('log')))['nguc.b']['2026-12-01'][2];
  // Mong đợi: ô báo không hợp lệ (aria-invalid) hoặc không lưu giá trị rỗng
  const flagged = await row.locator('input[aria-invalid="true"], input:invalid').count();
  await page.goto('/?test&today=2026-12-02');
  const kg2 = await page.locator('#n-b .lr[data-i="2"] input.lkg').inputValue();
  const rep2 = await page.locator('#n-b .lr[data-i="2"] input.lrep').inputValue();
  expect({ flagged: flagged > 0 || (rec.k !== null && rec.r !== null), kg2: kg2 !== '', rep2: rep2 !== '' })
    .toEqual({ flagged: true, kg2: true, rep2: true });
});

test('BUG-05 (Vừa) "Buổi mới" bỏ đánh dấu set nhưng bản ghi kg × rep hôm nay vẫn còn, nhãn vẫn "hôm nay"', async ({ page }) => {
  test.fail(!SHOW_BUGS, 'BUG-05: nút .reset trong app.js không phát mft:set nên log.js không xoá/đổi trạng thái; sửa ô sau đó vẫn âm thầm ghi đè bản ghi');
  await page.goto('/?test&today=2026-12-01');
  const row = page.locator('#n-b .lr[data-i="2"]');
  await row.locator('button.set').click();
  await page.locator('#tskip').click();
  await page.locator('#v-nguc .reset').click();
  await expect(row.locator('button.set')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#v-nguc .ptxt')).toHaveText(/^0\//);
  await row.scrollIntoViewIfNeeded();
  await snap(page, 'bug-05');
  const log = await page.evaluate(() => window.MFT.load('log'));
  // Mong đợi: set không còn đánh dấu thì không còn bản ghi hôm nay (như khi bỏ chọn từng set) và nhãn không ghi "hôm nay"
  expect({ tag: await row.locator('.ltag').textContent(), rec: !!(((log['nguc.b'] || {})['2026-12-01'] || [])[2]) })
    .toEqual({ tag: expect.not.stringMatching(/hôm nay/), rec: false });
});

test('đồng hồ nghỉ: +15" khi đang đếm, hết giờ báo xong, Bỏ qua ẩn thanh', async ({ page }) => {
  await page.clock.install();
  await page.goto('/?test');
  // Khởi động vai: nghỉ 30"
  await page.locator('#n-w .lr[data-i="0"] button.set').click();
  await expect(page.locator('#tt')).toHaveText('0:30');
  await page.clock.runFor(5000);
  await expect(page.locator('#tt')).toHaveText('0:25');
  await page.locator('#tplus').click();
  await expect(page.locator('#tt')).toHaveText('0:40');
  await page.clock.runFor(41000);
  await expect(page.locator('#timer')).toHaveClass(/done/);
  await expect(page.locator('#tlbl')).toHaveText('Xong, vào set tiếp!');
  // tự ẩn sau vài giây
  await page.clock.runFor(5000);
  await expect(page.locator('#timer')).not.toHaveClass(/show/);
  // bấm set khác rồi Bỏ qua
  await page.locator('#n-w .lr[data-i="1"] button.set').click();
  await expect(page.locator('#timer')).toHaveClass(/show/);
  await page.locator('#tskip').click();
  await expect(page.locator('#timer')).not.toHaveClass(/show/);
  // thanh ẩn hẳn khỏi màn hình, không chặn chạm
  await page.clock.runFor(1000);
  await expect(page.locator('#timer')).not.toBeInViewport();
});

test('BUG-07 (Nhẹ) hết giờ rồi bấm +15": đồng hồ đếm tiếp nhưng nhãn vẫn "Xong, vào set tiếp!"', async ({ page }) => {
  test.fail(!SHOW_BUGS, 'BUG-07: #tplus trong app.js không đặt lại #tlbl khi chạy lại sau lúc hết giờ');
  await page.clock.install();
  await page.goto('/?test');
  await page.locator('#n-w .lr[data-i="0"] button.set').click();
  await page.clock.runFor(31000);
  await expect(page.locator('#tlbl')).toHaveText('Xong, vào set tiếp!');
  await page.locator('#tplus').click();
  await expect(page.locator('#tt')).toHaveText('0:15');
  await snap(page, 'bug-07');
  await expect(page.locator('#tlbl')).not.toHaveText('Xong, vào set tiếp!', { timeout: 1000 });
});

test('thanh đồng hồ không che vĩnh viễn ô nhập cuối cùng: cuộn tới được, ô nằm trên thanh', async ({ page }) => {
  await page.goto('/?test');
  for (const t of TABS) {
    await go(page, t);
    await page.locator(`#v-${t} button.set`).first().click();
    await expect(page.locator('#timer')).toHaveClass(/show/);
    const inp = page.locator(`#v-${t} .lr input`).last();
    // cuộn hết trang rồi đưa ô cuối lên vừa trên thanh
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await inp.evaluate(el => el.scrollIntoView({ block: 'end' }));
    await page.evaluate(() => scrollBy(0, 120));
    const ib = await inp.boundingBox(), tb = await page.locator('#timer').boundingBox();
    expect(ib.y + ib.height, `ô cuối tab ${t} bị thanh đồng hồ che`).toBeLessThanOrEqual(tb.y);
    await inp.click();
    await inp.fill('9');
    await expect(inp).toHaveValue('9');
    await page.locator('#tskip').click();
  }
});

test('xoay ngang màn hình: không tràn ngang, hình đang phóng to co giãn theo khổ mới', async ({ page }) => {
  test.skip(isIphone(), 'không đổi khổ màn hình trong iPhone Safari giả lập');
  await page.goto('/?test');
  const v = page.viewportSize();
  const fig = page.locator('#v-nguc figure.anim[data-a="nguc|a"]');
  await fig.locator('.stage').scrollIntoViewIfNeeded();
  await fig.locator('.stage').click();
  await expect(fig).toHaveClass(/\bzm\b/);
  await page.setViewportSize({ width: v.height, height: v.width });
  await page.waitForTimeout(300);
  let vw = await page.evaluate(() => document.documentElement.clientWidth);
  expect(await hscroll(page)).toBeLessThanOrEqual(0);
  let sb = await fig.locator('.stage').boundingBox();
  expect(Math.abs(sb.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(sb.width - vw)).toBeLessThanOrEqual(1);
  // hình phóng to không cao quá màn hình ngang (vẫn thấy cả hình)
  const svb = await fig.locator('.sv').boundingBox();
  expect(svb.height).toBeLessThanOrEqual(v.width);
  for (const t of TABS) { await go(page, t); expect(await hscroll(page), `tràn ngang khi xoay ngang, tab ${t}`).toBeLessThanOrEqual(0); }
  await go(page, 'nguc');
  await page.setViewportSize(v);
  await page.waitForTimeout(300);
  vw = await page.evaluate(() => document.documentElement.clientWidth);
  expect(await hscroll(page)).toBeLessThanOrEqual(0);
  if (await fig.evaluate(f => f.classList.contains('zm'))) {
    sb = await fig.locator('.stage').boundingBox();
    expect(Math.abs(sb.width - vw)).toBeLessThanOrEqual(1);
  }
});

test('bật giảm chuyển động: đi qua 7 tab, bấm Chạy/Tạm dừng, phóng to — không lỗi JS', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?test');
  for (const t of TABS) {
    await go(page, t);
    const f = page.locator(`#v-${t} figure.anim[data-a]`).first();
    await f.scrollIntoViewIfNeeded();
    await f.locator('.play').click();
    await f.locator('.play').click();
    await f.locator('.stage').click({ position: { x: 20, y: 14 } });
    await expect(f).toHaveClass(/\bzm\b/);
    await f.getByRole('button', { name: 'Đóng' }).click();
  }
});
