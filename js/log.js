/* B. Ghi kg × rep mỗi set, điền sẵn lần trước.
   Lưu: MFT.save('log', { "<view>.<bài>": { "YYYY-MM-DD": [ô set 0, ô set 1, …] } })
   Mỗi ô: 0 (chưa ghi) hoặc {k: kg|null, r: rep|null, t: giây Unix}. Bài giữ: r là số giây; bài không tạ: k = null.
   Không dùng mảng lồng mảng để sau này sao lưu lên Firestore được. */
(function () {
  'use strict';
  const init = () => {
    const M = window.MFT; if (!M || init.done) return; init.done = true;
    const pad = x => String(x).padStart(2, '0');
    const fake = M.TEST && (location.search.match(/[?&]today=(\d{4}-\d{2}-\d{2})\b/) || [])[1];
    const today = () => { if (fake) return fake; const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    const toNum = s => { const v = parseFloat(String(s || '').replace(',', '.')); return isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null; };
    // BUG-04: kg là số ≥ 0 (cho phép dấu phẩy); rep/giây là số nguyên 1–999. Sai → null + báo ô.
    const kgVal = s => /^\s*\d{1,4}(?:[.,]\d{1,2})?\s*$/.test(String(s || '')) ? toNum(s) : null;
    const repVal = s => { const m = String(s || '').match(/^\s*(\d{1,3})\s*$/); return m && +m[1] > 0 ? +m[1] : null; };
    const show = v => v == null ? '' : String(v).replace('.', ',');
    let LOG = M.load('log');
    const put = () => M.save('log', LOG);

    // Loại ghi của bài: 'kg' (kg × rep), 'rep' (chỉ rep), 'sec' (giữ giây); null = giãn cơ, không ghi.
    const modeOf = (V, e, L) => {
      if (e.timer) return L ? 'sec' : null;
      return (V.kgIds.includes(e.id) || (L || []).some(s => /kg/.test(s))) ? 'kg' : 'rep';
    };
    // "15 kg/bên" → 15; "7,5 → 5 → 2,5 kg" → 7,5 (mức đầu drop set); "đòn không" → 0.
    const kgOf = s => { if (!s) return null; if (/đòn không/.test(s)) return 0; if (!/kg/.test(s)) return null;
      const m = s.match(/\d+(?:,\d+)?/); return m ? toNum(m[0]) : null; };
    const unitOf = L => { const s = (L || []).join(' '); return /\/bên/.test(s) ? 'kg/bên' : /\/tay/.test(s) ? 'kg/tay' : 'kg'; };
    // Rep đề xuất: số thấp nhất của khoảng rep.
    const repOf = (e, i, s, mode) => {
      if (mode === 'sec') { const m = (s || '').match(/(\d+)\s*"/) || (e.meta.find(x => x[0] === 'Giữ') || [, ''])[1].match(/(\d+)/); return m ? +m[1] : null; }
      if (i < (e.warm || 0)) { const w = (e.meta.find(x => x[0] === 'Làm nóng') || [, ''])[1];
        const ns = [...w.matchAll(/(\d+)\s*rep|×\s*(\d+)/g)].map(m => +(m[1] || m[2])); if (ns.length) return ns[Math.min(i, ns.length - 1)]; }
      if (mode === 'rep' && s) { const m = s.match(/^(\d+)/); if (m) return +m[1]; }
      const ms = e.meta.filter(x => !/Làm nóng|Sức|Nghỉ|Nhịp|Giữ/.test(x[0]));
      for (const x of ms) { const m = x[1].match(/\d+\s*×\s*(\d+)/); if (m) return +m[1]; }
      for (const x of ms) { const m = x[1].match(/(\d+)(?:–\d+)?\s*rep/); if (m) return +m[1]; }
      return null;
    };
    // Lần gần nhất TRƯỚC hôm nay cho đúng bài + set.
    const lastOf = (key, i, t) => { const h = LOG[key]; if (!h) return null;
      const ds = Object.keys(h).filter(d => d < t && h[d][i]).sort(); return ds.length ? h[ds[ds.length - 1]][i] : null; };
    // Giá trị gần nhất khác rỗng của một trường (k hoặc r) trước ngày t.
    const lastField = (key, i, t, f) => { const h = LOG[key]; if (!h) return null;
      const ds = Object.keys(h).filter(d => d < t && h[d][i] && h[d][i][f] != null).sort(); return ds.length ? h[ds[ds.length - 1]][i][f] : null; };

    // D. Gợi ý tạ buổi sau (progression). Chỉ xét set làm việc (i ≥ e.warm), 2 buổi gần nhất trước hôm nay.
    // "Buổi" = một ngày LOG[key][ngày] có ít nhất một set làm việc đã ghi.
    const r2 = x => Math.round(x * 100) / 100;
    // Khoảng rep (hoặc giây) của bài: '3 × 6–8' → [6, 8]; '2 × 15' → [15, 15]; Giữ '2 × 20–30"' → [20, 30].
    const rangeOf = (e, mode) => {
      if (mode === 'sec') { const g = (e.meta.find(x => x[0] === 'Giữ') || [, ''])[1].match(/(\d+)(?:\s*–\s*(\d+))?\s*"/);
        return g ? [+g[1], +(g[2] || g[1])] : null; }
      for (const x of e.meta.filter(x => !/Làm nóng|Sức|Nghỉ|Nhịp|Giữ/.test(x[0]))) {
        const m = x[1].match(/\d+\s*×\s*(\d+)(?:\s*–\s*(\d+))?/); if (m) return [+m[1], +(m[2] || m[1])]; }
      return null;
    };
    // Bước theo dụng cụ (spec D): tạ đòn +1,25 kg mỗi bên; tạ đơn +2 kg; máy/cáp +5 kg. Không tạ: +1 rep; giữ: +5 giây.
    // Nhận dụng cụ theo tên bài + đơn vị: 'kg/bên' còn dùng cho cáp và máy đạp đùi (số đĩa mỗi bên), nên chỉ
    // bài có chữ "tạ đòn" trong tên mới lấy bước 1,25.
    // Dụng cụ: e.eq ('bar' | 'db' | 'mach') nếu có, không thì đoán theo tên. Smith tính như tạ đòn.
    const eqOf = (e, L) => e.eq || (/smith|tạ đòn|thanh đòn|thanh ez|hít xà|xà đơn/i.test(e.n || '') ? 'bar'
      : (unitOf(L) === 'kg/tay' || /tạ đơn|pullover|ôm tạ/i.test(e.n || '')) ? 'db' : 'mach');
    // Chốt 06/12 tối: máy/cáp nhẹ (mức hiện tại < 20 kg, mỗi bên hoặc tổng theo đơn vị) → bước 2,5 cho cả tăng và giảm.
    const stepOf = (e, L, mode, base) => { if (mode === 'rep') return 1; if (mode === 'sec') return 5;
      const q = eqOf(e, L); return q === 'bar' ? (unitOf(L) === 'kg/bên' ? 1.25 : 2.5) : q === 'db' ? 2 : (base != null && base < 20 ? 2.5 : 5); };
    const TAGS = { kg: ['↑ tăng tạ', '↓ giảm tạ', 'giữ tạ'], rep: ['↑ tăng rep', '↓ giảm rep', 'giữ rep'], sec: ['↑ tăng giây', '↓ giảm giây', 'giữ giây'] };
    // Quyết định cho một bài: null = không gợi ý (chưa có lịch sử, drop set, không rõ khoảng rep).
    // n = số set trên thẻ. Trả {dir: 'up'|'down'|'hold', k, r, tag, why}.
    const decide = (key, e, L, mode, n, t) => {
      const h = LOG[key]; if (!h || !mode) return null;
      // Drop set / chuỗi kg ("x → y"): rep ghi lại là tổng qua nhiều mức tạ, không so được với khoảng rep → bỏ gợi ý.
      if ((L || []).some(s => /→/.test(String(s)))) return null;
      const rg = rangeOf(e, mode); if (!rg) return null;
      const [lo, hi] = rg, w = e.warm || 0;
      const ds = Object.keys(h).filter(d => d < t && Array.isArray(h[d]) && h[d].some((x, i) => i >= w && i < n && x)).sort().slice(-2).reverse();
      // Chưa đủ 2 buổi thì chưa có gì để so: giữ cách điền của giai đoạn 1 ("lần trước"/"đề xuất", tiêu chí 4).
      if (ds.length < 2) return null;
      const S = ds.map(d => { const a = []; for (let i = w; i < n; i++) a.push(h[d][i] || null); return a; });
      const last = S[0].filter(Boolean);
      let base;
      if (mode === 'kg') { const ks = last.map(x => x.k).filter(k => k != null); if (!ks.length) return null; base = Math.min(...ks); }
      else { const rs = last.map(x => x.r).filter(r => r != null); if (!rs.length) return null; base = Math.min(...rs); }
      const step = stepOf(e, L, mode, mode === 'kg' ? base : null);
      // Đủ: mọi set làm việc có bản ghi, r ≥ rep trên, và (bài có tạ) kg không thấp hơn mức buổi gần nhất.
      const full = s => s.every(x => x && x.r != null && x.r >= hi && (mode !== 'kg' || (x.k != null && x.k >= base)));
      // Thiếu: có set làm việc với r < rep dưới.
      const short = s => s.some(x => x && x.r != null && x.r < lo);
      const T = TAGS[mode], u = mode === 'sec' ? 'giây' : 'rep';
      if (full(S[0]) && full(S[1])) {
        if (mode === 'kg') return { dir: 'up', k: r2(base + step), r: lo, tag: T[0], why: `2 buổi liền đủ ${hi} rep ở ${show(base)} kg → tăng ${show(step)} kg` };
        const r = Math.min(base + step, hi * 2);
        return { dir: 'up', k: null, r, tag: T[0], why: mode === 'sec' ? `2 buổi liền giữ đủ ${hi} giây → tăng ${step} giây` : `2 buổi liền đủ ${hi} rep → tăng ${step} rep` };
      }
      if (short(S[0]) && short(S[1])) {
        if (mode === 'kg') { const ds = stepOf(e, L, mode, base * 0.9); /* giảm: bước theo mức sau khi giảm (máy 20 kg → 17,5) */ let k = r2(Math.round(base * 0.9 / ds) * ds); if (k >= base) k = r2(base - ds); k = Math.max(0, k);
          return { dir: 'down', k, r: lo, tag: T[1], why: `2 buổi liền có set dưới ${lo} rep ở ${show(base)} kg → giảm 10%, còn ${show(k)} kg` }; }
        const r = Math.max(mode === 'sec' ? 5 : 1, base - step);
        return { dir: 'down', k: null, r, tag: T[1], why: mode === 'sec' ? `2 buổi liền giữ chưa tới ${lo} giây → giảm ${step} giây` : `2 buổi liền có set dưới ${lo} rep → giảm ${step} rep` };
      }
      const what = mode === 'kg' ? `giữ ${show(base)} kg` : `giữ số ${u}`;
      const why = (short(S[0]) || short(S[1])) ? `Chỉ 1 buổi thiếu ${u} → ${what}` : `Chưa đủ 2 buổi liền đạt ${hi} ${u} → ${what}`;
      return { dir: 'hold', k: mode === 'kg' ? base : null, r: null, tag: T[2], why };
    };
    const SUG = {};

    const API = M.log = { rekey: {}, rows: {}, today, show, kgVal, repVal, kgOf, lastOf, lastField, get data() { return LOG; },
      // D: quyết định gợi ý cho một bài trên thẻ (theo khoá/bài thay hiện tại của thẻ).
      suggest: (view, exId) => SUG[view] ? SUG[view](exId) : null, decide };
    M.VIEWS.forEach(V => {
      const root = document.getElementById('v-' + V.key); if (!root) return;
      const L0 = (e, a) => e.ld ? V.ld(e, a) : null;
      const a0 = V.args();
      const rows = [];
      V.ex.forEach(e => {
        const art = root.querySelector(`#${V.key[0]}-${e.id}`), tr = art && art.querySelector('.track');
        const L = L0(e, a0), mode = modeOf(V, e, L); if (!tr || !mode) return;
        const key = V.key + '.' + e.id, t = today();
        tr.classList.add('lg', 'lg-' + mode);
        const hd = document.createElement('div'); hd.className = 'lh'; hd.setAttribute('aria-hidden', 'true');
        hd.innerHTML = '<span>Set</span>' + (mode === 'kg' ? `<span>${unitOf(L)}</span><span></span>` : '') + `<span>${mode === 'sec' ? 'giây' : 'rep'}</span><span></span>`;
        tr.prepend(hd);
        // D: dòng lý do dưới bài, hiện khi chạm nhãn gợi ý.
        const why = document.createElement('p'); why.className = 'lwhy'; why.id = `lwhy-${V.key}-${e.id}`; why.hidden = true; why.setAttribute('aria-live', 'polite');
        tr.after(why);
        tr.querySelectorAll('button.set').forEach(btn => {
          const i = +btn.dataset.i, nm = e.sets[i];
          const lr = document.createElement('div'); lr.className = 'lr'; lr.dataset.ex = e.id; lr.dataset.i = i;
          btn.replaceWith(lr); lr.appendChild(btn);
          const mk = (cls, im, lab) => { const x = document.createElement('input'); x.className = cls; x.type = 'text'; x.inputMode = im; x.autocomplete = 'off';
            x.setAttribute('aria-label', `${lab}, set ${nm}`); x.maxLength = 6; return x; };
          const R = { V, e, i, key, mode, lr, btn, kg: null, rep: null, tag: document.createElement('small'), why, n: e.sets.length };
          if (mode === 'kg') { R.kg = mk('lkg', 'decimal', unitOf(L)); lr.appendChild(R.kg); const x = document.createElement('span'); x.className = 'lx'; x.textContent = '×'; x.setAttribute('aria-hidden', 'true'); lr.appendChild(x); }
          R.rep = mk('lrep', 'numeric', mode === 'sec' ? 'Số giây' : 'Số rep'); R.rep.pattern = '[0-9]*'; lr.appendChild(R.rep);
          R.tag.className = 'ltag'; lr.appendChild(R.tag);
          R.L = L; fill(R); rows.push(R);
        });
      });
      // Điền sẵn một dòng: hôm nay → lần trước (theo từng trường) → đề xuất. Dùng lại khi đổi bài (rekey).
      function fill(R) { const t = today(), L = R.L, td = (LOG[R.key] && LOG[R.key][t] || [])[R.i], last = td || lastOf(R.key, R.i, t);
        R.bad = false; R.lr.classList.remove('bad'); [R.kg, R.rep].forEach(x => x && x.setAttribute('aria-invalid', 'false'));
        const E = R.e2 || R.e, P = !td && R.i >= (E.warm || 0) ? decide(R.key, E, L, R.mode, R.n, t) : null;
        R.pg = P;
        if (P) { R.src = 'pg'; fillSuggest(R, L);
          // Giữ tạ: kg/rep từng set như lần trước (thiếu thì lấy mức buổi gần nhất / đề xuất). Tăng/giảm: áp cho mọi set làm việc.
          const k = P.dir === 'hold' ? lastField(R.key, R.i, t, 'k') ?? P.k : P.k, r = P.dir === 'hold' ? lastField(R.key, R.i, t, 'r') : P.r;
          if (R.kg && k != null) R.kg.value = show(k); if (r != null) R.rep.value = show(r); }
        else if (last) { R.src = td ? 'hn' : 'lt'; fillSuggest(R, L);
          const k = td ? td.k : lastField(R.key, R.i, t, 'k'), r = td ? td.r : lastField(R.key, R.i, t, 'r');
          if (R.kg && k != null) R.kg.value = show(k); if (r != null) R.rep.value = show(r); }
        else { R.src = 'de'; R.kg && (R.kg.value = ''); R.rep.value = ''; fillSuggest(R, L); }
        paintTag(R); }
      // API cho module khác (đổi bài): ghi log bài trong thẻ dưới khoá khác và điền lại.
      // e2: dữ liệu bài thay (meta, warm, timer…); L: mảng mức tạ theo set của bài thay.
      API.rekey[V.key] = (exId, key2, e2, L) => rows.filter(R => R.e.id === exId).forEach(R => {
        R.key = key2 || (V.key + '.' + exId); if (e2) R.e2 = e2; else delete R.e2; R.L = L !== undefined ? L : L0(R.e, V.args()); fill(R);
        /* N2: nút set đi theo bản ghi hôm nay của khoá đang dùng */
        const D = M.DONE && M.DONE[V.key]; if (D) D.set(exId, R.i, hasToday(R)); });
      /* N2: "Buổi mới" xoá bản ghi hôm nay của mọi khoá thuộc tab (bài gốc và bài thay) */
      document.addEventListener('mft:reset', ev => { if ((ev.detail || {}).view !== V.key) return; const t = today();
        Object.keys(LOG).forEach(k => { if (k.indexOf(V.key + '.') !== 0 || !LOG[k][t]) return; delete LOG[k][t]; if (!Object.keys(LOG[k]).length) delete LOG[k]; });
        put(); rows.forEach(fill); });
      API.rows[V.key] = rows;
      SUG[V.key] = exId => { const R = rows.find(R => R.e.id === exId && R.i >= ((R.e2 || R.e).warm || 0)); if (!R) return null;
        const P = decide(R.key, R.e2 || R.e, R.L, R.mode, R.n, today()); return P && { ...P }; };
      function fillSuggest(R, L) { const s = L && (L[R.i] != null ? L[R.i] : L[L.length - 1]);
        if (R.kg) R.kg.value = show(kgOf(s)); R.rep.value = show(repOf(R.e2 || R.e, R.i, s, R.mode)); }
      function paintTag(R) { const pg = !R.bad && R.src === 'pg' && R.pg, g = R.tag;
        g.textContent = R.bad ? 'sai số' : pg ? R.pg.tag : ({ hn: 'hôm nay', lt: 'lần trước', de: 'đề xuất' }[R.src] || '');
        g.className = 'ltag' + (pg ? ' lp lp-' + R.pg.dir : '');
        if (pg) { g.setAttribute('role', 'button'); g.tabIndex = 0; g.setAttribute('aria-controls', R.why.id);
          /* BUG-12: lý do đang mở mà gợi ý đổi (vd đổi bài) → cập nhật nội dung */
          if (!R.why.hidden && R.why.textContent !== R.pg.why) R.why.textContent = R.pg.why;
          g.setAttribute('aria-label', `${R.pg.tag}. Chạm để xem lý do`); g.setAttribute('aria-expanded', String(!R.why.hidden)); }
        else { ['role', 'tabindex', 'aria-controls', 'aria-label', 'aria-expanded'].forEach(a => g.removeAttribute(a));
          // Không còn set nào của bài mang nhãn gợi ý → ẩn dòng lý do.
          if (!R.why.hidden && !rows.some(o => o.why === R.why && o.src === 'pg' && o.pg && !o.bad)) R.why.hidden = true; } }
      // Chạm nhãn gợi ý → hiện/ẩn lý do một câu dưới bài.
      const toggleWhy = R => { const w = R.why, open = w.hidden || w.textContent !== R.pg.why;
        w.textContent = R.pg.why; w.hidden = !open;
        rows.forEach(o => { if (o.why === w && o.tag.classList.contains('lp')) o.tag.setAttribute('aria-expanded', String(open)); }); };
      const tagRow = el => { const g = el && el.closest && el.closest('.ltag.lp'), lr = g && g.closest('.lr');
        const R = lr && find(lr.dataset.ex, +lr.dataset.i); return R && R.pg ? R : null; };
      root.addEventListener('click', ev => { const R = tagRow(ev.target); if (R) toggleWhy(R); });
      root.addEventListener('keydown', ev => { if (ev.key !== 'Enter' && ev.key !== ' ') return; const R = tagRow(ev.target); if (R) { ev.preventDefault(); toggleWhy(R); } });
      // Đánh dấu ô sai (empty=true: ô trống cũng tính là sai, dùng khi bấm Xong).
      function check(R, empty) { let bad = false;
        const f = (x, ok) => { const v = x.value.trim(), b = v ? !ok(v) : !!empty; x.setAttribute('aria-invalid', b ? 'true' : 'false'); bad = bad || b; };
        if (R.kg) f(R.kg, v => kgVal(v) != null); f(R.rep, v => repVal(v) != null);
        R.bad = bad; R.lr.classList.toggle('bad', bad); paintTag(R); return !bad; }
      const find = (ex, i) => rows.find(R => R.e.id === ex && R.i === i);
      const record = R => { const t = today(), h = LOG[R.key] || (LOG[R.key] = {}), arr = h[t] || (h[t] = []);
        while (arr.length < R.i) arr.push(0);
        arr[R.i] = { k: R.kg ? kgVal(R.kg.value) : null, r: repVal(R.rep.value), t: Math.round(Date.now() / 1000) }; put(); };
      const drop = R => { const t = today(), h = LOG[R.key], arr = h && h[t]; if (!arr || !arr[R.i]) return;
        arr[R.i] = 0; while (arr.length && !arr[arr.length - 1]) arr.pop();
        if (!arr.length) delete h[t]; if (!Object.keys(h).length) delete LOG[R.key]; put(); };
      const hasToday = R => !!((LOG[R.key] || {})[today()] || [])[R.i];

      // Mức tạ đề xuất đổi → ô "đề xuất" cập nhật, ô "lần trước"/đã sửa giữ nguyên.
      const orig = V.paintLoad;
      V.paintLoad = function () { const out = orig.apply(this, arguments);
        try { const a = V.args(); rows.forEach(R => { if (R.e2) return; R.L = L0(R.e, a); if (R.src === 'de') fillSuggest(R, R.L); }); } catch (err) { /* giữ nguyên ô */ }
        return out; };

      document.addEventListener('mft:set', ev => { const d = ev.detail || {}; if (d.view !== V.key) return;
        const R = find(d.ex, d.i); if (!R) return;
        if (d.done) { if (R.src !== 'hn') R.prev = R.src; check(R, true); record(R); R.src = 'hn'; }
        /* BUG-13: bỏ tick mà ô chưa bị sửa → điền lại như trước (gợi ý / lần trước / đề xuất) */
        else { drop(R); if (R.prev && R.prev !== 'u') { delete R.prev; fill(R); return; } R.src = 'u'; check(R, false); }
        paintTag(R); });
      root.addEventListener('input', ev => { const x = ev.target; if (!x.classList || !(x.classList.contains('lkg') || x.classList.contains('lrep'))) return;
        const lr = x.closest('.lr'), R = lr && find(lr.dataset.ex, +lr.dataset.i); if (!R) return;
        delete R.prev; check(R, hasToday(R)); if (hasToday(R)) record(R); else { R.src = 'u'; paintTag(R); } });
    });
  };
  if (window.MFT) init(); else document.addEventListener('mft:ready', init);
})();
