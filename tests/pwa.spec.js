const { test, expect } = require('@playwright/test');

test('manifest hợp lệ, icon tải được', async ({ request }) => {
  const r = await request.get('/manifest.webmanifest');
  expect(r.status()).toBe(200);
  const m = JSON.parse(await r.text());
  expect(m.name).toBe('My Fitness Trainer');
  expect(m.short_name).toBe('Fitness');
  expect(m.display).toBe('standalone');
  expect(m.start_url).toBe('./');
  expect(m.scope).toBe('./');
  expect(m.theme_color.toLowerCase()).toBe('#16181d');
  expect(m.background_color.toLowerCase()).toBe('#16181d');
  expect(m.lang).toBe('vi');
  const sizes = m.icons.map(i => i.sizes);
  expect(sizes).toContain('192x192'); expect(sizes).toContain('512x512');
  expect(m.icons.some(i => (i.purpose || '').includes('maskable') && i.sizes === '512x512')).toBe(true);
  for (const i of m.icons) {
    expect(i.src.startsWith('/')).toBe(false);
    const ir = await request.get('/' + i.src.replace(/^\.\//, ''));
    expect(ir.status(), i.src).toBe(200);
    expect(ir.headers()['content-type']).toContain('image/png');
  }
  expect((await request.get('/icons/apple-touch-icon-180.png')).status()).toBe(200);
  expect((await request.get('/sw.js')).status()).toBe(200);
});

test('thẻ head PWA có mặt, đường dẫn tương đối', async ({ page }) => {
  await page.goto('/?test');
  const h = await page.evaluate(() => {
    const a = (s, n) => { const e = document.head.querySelector(s); return e && e.getAttribute(n); };
    return { man: a('link[rel=manifest]', 'href'), ati: a('link[rel=apple-touch-icon]', 'href'), tc: a('meta[name=theme-color]', 'content'),
      cap: a('meta[name=apple-mobile-web-app-capable]', 'content'), sb: a('meta[name=apple-mobile-web-app-status-bar-style]', 'content'),
      tt: a('meta[name=apple-mobile-web-app-title]', 'content') };
  });
  expect(h.man).toBe('manifest.webmanifest');
  expect(h.ati).toBe('icons/apple-touch-icon-180.png');
  expect(h.tc.toLowerCase()).toBe('#16181d');
  expect(h.cap).toBe('yes'); expect(h.sb).toBeTruthy(); expect(h.tt).toBe('Fitness');
});

test.describe('service worker', () => {
  test.use({ serviceWorkers: 'allow' });
  test('không đăng ký khi có ?test', async ({ page }) => {
    await page.goto('/?test');
    await page.waitForTimeout(800);
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
  });
  test('đăng ký và cache file app, chạy offline', async ({ page, context }) => {
    const errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto('/');
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    expect(scope).toMatch(/\/$/);
    await expect.poll(() => page.evaluate(async () => {
      const ks = await caches.keys(); const app = ks.find(k => k.startsWith('mft-app-'));
      if (!app) return 0; const c = await caches.open(app);
      return (await Promise.all(['index.html', 'css/app.css', 'js/app.js', 'js/theme.js', 'js/zoom.js', 'manifest.webmanifest', 'icons/icon-192.png'].map(u => c.match(u)))).filter(Boolean).length;
    }), { timeout: 10000 }).toBe(7);
    await page.reload();
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.tabin button')).toHaveCount(7);
    await expect(page.locator('.view:not([hidden]) figure.anim').first()).toBeVisible();
    await page.locator('.tabin button[data-go="chan"]').click();
    await expect(page.locator('#v-chan figure.anim').first()).toBeVisible();
    await context.setOffline(false);
    expect(errs).toEqual([]);
  });
});
