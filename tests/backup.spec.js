const { test, expect } = require('@playwright/test');
const fs = require('fs');

// I. Sao lưu / khôi phục — tiêu chí 19, 20, 21 và điều kiện thêm.
const D1 = '2026-03-02', D2 = '2026-03-03', D3 = '2026-03-04';
const TODAY = D3;
const url = `/?test&today=${TODAY}`;
const FILE_RE = /^my-fitness-trainer-\d{4}-\d{2}-\d{2}\.json$/;
const BAD_MSG = 'File không đúng định dạng sao lưu';

// Dữ liệu thật (không tiền tố test:) để chắc chắn test không đụng tới.
const REAL = { log: '{"nguc.a":{"2020-01-01":[{"k":1,"r":1,"t":1}]}}', theme: '{"accent":"slate"}', other: 'x' };

// Đọc mọi khoá localStorage (đủ cả khoá thật) — dùng để so "không đổi".
const allLS = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
// Khoá dữ liệu app (test:), bỏ khoá nội bộ của sao lưu (meta, backup).
const appLS = async page => { const o = await allLS(page), r = {};
  for (const k of Object.keys(o).sort()) if (k.startsWith('test:') && !/^test:(meta|backup)$/.test(k)) r[k] = JSON.parse(o[k]);
  return r; };

async function seed(page, data, opts = {}) {
  await page.goto(url);
  await page.evaluate(({ data, REAL, keepReal }) => {
    if (!keepReal) for (const k of Object.keys(REAL)) localStorage.setItem(k, REAL[k]);
    for (const k of Object.keys(localStorage)) if (k.startsWith('test:')) localStorage.removeItem(k);
    for (const k of Object.keys(data)) localStorage.setItem('test:' + k, JSON.stringify(data[k]));
    localStorage.removeItem('test:meta'); // dữ liệu gieo sẵn: không rõ thời điểm lưu
  },{ data, REAL, keepReal: !!opts.keepReal });
  await page.reload();
  await expect(page.locator('#bkout')).toBeVisible();
}
const noShare = page => page.addInitScript(() => { try { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); } catch (e) {} });

async function exportFile(page, testInfo) {
  await page.locator('#bkout').scrollIntoViewIfNeeded();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#bkout').click()]);
  const p = testInfo.outputPath(dl.suggestedFilename());
  await dl.saveAs(p);
  return { name: dl.suggestedFilename(), path: p, json: JSON.parse(fs.readFileSync(p, 'utf8')) };
}
// Nhập file → app báo rồi tự tải lại trang.
async function importAndReload(page, file) {
  await Promise.all([page.waitForEvent('load', { timeout: 15000 }), page.locator('#bkfile').setInputFiles(file)]);
  await expect(page.locator('#bkout')).toBeVisible();
}
const buf = (s, name = 'x.json') => ({ name, mimeType: 'application/json', buffer: Buffer.from(s) });

const SEED = {
  log: {
    'nguc.a': { [D1]: [{ k: 40, r: 10, t: 1000 }, { k: 60, r: 8, t: 1100 }], [D2]: [0, { k: 62.5, r: 7, t: 2000 }] },
    'lung.b~lb1': { [D2]: [{ k: 50, r: 10, t: 2100 }] },
    'bung.a': { [D1]: [{ k: null, r: 15, t: 1200 }] },
  },
  swap: { _d: TODAY, 'lung.b': 'lb1' },
  'nguc60-done': { _d: TODAY, a: [true, false, true] },
  theme: { accent: 'lime' },
  'gym-bw': { bw: '74,5' },
  'nguc60-calc': { bk: '60', br: '8' },
  'chan60-calc': { sq: '80' },
  'gym-mode': { on: true },
  fig3d: { on: false },
};

test.describe('I. Sao lưu / khôi phục', () => {
  let errs;
  test.beforeEach(async ({ page }) => {
    errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  });
  test.afterEach(async () => { expect(errs, 'không lỗi JS').toEqual([]); });

  test('19: Xuất → xoá dữ liệu → Nhập lại → mọi thứ như cũ', async ({ page }, testInfo) => {
    await noShare(page);
    await seed(page, SEED);
    await expect(page.locator('#bklast')).toContainText('Lần xuất gần nhất');
    const before = await appLS(page);
    expect(before['test:log']).toEqual(SEED.log);
    expect(before['test:swap']).toEqual(SEED.swap);

    const f = await exportFile(page, testInfo);
    expect(f.name).toMatch(FILE_RE);
    expect(f.name).toBe(`my-fitness-trainer-${TODAY}.json`);
    expect(f.json.app).toBe('my-fitness-trainer');
    expect(f.json.v).toBe(1);
    expect(Number.isFinite(Date.parse(f.json.at))).toBe(true);
    // Chỉ khoá của app, không lẫn khoá thật hay khoá lạ.
    for (const k of Object.keys(SEED)) expect(f.json.data[k], k).toEqual(SEED[k]);
    expect(Object.keys(f.json.data).every(k => /^(log|swap|theme|gym-bw|gym-mode|fig3d|[a-z]+\d+-(done|calc))$/.test(k))).toBe(true);
    expect(JSON.stringify(f.json.data)).not.toContain('2020-01-01');
    await expect(page.locator('#bklast')).not.toContainText('chưa');

    // Xoá mọi khoá test: rồi mở lại app (app tự ghi lại vài khoá mặc định).
    await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('test:')) localStorage.removeItem(k); });
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'red');

    await importAndReload(page, buf(fs.readFileSync(f.path, 'utf8'), f.name));
    await expect(page.locator('.bktoast')).toContainText('Đã nhập');
    const after = await appLS(page);
    expect(after).toEqual(before);
    // Hiện lại trên giao diện: màu, cân nặng, kg × rep.
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'lime');
    await expect(page.locator('.bw').first()).toHaveValue('74,5');
    await expect(page.locator('#n-bk')).toHaveValue('60');
    // Dữ liệu thật không bị đụng.
    const all = await allLS(page);
    for (const k of Object.keys(REAL)) expect(all[k]).toBe(REAL[k]);
  });

  test('20: Nhập vào máy đã có buổi khác → đủ buổi cả hai, trùng giữ bản mới hơn', async ({ page }) => {
    await noShare(page);
    const local = {
      log: {
        'nguc.a': {
          [D1]: [{ k: 40, r: 10, t: 100 }],
          [D2]: [{ k: 60, r: 8, t: 200 }, { k: 60, r: 8, t: 500 }, { k: 60, r: 8, t: 400 }, 0],
        },
      },
      theme: { accent: 'slate' },
    };
    await seed(page, local);
    const file = {
      app: 'my-fitness-trainer', v: 1, at: new Date().toISOString(),
      data: {
        log: {
          'nguc.a': {
            // set 0: file mới hơn → lấy file; set 1: bằng t → giữ máy; set 2: file cũ hơn → giữ máy; set 3: máy trống → lấy file.
            [D2]: [{ k: 65, r: 6, t: 300 }, { k: 99, r: 1, t: 500 }, { k: 1, r: 1, t: 100 }, { k: 55, r: 9, t: 50 }],
            [D3]: [{ k: 62.5, r: 8, t: 900 }],
          },
          'lung.b': { [D1]: [{ k: 50, r: 10 }] }, // thiếu t → coi như 0, máy chưa có nên vẫn lấy
        },
      },
    };
    await importAndReload(page, buf(JSON.stringify(file)));
    await expect(page.locator('.bktoast')).toContainText('Đã nhập: 1 buổi mới, 2 buổi cập nhật');
    const after = await appLS(page);
    expect(after['test:log']).toEqual({
      'nguc.a': {
        [D1]: [{ k: 40, r: 10, t: 100 }],
        [D2]: [{ k: 65, r: 6, t: 300 }, { k: 60, r: 8, t: 500 }, { k: 60, r: 8, t: 400 }, { k: 55, r: 9, t: 50 }],
        [D3]: [{ k: 62.5, r: 8, t: 900 }],
      },
      'lung.b': { [D1]: [{ k: 50, r: 10 }] },
    });
    expect(after['test:theme']).toEqual({ accent: 'slate' });
    // Hôm nay (D3) hiện số từ file ở ô kg × rep của set đầu bài nguc.a.
    const row = page.locator('#n-a .lr[data-i="0"]');
    await expect(row.locator('input').first()).toHaveValue('62,5');
  });

  test('20b: đổi bài / set đã xong chỉ lấy khi là hôm nay; cài đặt giữ bản mới hơn', async ({ page }) => {
    await noShare(page);
    await seed(page, { theme: { accent: 'slate' }, 'gym-bw': { bw: '70' } });
    // Đổi màu trên máy sau khi file được tạo → máy mới hơn → giữ máy. cân nặng chưa đổi (không rõ thời điểm) → lấy file.
    const at = new Date(Date.now() - 60000).toISOString();
    await page.locator('#thbtn').click();
    await page.locator('.thpop [data-accent="red"]').click();
    const file = { app: 'my-fitness-trainer', v: 1, at, data: {
      theme: { accent: 'lime' }, 'gym-bw': { bw: '80' },
      swap: { _d: D1, 'lung.b': 'lb1' }, 'vai40-done': { _d: TODAY, a: [true] }, 'nguc60-done': { _d: D2, a: [true] } } };
    await importAndReload(page, buf(JSON.stringify(file)));
    const after = await appLS(page);
    expect(after['test:theme']).toEqual({ accent: 'red' });
    expect(after['test:gym-bw']).toEqual({ bw: '80' });
    expect(after['test:swap']).toEqual({ _d: TODAY });
    expect(after['test:vai40-done']).toEqual({ _d: TODAY, a: [true] });
    expect(after['test:nguc60-done'] && after['test:nguc60-done'].a).toBeUndefined();
  });

  test('21: File hỏng / JSON sai / app khác → báo lỗi tiếng Việt, dữ liệu không đổi', async ({ page }) => {
    await noShare(page);
    await seed(page, SEED);
    const before = await allLS(page);
    await page.evaluate(() => { window.__noReload = 1; });
    const bads = [
      '{"app":"my-fitness-trainer", v:1',
      '',
      'null',
      JSON.stringify({ app: 'other-app', v: 1, at: new Date().toISOString(), data: { log: {} } }),
      JSON.stringify({ app: 'my-fitness-trainer', v: 1, at: new Date().toISOString(), data: [] }),
      JSON.stringify({ app: 'my-fitness-trainer', v: 2, at: new Date().toISOString(), data: {} }),
      JSON.stringify({ app: 'my-fitness-trainer', v: 1, at: new Date().toISOString(), data: { log: { 'nguc.a': { [D1]: 'abc' } } } }),
      JSON.stringify({ app: 'my-fitness-trainer', v: 1, at: new Date().toISOString(), data: { theme: 'lime' } }),
    ];
    for (const s of bads) {
      await page.locator('#bkfile').setInputFiles(buf(s));
      await expect(page.locator('.bktoast')).toHaveText(BAD_MSG);
      await expect(page.locator('.bktoast')).toHaveClass(/bad/);
      await page.evaluate(() => { document.querySelector('.bktoast').textContent = ''; });
    }
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.__noReload)).toBe(1);
    expect(await allLS(page)).toEqual(before);
  });

  test('Chia sẻ trên điện thoại: dùng navigator.share khi canShare được', async ({ page }) => {
    await page.addInitScript(() => {
      window.__shared = null;
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: d => !!(d && d.files && d.files.length) });
      Object.defineProperty(navigator, 'share', { configurable: true, value: async d => { const f = d.files[0]; window.__shared = { name: f.name, type: f.type, text: await f.text() }; } });
    });
    await seed(page, SEED);
    let downloaded = false; page.on('download', () => { downloaded = true; });
    await page.locator('#bkout').click();
    await expect.poll(() => page.evaluate(() => window.__shared && window.__shared.name)).toBe(`my-fitness-trainer-${TODAY}.json`);
    const sh = await page.evaluate(() => window.__shared);
    const j = JSON.parse(sh.text);
    expect(j.app).toBe('my-fitness-trainer');
    expect(j.data.log).toEqual(SEED.log);
    expect(downloaded).toBe(false);
    await expect(page.locator('#bklast')).not.toContainText('chưa');
  });

  test('Giao diện chân trang: nút ≥44px, không tràn, đọc rõ ở 3 màu × sáng/tối', async ({ page }) => {
    await noShare(page);
    for (const scheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const accent of ['red', 'lime', 'slate']) {
        await seed(page, { theme: { accent } });
        await page.locator('#bk').scrollIntoViewIfNeeded();
        for (const id of ['#bkout', '#bkin']) {
          const b = page.locator(id);
          await expect(b).toBeVisible();
          const box = await b.boundingBox();
          expect(box.height).toBeGreaterThanOrEqual(44);
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
          const c = await contrast(page, id);
          expect(c, `${id} ${accent} ${scheme}`).toBeGreaterThanOrEqual(4.5);
        }
        await expect(page.locator('#bkout')).toHaveText('Xuất dữ liệu');
        await expect(page.locator('#bkin')).toHaveText('Nhập dữ liệu');
        await expect(page.locator('#bklast')).toHaveText('Lần xuất gần nhất: chưa có');
        expect(await contrast(page, '#bklast')).toBeGreaterThanOrEqual(4.5);
        const sw = await page.evaluate(() => document.documentElement.scrollWidth);
        expect(sw).toBeLessThanOrEqual(page.viewportSize().width);
      }
    }
  });
});

function contrast(page, sel) {
  return page.evaluate(sel => {
    const el = document.querySelector(sel);
    const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
    let bg = null, n = el;
    while (n && n.nodeType === 1) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3] > 0.5)) { bg = c; break; } n = n.parentElement; }
    bg = bg || (matchMedia('(prefers-color-scheme: dark)').matches ? [18, 20, 23] : [255, 255, 255]);
    const a = lum(rgb(getComputedStyle(el).color)), b = lum(bg);
    return +((Math.max(a, b) + .05) / (Math.min(a, b) + .05)).toFixed(2);
  }, sel);
}
