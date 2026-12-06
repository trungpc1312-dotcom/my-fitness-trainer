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

    const API = M.log = { rekey: {}, rows: {}, today, show, kgVal, repVal, kgOf, lastOf, lastField, get data() { return LOG; } };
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
        tr.querySelectorAll('button.set').forEach(btn => {
          const i = +btn.dataset.i, nm = e.sets[i];
          const lr = document.createElement('div'); lr.className = 'lr'; lr.dataset.ex = e.id; lr.dataset.i = i;
          btn.replaceWith(lr); lr.appendChild(btn);
          const mk = (cls, im, lab) => { const x = document.createElement('input'); x.className = cls; x.type = 'text'; x.inputMode = im; x.autocomplete = 'off';
            x.setAttribute('aria-label', `${lab}, set ${nm}`); x.maxLength = 6; return x; };
          const R = { V, e, i, key, mode, lr, btn, kg: null, rep: null, tag: document.createElement('small') };
          if (mode === 'kg') { R.kg = mk('lkg', 'decimal', unitOf(L)); lr.appendChild(R.kg); const x = document.createElement('span'); x.className = 'lx'; x.textContent = '×'; x.setAttribute('aria-hidden', 'true'); lr.appendChild(x); }
          R.rep = mk('lrep', 'numeric', mode === 'sec' ? 'Số giây' : 'Số rep'); R.rep.pattern = '[0-9]*'; lr.appendChild(R.rep);
          R.tag.className = 'ltag'; lr.appendChild(R.tag);
          R.L = L; fill(R); rows.push(R);
        });
      });
      // Điền sẵn một dòng: hôm nay → lần trước (theo từng trường) → đề xuất. Dùng lại khi đổi bài (rekey).
      function fill(R) { const t = today(), L = R.L, td = (LOG[R.key] && LOG[R.key][t] || [])[R.i], last = td || lastOf(R.key, R.i, t);
        R.bad = false; R.lr.classList.remove('bad'); [R.kg, R.rep].forEach(x => x && x.setAttribute('aria-invalid', 'false'));
        if (last) { R.src = td ? 'hn' : 'lt'; fillSuggest(R, L);
          const k = td ? td.k : lastField(R.key, R.i, t, 'k'), r = td ? td.r : lastField(R.key, R.i, t, 'r');
          if (R.kg && k != null) R.kg.value = show(k); if (r != null) R.rep.value = show(r); }
        else { R.src = 'de'; R.kg && (R.kg.value = ''); R.rep.value = ''; fillSuggest(R, L); }
        paintTag(R); }
      // API cho module khác (đổi bài): ghi log bài trong thẻ dưới khoá khác và điền lại.
      // e2: dữ liệu bài thay (meta, warm, timer…); L: mảng mức tạ theo set của bài thay.
      API.rekey[V.key] = (exId, key2, e2, L) => rows.filter(R => R.e.id === exId).forEach(R => {
        R.key = key2 || (V.key + '.' + exId); if (e2) R.e2 = e2; else delete R.e2; R.L = L !== undefined ? L : L0(R.e, V.args()); fill(R); });
      API.rows[V.key] = rows;
      function fillSuggest(R, L) { const s = L && (L[R.i] != null ? L[R.i] : L[L.length - 1]);
        if (R.kg) R.kg.value = show(kgOf(s)); R.rep.value = show(repOf(R.e2 || R.e, R.i, s, R.mode)); }
      function paintTag(R) { R.tag.textContent = R.bad ? 'sai số' : ({ hn: 'hôm nay', lt: 'lần trước', de: 'đề xuất' }[R.src] || ''); }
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
        if (d.done) { check(R, true); record(R); R.src = 'hn'; } else { drop(R); R.src = 'u'; check(R, false); }
        paintTag(R); });
      root.addEventListener('input', ev => { const x = ev.target; if (!x.classList || !(x.classList.contains('lkg') || x.classList.contains('lrep'))) return;
        const lr = x.closest('.lr'), R = lr && find(lr.dataset.ex, +lr.dataset.i); if (!R) return;
        check(R, hasToday(R)); if (hasToday(R)) record(R); else { R.src = 'u'; paintTag(R); } });
    });
  };
  if (window.MFT) init(); else document.addEventListener('mft:ready', init);
})();
