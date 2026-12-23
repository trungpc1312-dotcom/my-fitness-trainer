const { test, expect } = require('@playwright/test');

// E. Đổi bài thay thế — tiêu chí 11, 12 và các điều kiện thêm.
const D1 = '2026-03-02', D2 = '2026-03-03', D3 = '2026-03-04';
const url = d => `/?test&today=${d}`;
const card = (page, id) => page.locator(id);

// Bài có nút "Đổi bài": dùng máy, cáp hoặc tạ đòn (trừ khởi động/giãn cơ).
const SCOPE = {
  nguc: ['a', 'b', 'd', 'e'], vai: ['w', 'c', 'd', 'e'], taysau: ['a', 'b'], lung: ['b', 'c', 'd', 'e'],
  taytruoc: ['c'], chan: ['a', 'c', 'd', 'e', 'f'], bung: ['b', 'd'],
};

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

async function pickFirstAlt(page, sel) {
  const c = card(page, sel);
  await c.getByRole('button', { name: 'Đổi bài' }).click();
  const opt = c.locator('.swp button[data-alt]:not([data-alt=""])').first();
  await expect(opt).toBeVisible();
  const name = (await opt.locator('b').textContent()).trim();
  await opt.click();
  return name;
}

test.describe('E. Đổi bài thay thế', () => {
  let errs;
  test.beforeEach(async ({ page }) => {
    // không kiểm 3D: tắt hình 3D cho nhanh (tab Ngực có 5 hình 3D, WebGL phần mềm trên máy test rất chậm)
    await page.addInitScript(() => localStorage.setItem('test:fig3d', JSON.stringify({ on: false })));
    errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
    page.on('dialog', d => { errs.push('dialog: ' + d.message()); d.dismiss(); });
  });
  test.afterEach(async ({ page }) => {
    expect(errs).toEqual([]);
    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys.filter(k => !k.startsWith('test:'))).toEqual([]);
  });

  test('11: đổi bài máy ép ngực → thẻ hiện bài thay; tải lại vẫn giữ; hôm sau về bài gốc', async ({ page }) => {
    await page.goto(url(D1));
    const c = card(page, '#n-e');
    const orig = (await c.locator('h3').textContent()).trim();
    expect(orig).toMatch(/Máy đẩy ngực/);
    const name = await pickFirstAlt(page, '#n-e');
    const alt = await page.evaluate(() => window.MFT_ALTS['nguc.e'][0]);
    expect(name).toBe(alt.n);
    await expect(c.locator('h3')).toContainText(alt.n);
    await expect(c.locator('h3')).not.toContainText('Máy đẩy ngực');
    await expect(c.locator('.tag')).toHaveText(alt.why);
    await expect(c.locator('ul.form li')).toHaveCount(alt.form.length);
    await expect(c.locator('ul.form li').first()).toHaveText(alt.form[0]);
    await expect(c.locator('.breath')).toContainText(alt.bin);
    await expect(c.locator('.breath')).toContainText(alt.bout);
    await expect(c.locator('.meta')).toContainText('Set');
    await expect(c.locator('.meta')).toContainText('Nghỉ');
    await expect(c.locator('.swl')).toHaveText(/Bài thay · hôm nay/);
    // ô kg × rep vẫn đủ theo số set, mức tạ trên nút set là của bài thay
    await expect(c.locator('.lr input.lkg')).toHaveCount(2);
    await expect(c.locator('.lr input.lrep')).toHaveCount(2);
    const L = await page.evaluate(() => window.MFT_ALTS['nguc.e'][0].ld(window.MFT.VIEWS[0].args()));
    await expect(c.locator('[data-w="e-0"]')).toHaveText(L[0]);
    // lưu trạng thái đổi bài theo ngày
    const st = await page.evaluate(() => window.MFT.load('swap'));
    expect(st).toMatchObject({ _d: D1, 'nguc.e': alt.id });

    await page.reload();
    await expect(c.locator('h3')).toContainText(alt.n);
    await expect(c.locator('ul.form li').first()).toHaveText(alt.form[0]);

    await page.goto(url(D2));
    await expect(c.locator('h3')).toHaveText(orig);
    await expect(c.locator('.swl')).toBeHidden();
    await expect(c.locator('ul.form li').first()).not.toHaveText(alt.form[0]);
  });

  test('12: ghi set ở bài thay ngày 1, ngày 3 chọn lại → điền sẵn; bài gốc không bị điền số bài thay', async ({ page }) => {
    await page.goto(url(D1));
    const c = card(page, '#n-e');
    await pickFirstAlt(page, '#n-e');
    const r0 = c.locator('.lr[data-i="0"]');
    await r0.locator('input.lkg').fill('17,5');
    await r0.locator('input.lrep').fill('11');
    await r0.locator('button.set').click();
    await expect(r0.locator('button.set')).toHaveAttribute('aria-pressed', 'true');
    const altId = await page.evaluate(() => window.MFT_ALTS['nguc.e'][0].id);
    const log = await page.evaluate(() => window.MFT.load('log'));
    expect(log[`nguc.e~${altId}`][D1][0]).toMatchObject({ k: 17.5, r: 11 });
    expect(log['nguc.e']).toBeUndefined();

    await page.goto(url(D3));
    // bài gốc: không điền số của bài thay
    await expect(r0.locator('input.lkg')).not.toHaveValue('17,5');
    await expect(r0.locator('.ltag')).toHaveText('đề xuất');
    await pickFirstAlt(page, '#n-e');
    await expect(r0.locator('input.lkg')).toHaveValue('17,5');
    await expect(r0.locator('input.lrep')).toHaveValue('11');
    await expect(r0.locator('.ltag')).toHaveText('lần trước');
    // về bài gốc: số bài thay biến mất
    await c.getByRole('button', { name: 'Về bài gốc' }).click();
    await expect(r0.locator('input.lkg')).not.toHaveValue('17,5');
  });

  test('bấm "Bài gốc" trong bảng chọn → quay lại bài gốc', async ({ page }) => {
    await page.goto(url(D1));
    const c = card(page, '#n-b');
    const orig = (await c.locator('h3').textContent()).trim();
    const origForm = (await c.locator('ul.form li').first().textContent()).trim();
    const origW = await c.locator('[data-w="b-2"]').textContent();
    await pickFirstAlt(page, '#n-b');
    await expect(c.locator('h3')).not.toHaveText(orig);
    await expect(c.locator('details:not(.lnote)')).toBeHidden();
    await c.getByRole('button', { name: 'Đổi bài' }).click();
    await c.locator('.swp button[data-alt=""]').click();
    await expect(c.locator('h3')).toHaveText(orig);
    await expect(c.locator('ul.form li').first()).toHaveText(origForm);
    await expect(c.locator('[data-w="b-2"]')).toHaveText(origW);
    await expect(c.locator('details:not(.lnote)')).toBeVisible();
    await expect(c.locator('.swp')).toBeHidden();
    expect(await page.evaluate(() => window.MFT.load('swap')['nguc.b'])).toBeUndefined();
    // không còn chữ hình bài gốc
    await expect(c.locator('.swfig')).toHaveCount(0);
  });

  test('phạm vi: đúng các bài máy/cáp/tạ đòn có nút; mỗi bài ≥2 bài thay hợp lệ', async ({ page }) => {
    await page.goto(url(D1));
    const res = await page.evaluate(SCOPE => {
      const out = { have: {}, bad: [] };
      window.MFT.VIEWS.forEach(V => {
        out.have[V.key] = [...document.querySelectorAll(`#v-${V.key} article.ex`)].filter(a => a.querySelector('.swbtn')).map(a => a.id.split('-')[1]);
        const a = V.args();
        V.ex.forEach(e => {
          const alts = window.MFT_ALTS[V.key + '.' + e.id];
          if (!(SCOPE[V.key] || []).includes(e.id)) { if (alts) out.bad.push(`${V.key}.${e.id}: ngoài phạm vi mà có bài thay`); return; }
          if (!alts || alts.length < 2 || alts.length > 3) { out.bad.push(`${V.key}.${e.id}: cần 2–3 bài thay`); return; }
          const ids = new Set();
          alts.forEach(x => {
            const k = `${V.key}.${e.id}~${x.id}`;
            if (!/^[a-z0-9-]+$/.test(x.id) || ids.has(x.id)) out.bad.push(k + ': id');
            ids.add(x.id);
            if (!x.n || !x.why || !x.bin || !x.bout) out.bad.push(k + ': thiếu chữ');
            if (!Array.isArray(x.form) || x.form.length < 3 || x.form.length > 5) out.bad.push(k + ': form 3–5 ý');
            if (!x.meta.some(m => /^Set/.test(m[0]))) out.bad.push(k + ': thiếu meta Set');
            if (x.meta.some(m => m[0] === 'Nghỉ')) out.bad.push(k + ': Nghỉ lấy từ bài gốc');
            if ((e.warm || 0) && !x.meta.some(m => m[0] === 'Làm nóng')) out.bad.push(k + ': thiếu Làm nóng');
            const L = x.ld(a);
            if (!Array.isArray(L) || L.length !== e.sets.length) out.bad.push(k + `: L ${L && L.length} ≠ ${e.sets.length} set`);
            // bài gốc có tạ (kg) → bài thay cũng ghi kg; bài khởi động không tạ ("nhẹ") → chỉ cần có mức
            else if (e.ld && V.ld(e, a).some(s => /kg/.test(s)) ? L.some(s => !/\d+(,\d+)? kg/.test(s)) : L.some(s => !s)) out.bad.push(k + ': mức tạ phải có kg');
          });
        });
      });
      return out;
    }, SCOPE);
    expect(res.bad).toEqual([]);
    expect(res.have).toEqual(SCOPE);
  });

  test('mọi bài thay áp dụng được: thẻ đổi đúng, ô kg × rep giữ nguyên, rep đề xuất từ khoảng rep', async ({ page }) => {
    await page.goto(url(D1));
    const res = await page.evaluate(SCOPE => {
      const bad = [];
      window.MFT.VIEWS.forEach(V => (SCOPE[V.key] || []).forEach(id => {
        document.querySelectorAll('.view').forEach(v => { v.hidden = v.dataset.view !== V.key; });
        const art = document.querySelector(`#v-${V.key} #${V.key[0]}-${id}`), e = V.ex.find(x => x.id === id);
        const n0 = art.querySelectorAll('.lr input').length;
        window.MFT_ALTS[V.key + '.' + id].forEach(x => {
          window.MFT.swap.apply(V.key, id, x.id);
          if (!art.querySelector('h3').textContent.includes(x.n)) bad.push(`${V.key}.${id}~${x.id}: tiêu đề`);
          if (art.querySelectorAll('.lr input').length !== n0) bad.push(`${V.key}.${id}~${x.id}: số ô`);
          // dòng set không tràn khỏi màn hình (body có overflow-x:clip nên scrollWidth không thấy)
          if (!art.closest('.view').hidden) { const W = document.documentElement.clientWidth;
            art.querySelectorAll('.track > *, .lr > *, .swb > *').forEach(n => { const b = n.getBoundingClientRect(); if (b.width && b.right > W + 0.5) bad.push(`${V.key}.${id}~${x.id}: tràn ${n.className} ${Math.round(b.right)}>${W}`); }); }
          const rows = window.MFT.log.rows[V.key].filter(R => R.e.id === id);
          if (rows.some(R => R.key !== `${V.key}.${id}~${x.id}`)) bad.push(`${V.key}.${id}~${x.id}: khoá log`);
          rows.forEach(R => { if (!/^\d+$/.test(R.rep.value)) bad.push(`${V.key}.${id}~${x.id}: rep set ${R.i} = "${R.rep.value}"`);
            if (R.kg && R.kg.value === '' ) bad.push(`${V.key}.${id}~${x.id}: kg set ${R.i} trống`); });
        });
        window.MFT.swap.apply(V.key, id, '');
        if (!art.querySelector('h3').textContent.includes(e.n)) bad.push(`${V.key}.${id}: không về bài gốc`);
      }));
      return bad;
    }, SCOPE);
    expect(res).toEqual([]);
  });

  test('bảng chọn trong thẻ: không tràn ngang, nút ≥44px, 3 màu nhấn đọc được', async ({ page }) => {
    await page.goto(url(D1));
    const c = card(page, '#n-e');
    await c.getByRole('button', { name: 'Đổi bài' }).click();
    await expect(c.locator('.swp')).toBeVisible();
    await expect(c.locator('.swbtn')).toHaveAttribute('aria-expanded', 'true');
    const opts = c.locator('.swp button');
    expect(await opts.count()).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < await opts.count(); i++) {
      const b = await opts.nth(i).boundingBox();
      expect(b.height).toBeGreaterThanOrEqual(44);
    }
    const sb = await c.locator('.swbtn').boundingBox();
    expect(sb.height).toBeGreaterThanOrEqual(44); expect(sb.width).toBeGreaterThanOrEqual(44);
    const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    expect(await noOverflow()).toBe(true);
    await opts.nth(1).click();
    const back = await c.getByRole('button', { name: 'Về bài gốc' }).boundingBox();
    expect(back.height).toBeGreaterThanOrEqual(44);
    expect(await noOverflow()).toBe(true);
    // chế độ tập vẫn thấy nút và nhãn
    await page.locator('#gymbtn').click();
    await expect(c.locator('.swbtn')).toBeVisible();
    await expect(c.locator('.swl')).toBeVisible();
    await page.locator('#gymbtn').click();
    for (const acc of ['red', 'lime', 'slate']) {
      await page.evaluate(a => window.MFTTheme.apply(a), acc);
      await c.getByRole('button', { name: 'Đổi bài' }).click();
      for (const s of ['#n-e .swl', '#n-e .swbtn', '#n-e .swp button[aria-pressed=true] b', '#n-e .swp button[aria-pressed=true] small', '#n-e .swfig'])
        expect(await contrastOf(page, s), `${acc} ${s}`).toBeGreaterThanOrEqual(4.5);
      await c.getByRole('button', { name: 'Đổi bài' }).click();
    }
    // tất cả tab ở 360/390: không tràn ngang khi mở bảng chọn
    for (const v of Object.keys(SCOPE)) {
      await page.evaluate(v => { location.hash = v; }, v);
      const id = `#v-${v} #${v[0]}-${SCOPE[v][0]}`;
      await card(page, id).getByRole('button', { name: 'Đổi bài' }).click();
      await expect(card(page, id).locator('.swp')).toBeVisible();
      expect(await noOverflow(), v).toBe(true);
    }
  });
});
