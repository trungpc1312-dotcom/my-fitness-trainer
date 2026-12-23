// Nghiệm thu giai đoạn 1 — bám 7 tiêu chí "Khi… thì…" trong spec.md, nhìn từ góc người dùng.
// Luôn mở /?test, trừ test offline (tiêu chí 2) — test đó tự dọn khoá localStorage không có tiền tố.
const { test, expect } = require('@playwright/test');
// SHOW_BUGS=1 npx playwright test … để xem lỗi thật của các test BUG-xx (bỏ test.fail).
const SHOW_BUGS = !!process.env.SHOW_BUGS;

/* WebGL phần mềm (SwiftShader) cho Chromium headless, như tests/fig3d.spec.js. */
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
test.use({
  launchOptions: [async ({ launchOptions, browserName }, use) => {
    await use(browserName === 'chromium' ? { ...launchOptions, args: [...(launchOptions.args || []), ...GL] } : launchOptions);
  }, { scope: 'worker' }],
});

const TABS = ['nguc', 'vai', 'taysau', 'lung', 'taytruoc', 'chan', 'bung'];
const SAMPLES = ['nguc|b', 'vai|b', 'chan|a'];
const hot = page => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--hot').trim().toLowerCase());
const snap = async (page, name) => { if (test.info().project.name === 'phone-360') await page.screenshot({ path: `/tmp/${name}.png` }); };

function watchErrors(page) {
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
  return errs;
}
const noRealKeys = page => page.evaluate(() => Object.keys(localStorage).filter(k => !k.startsWith('test:')));
// SVG của hình 2D có thay đổi theo thời gian (hình đang chạy)
async function expectAnimating(fig) {
  const s1 = await fig.locator('.sv').innerHTML();
  await expect.poll(() => fig.locator('.sv').innerHTML(), { timeout: 3000 }).not.toBe(s1);
}
const dayPlus = (page, n) => page.evaluate(n => {
  const d = new Date(); d.setDate(d.getDate() + n);
  const p = x => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}, n);
const ready3d = page => page.waitForFunction(() => window.MFT && window.MFT.fig3d && window.MFT.fig3d.ready);

test.describe('Tiêu chí 1: Thêm vào màn hình chính → icon "Fitness", mở không có thanh trình duyệt', () => {
  test('manifest: tên, short_name Fitness, standalone, màu, icon tải được đúng kích thước', async ({ request }) => {
    const r = await request.get('/manifest.webmanifest');
    expect(r.status()).toBe(200);
    const m = JSON.parse(await r.text());
    expect(m.name).toBe('My Fitness Trainer');
    expect(m.short_name).toBe('Fitness');
    expect(m.display).toBe('standalone');
    expect(m.theme_color.toLowerCase()).toBe('#16181d');
    expect(m.background_color.toLowerCase()).toBe('#16181d');
    const need = [['192x192', 'any'], ['512x512', 'any'], ['512x512', 'maskable']];
    for (const [size, purpose] of need) {
      const ic = m.icons.find(i => i.sizes === size && (i.purpose || 'any').split(' ').includes(purpose));
      expect(ic, `icon ${size} ${purpose}`).toBeTruthy();
      const res = await request.get('/' + ic.src.replace(/^\.\//, ''));
      expect(res.status(), ic.src).toBe(200);
      expect(res.headers()['content-type']).toContain('image/png');
      const buf = await res.body();
      // đọc kích thước thật trong header PNG (IHDR)
      const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
      expect(`${w}x${h}`, ic.src).toBe(size);
    }
    // start_url nằm trong scope để mở lên ở chế độ standalone
    const base = 'http://x/app/';
    expect(new URL(m.start_url, base).href.startsWith(new URL(m.scope || './', base).href)).toBe(true);
  });

  test('thẻ head: manifest, apple-touch-icon 180 tải được, iOS mở toàn màn hình với tên Fitness', async ({ page, request }) => {
    await page.goto('/?test');
    const h = await page.evaluate(() => {
      const a = (s, n) => { const e = document.head.querySelector(s); return e && e.getAttribute(n); };
      return {
        man: a('link[rel=manifest]', 'href'), ati: a('link[rel=apple-touch-icon]', 'href'),
        tc: a('meta[name=theme-color]', 'content'), cap: a('meta[name=apple-mobile-web-app-capable]', 'content'),
        title: a('meta[name=apple-mobile-web-app-title]', 'content'), vp: a('meta[name=viewport]', 'content'),
      };
    });
    expect(h.man).toBeTruthy();
    expect(h.tc.toLowerCase()).toBe('#16181d');
    expect(h.cap).toBe('yes');
    expect(h.title).toBe('Fitness');
    expect(h.vp).toContain('width=device-width');
    const res = await request.get('/' + h.ati);
    expect(res.status()).toBe(200);
    const buf = await res.body();
    expect(`${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`).toBe('180x180');
    // manifest khai báo trong head thật sự tải được từ trang
    expect((await request.get('/' + h.man)).status()).toBe(200);
  });
});

test.describe('Tiêu chí 2: tắt mạng rồi mở app → 7 tab và hình chuyển động vẫn chạy', () => {
  test.use({ serviceWorkers: 'allow' });
  test('mở / lần đầu, chờ SW, tắt mạng, tải lại: đủ 7 tab, hình 2D chạy, 3D chạy nếu có WebGL', async ({ page, context }) => {
    test.setTimeout(120000);
    const errs = watchErrors(page);
    try {
      await page.goto('/');
      await page.evaluate(async () => { await navigator.serviceWorker.ready; });
      // chờ SW cache xong file app (gồm three.js)
      await expect.poll(() => page.evaluate(async () => {
        const k = (await caches.keys()).find(x => x.startsWith('mft-app-')); if (!k) return false;
        const c = await caches.open(k);
        const need = ['index.html', 'css/app.css', 'js/app.js', 'js/log.js', 'js/fig3d.js', 'vendor/three/three.module.min.js'];
        return (await Promise.all(need.map(u => c.match(u)))).every(Boolean);
      }), { timeout: 15000 }).toBe(true);
      await page.reload();
      await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

      await context.setOffline(true);
      await page.reload();
      await expect(page.locator('.tabin button')).toHaveCount(7);
      for (const t of TABS) {
        await page.locator(`.tabin button[data-go="${t}"]`).click();
        await expect(page.locator(`#v-${t}`)).toBeVisible();
        const fig = page.locator(`#v-${t} figure.anim[data-a]:not(.is3d)`).first();
        if (!(await fig.count())) { // tab chỉ có hình 3D (vd Bụng): kiểm hình 3D chạy
          const f3 = page.locator(`#v-${t} figure.anim.is3d`).first(), id = await f3.getAttribute('data-a');
          await f3.scrollIntoViewIfNeeded(); await expect(f3.locator('canvas')).toBeVisible();
          const n = await page.evaluate(i => window.MFT.fig3d.frames(i), id);
          await expect.poll(() => page.evaluate(i => window.MFT.fig3d.frames(i), id), { timeout: 15000 }).toBeGreaterThan(n);
          continue;
        }
        await fig.scrollIntoViewIfNeeded();
        await expect(fig.locator('.sv svg')).toBeVisible();
        await expectAnimating(fig);
      }
      await ready3d(page);
      if (await page.evaluate(() => window.MFT.fig3d.supported)) {
        await page.locator('.tabin button[data-go="nguc"]').click();
        const f = page.locator('figure.anim[data-a="nguc|b"]');
        await f.scrollIntoViewIfNeeded();
        await expect(f.locator('canvas')).toBeVisible();
        const n0 = await page.evaluate(() => window.MFT.fig3d.frames('nguc|b'));
        await expect.poll(() => page.evaluate(() => window.MFT.fig3d.frames('nguc|b'))).toBeGreaterThan(n0);
      }
      expect(errs).toEqual([]);
    } finally {
      await context.setOffline(false);
      // dọn mọi khoá không có tiền tố test: mà lần mở / tạo ra (vd. gym-mode)
      await page.evaluate(() => Object.keys(localStorage).filter(k => !k.startsWith('test:')).forEach(k => localStorage.removeItem(k))).catch(() => {});
    }
  });
});

test.describe('Tiêu chí 3: chọn vàng chanh → mọi điểm nhấn vàng chanh, chữ trên nút tối, mở lại vẫn giữ', () => {
  test('đổi màu, chữ trên nền nhấn tối, giữ sau khi tắt và mở lại app', async ({ page, context }) => {
    const errs = watchErrors(page);
    await page.goto('/?test');
    expect(await hot(page)).toBe('#ff4d2e');
    await page.getByRole('button', { name: 'Đổi màu' }).click();
    await page.getByRole('menuitemradio', { name: /Vàng chanh/ }).click();
    expect(await hot(page)).toBe('#d4e600');
    // nút set đã xong, tab đang chọn, Chế độ tập đang bật: nền vàng chanh, chữ #16181D
    await page.locator('#v-nguc .lr[data-ex="b"][data-i="2"] button.set').click();
    await page.locator('#tskip').click();
    const LIME = 'rgb(212, 230, 0)', DARK = 'rgb(22, 24, 29)';
    for (const loc of [page.locator('.tabin button[aria-selected=true]'), page.locator('#v-nguc .lr[data-ex="b"][data-i="2"] button.set')]) {
      await expect(loc).toHaveCSS('background-color', LIME);
      await expect(loc).toHaveCSS('color', DARK);
    }
    await page.locator('#gymbtn').click();
    await expect(page.locator('#gymbtn')).toHaveCSS('background-color', LIME);
    await expect(page.locator('#gymbtn')).toHaveCSS('color', DARK);
    await page.locator('#gymbtn').click();
    // điểm nhấn trong hình SVG: vùng cơ, marker mũi tên, thanh tiến độ
    const svgCols = await page.evaluate(() => ({
      mk: getComputedStyle(document.querySelector('#ah path')).fill,
      hotEl: getComputedStyle(document.querySelector('#v-nguc .sv .hot, #v-nguc .hot')).fill,
      bar: getComputedStyle(document.querySelector('#v-nguc .pbar')).backgroundColor,
    }));
    expect(svgCols).toEqual({ mk: LIME, hotEl: LIME, bar: LIME });
    expect(await noRealKeys(page)).toEqual([]);
    // tắt app (đóng trang) và mở lại
    await page.close();
    const p2 = await context.newPage();
    await p2.goto('/?test');
    expect(await hot(p2)).toBe('#d4e600');
    await expect(p2.locator('.tabin button[aria-selected=true]')).toHaveCSS('color', DARK);
    expect(errs).toEqual([]);
  });

  test('[đã sửa BUG-01] vàng chanh: khối bài chính trên dòng thời gian vẫn đỏ cam', async ({ page }) => {
    await page.goto('/?test');
    await page.getByRole('button', { name: 'Đổi màu' }).click();
    await page.getByRole('menuitemradio', { name: /Vàng chanh/ }).click();
    await page.locator('#v-nguc .tl').scrollIntoViewIfNeeded();
    await snap(page, 'bug-01');
    const bgs = await page.evaluate(() => [...document.querySelectorAll('.tl button.k')].map(b => getComputedStyle(b).backgroundColor));
    expect(bgs.length).toBeGreaterThan(0);
    for (const c of bgs) expect(c).toBe('rgb(212, 230, 0)');
  });
});

test.describe('Tiêu chí 4: nhập 15 kg × 8 set 1 đẩy ngực tạ đòn, Xong → lần sau set 1 điền sẵn 15 × 8', () => {
  test('ghi rồi mở lại vào ngày hôm sau', async ({ page, context }) => {
    const errs = watchErrors(page);
    await page.goto('/?test');
    const art = page.locator('#n-b');
    await expect(art.locator('h3')).toContainText('Đẩy ngực tạ đòn');
    // set "1" là set chính đầu tiên (sau K1, K2)
    const row = art.locator('.lr').filter({ has: page.locator('button.set', { hasText: /^1/ }) });
    await expect(row).toHaveCount(1);
    await row.locator('input.lkg').fill('15');
    await row.locator('input.lrep').fill('8');
    await row.locator('button.set').click();
    await expect(row.locator('button.set')).toHaveAttribute('aria-pressed', 'true');
    const tomorrow = await dayPlus(page, 1);
    await page.close();
    const p2 = await context.newPage();
    await p2.goto(`/?test&today=${tomorrow}`);
    const row2 = p2.locator('#n-b .lr').filter({ has: p2.locator('button.set', { hasText: /^1/ }) });
    await expect(row2.locator('input.lkg')).toHaveValue('15');
    await expect(row2.locator('input.lrep')).toHaveValue('8');
    await expect(row2.locator('button.set')).toHaveAttribute('aria-pressed', 'false');
    // set 2 chưa ghi thì không bị điền 15 × 8 của set 1
    const row3 = p2.locator('#n-b .lr').filter({ has: p2.locator('button.set', { hasText: /^2/ }) });
    await expect(row3.locator('.ltag')).toHaveText('đề xuất');
    expect(await noRealKeys(p2)).toEqual([]);
    expect(errs).toEqual([]);
  });
});

test.describe('Tiêu chí 5: bấm Xong một set → đồng hồ nghỉ chạy như trang cũ', () => {
  test('đồng hồ hiện, đếm lùi từ thời gian nghỉ của bài, +15" và Bỏ qua chạy', async ({ page }) => {
    // không kiểm 3D: tắt để bấm không trễ khi máy test tải nặng (đo chênh lệch giây của đồng hồ)
    await page.addInitScript(() => localStorage.setItem('test:fig3d', JSON.stringify({ on: false })));
    const errs = watchErrors(page);
    await page.goto('/?test');
    await page.locator('#n-b .lr[data-i="2"] button.set').click();
    const timer = page.locator('#timer');
    await expect(timer).toHaveClass(/show/);
    await expect(timer).toBeInViewport();
    await expect(page.locator('#tt')).toHaveText(/^2:(30|29)$/);
    await expect(page.locator('#tlbl')).toHaveText('Nghỉ · Đẩy ngực tạ đòn, ghế phẳng');
    await expect(page.locator('#tt')).toHaveText(/^2:2[0-8]$/, { timeout: 4000 });
    const before = await page.locator('#tt').textContent();
    await page.locator('#tplus').click();
    const toSec = s => { const [m, x] = s.split(':').map(Number); return m * 60 + x; };
    expect(toSec(await page.locator('#tt').textContent()) - toSec(before)).toBeGreaterThanOrEqual(14);
    await page.locator('#tskip').click();
    await expect(timer).not.toHaveClass(/show/);
    // set cuối của bài cuối có tạ → không đếm nghỉ nữa; bài giữ (giãn cơ) → đồng hồ "Giữ"
    await page.locator('#n-f .lr[data-i="0"] button.set, #n-f button.set[data-i="0"]').first().click();
    await expect(page.locator('#tlbl')).toContainText('Giữ');
    expect(errs).toEqual([]);
  });
});

test.describe('Tiêu chí 6: chạm hình → phóng to hết chiều ngang, chạm lần nữa → thu lại', () => {
  test('hình 2D: phóng to sát hai mép, vẫn chạy, chạm lại thu về', async ({ page }) => {
    const errs = watchErrors(page);
    await page.goto('/?test');
    const fig = page.locator('#v-nguc figure.anim[data-a="nguc|f"]');
    const st = fig.locator('.stage');
    await st.scrollIntoViewIfNeeded();
    const vw = await page.evaluate(() => document.documentElement.clientWidth);
    const b0 = await st.boundingBox();
    expect(b0.width).toBeLessThan(vw - 10);
    await st.click();
    const b1 = await st.boundingBox();
    expect(Math.abs(b1.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(b1.width - vw)).toBeLessThanOrEqual(1);
    // hình to hơn thật (svg cao hơn)
    await expect.poll(async () => (await fig.locator('.sv').boundingBox()).width).toBeGreaterThan(b0.width - 20);
    await expectAnimating(fig);
    await st.click({ position: { x: vw / 2, y: 120 } });
    const b2 = await st.boundingBox();
    expect(Math.abs(b2.width - b0.width)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vw);
    expect(errs).toEqual([]);
  });

  test('hình 3D (nếu có WebGL): chạm phóng to, chạm lại thu về', async ({ page }) => {
    await page.goto('/?test');
    await ready3d(page);
    test.skip(!(await page.evaluate(() => window.MFT.fig3d.supported)), 'không có WebGL');
    const fig = page.locator('figure.anim[data-a="vai|b"]');
    await page.locator('.tabin button[data-go="vai"]').click();
    const cv = fig.locator('canvas');
    await fig.scrollIntoViewIfNeeded();
    await expect(cv).toBeVisible();
    const vw = await page.evaluate(() => document.documentElement.clientWidth);
    await cv.click({ position: { x: 8, y: 8 } });
    await expect(fig).toHaveClass(/\bzm\b/);
    expect(Math.abs((await fig.locator('.stage').boundingBox()).width - vw)).toBeLessThanOrEqual(1);
    await expect(cv).toBeVisible();
    await cv.click({ position: { x: 8, y: 8 } });
    await expect(fig).not.toHaveClass(/\bzm\b/);
  });
});

test.describe('Tiêu chí 7: 3 bài mẫu 3D — vuốt ngang xoay quanh người tập, dụng cụ xoay theo, chạy mượt', () => {
  for (const id of SAMPLES) {
    test(`vuốt ngang trên ${id}`, async ({ page }) => {
      const errs = watchErrors(page);
      await page.goto('/?test');
      await ready3d(page);
      test.skip(!(await page.evaluate(() => window.MFT.fig3d.supported)), 'không có WebGL');
      await page.locator(`.tabin button[data-go="${id.split('|')[0]}"]`).click();
      const fig = page.locator(`figure.anim[data-a="${id}"]`);
      const cv = fig.locator('canvas');
      await fig.scrollIntoViewIfNeeded();
      await expect(cv).toBeVisible();
      // dừng chuyển động để so ảnh chỉ do xoay
      await fig.locator('.play').click();
      await page.waitForTimeout(200);
      const img0 = await cv.screenshot();
      const yaw0 = Number(await fig.getAttribute('data-yaw'));
      const b = await cv.boundingBox(), y = b.y + b.height / 2;
      await page.mouse.move(b.x + b.width * 0.25, y);
      await page.mouse.down();
      for (let i = 1; i <= 10; i++) await page.mouse.move(b.x + b.width * 0.25 + i * 16, y + 1);
      await page.mouse.up();
      const yaw1 = Number(await fig.getAttribute('data-yaw'));
      const d = Math.abs(((yaw1 - yaw0 + 540) % 360) - 180);
      expect(d).toBeGreaterThan(30);
      await page.waitForTimeout(200);
      const img1 = await cv.screenshot();
      expect(img1.equals(img0)).toBe(false);
      // vuốt không làm phóng to, trang không cuộn ngang
      await expect(fig).not.toHaveClass(/\bzm\b/);
      // dụng cụ nằm trong cùng cảnh 3D với người: kiểm tư thế tay cầm tạ / chân trên sàn sau khi xoay
      const c = await page.evaluate(i => window.MFT.fig3d.check(i), id);
      expect(c.hand).toBeLessThan(0.6);
      expect(c.foot).toBeLessThan(0.6);
      // mượt: chạy tiếp và có khung hình mới; thời gian vẽ trung bình đo được (SwiftShader chậm hơn GPU thật)
      await fig.locator('.play').click();
      const n0 = await page.evaluate(i => window.MFT.fig3d.frames(i), id);
      await page.waitForTimeout(1000);
      const n1 = await page.evaluate(i => window.MFT.fig3d.frames(i), id);
      expect(n1 - n0).toBeGreaterThan(5);
      const perf = await page.evaluate(() => window.MFT.fig3d.perf());
      test.info().annotations.push({ type: 'perf', description: `${id} ${n1 - n0} khung/s, ${JSON.stringify(perf[id])}` });
      expect(perf[id].ms).toBeLessThan(100);
      expect(errs).toEqual([]);
    });
  }
});
