/* E. Nút "Đổi bài": thay bài máy/cáp/tạ đòn bằng bài thay, chỉ trong hôm nay.
   Dữ liệu bài thay ở js/alts.js (window.MFT_ALTS).
   Lưu: MFT.save('swap', { _d: 'YYYY-MM-DD', '<view>.<id>': '<altId>' }) — sang ngày khác thì bỏ.
   kg × rep của bài thay lưu dưới khoá log '<view>.<id>~<altId>' qua MFT.log.rekey. */
(function () {
  'use strict';
  const init = () => {
    const M = window.MFT, ALTS = window.MFT_ALTS;
    if (!M || !M.log || !M.log.rekey || !ALTS || init.done) return; init.done = true;
    const today = M.log.today;
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const unitOf = L => { const s = (L || []).join(' '); return /\/bên/.test(s) ? 'kg/bên' : /\/tay/.test(s) ? 'kg/tay' : 'kg'; };

    let ST = M.load('swap');
    if (ST._d !== today()) { ST = { _d: today() }; M.save('swap', ST); }
    const put = () => M.save('swap', ST);

    const CARDS = {}; // '<view>.<id>' → trạng thái thẻ
    const restOf = e => e.meta.find(m => m[0] === 'Nghỉ');
    // meta bài thay: giữ "Nghỉ" của bài gốc (đồng hồ nghỉ dùng thời gian bài gốc), đặt sau các dòng Set.
    const metaOf = (e, x) => { const m = x.meta.slice(), rs = restOf(e);
      if (rs) { let i = 0; while (i < m.length && /^(Làm nóng|Set|Mỗi|Lượt)/.test(m[i][0])) i++; m.splice(i, 0, rs); }
      return m; };

    M.VIEWS.forEach(V => {
      const root = document.getElementById('v-' + V.key); if (!root) return;
      V.ex.forEach(e => {
        const key = V.key + '.' + e.id, alts = ALTS[key];
        const art = root.querySelector(`#${V.key[0]}-${e.id}`);
        if (!alts || !alts.length || !art) return;
        const body = art.children[1], h3 = body.querySelector('h3');
        // nút trên dòng thời gian .tl của tab: nhãn đọc tên bài đang dùng
        const tlb = root.querySelector(`.tl [data-to="${art.id}"]`), tlLab = tlb && tlb.getAttribute('aria-label');
        const el = { tag: body.querySelector('.tag'), meta: body.querySelector('.meta'), breath: body.querySelector('.breath'), form: body.querySelector('ul.form') };
        const orig = { h3: h3.innerHTML };
        for (const k in el) if (el[k]) orig[k] = el[k].innerHTML;
        // phần chỉ đúng với bài gốc: ẩn khi đang dùng bài thay
        body.querySelectorAll(':scope > .why, :scope > .badok, :scope > details, :scope > .safe, :scope > .lnote').forEach(x => x.classList.add('swo'));

        const pid = `swp-${V.key}-${e.id}`;
        const bar = document.createElement('div'); bar.className = 'swb';
        bar.innerHTML = `<span class="swl" hidden>Bài thay · hôm nay</span>`
          + `<button type="button" class="swback" hidden>Về bài gốc</button>`
          + `<button type="button" class="swbtn" aria-expanded="false" aria-controls="${pid}">Đổi bài</button>`;
        const pan = document.createElement('div'); pan.className = 'swp'; pan.id = pid; pan.hidden = true;
        pan.setAttribute('role', 'group'); pan.setAttribute('aria-label', 'Chọn bài thay cho ' + e.n);
        pan.innerHTML = alts.map(x => `<button type="button" data-alt="${esc(x.id)}" aria-pressed="false"><b>${esc(x.n)}</b><small>${esc(x.why)}</small></button>`).join('')
          + `<button type="button" data-alt="" aria-pressed="true"><b>Bài gốc</b><small>${esc(e.n)}</small></button>`;
        h3.after(bar); bar.after(pan);
        const btn = bar.querySelector('.swbtn'), back = bar.querySelector('.swback'), lab = bar.querySelector('.swl');
        const open = on => { pan.hidden = !on; btn.setAttribute('aria-expanded', on); };
        btn.addEventListener('click', () => open(pan.hidden));
        back.addEventListener('click', () => apply(V.key, e.id, ''));
        pan.addEventListener('click', ev => { const b = ev.target.closest('button[data-alt]'); if (!b) return; apply(V.key, e.id, b.dataset.alt); open(false); });
        CARDS[key] = { V, e, alts, art, body, h3, el, orig, bar, pan, btn, back, lab, tlb, tlLab, cur: '' };
      });
      // Mức tạ đề xuất đổi (cân nặng, 1RM…) → cập nhật mức tạ của bài thay đang chọn.
      const prev = V.paintLoad;
      V.paintLoad = function () { const out = prev.apply(this, arguments);
        try { Object.values(CARDS).forEach(C => { if (C.V === V && C.cur) paintAlt(C, true); }); } catch (err) { /* giữ nguyên */ }
        return out; };
    });

    // Vẽ mức tạ của bài thay lên nút set, ô "Tạ", tiêu đề cột kg; cập nhật ô "đề xuất".
    function paintAlt(C, refill) {
      const x = C.alts.find(a => a.id === C.cur); if (!x) return;
      const L = x.ld(C.V.args());
      L.forEach((v, i) => { const s = C.art.querySelector(`[data-w="${C.e.id}-${i}"]`); if (s) s.textContent = v; });
      const mw = C.el.meta && C.el.meta.querySelector('[data-swmw]');
      if (mw) { const v = L[C.e.warm || 0] || L[0]; mw.textContent = v; mw.parentNode.firstChild.textContent = /kg/.test(v) ? 'Tạ ' : 'Mức '; }
      unitHead(C, unitOf(L));
      if (refill) (M.log.rows[C.V.key] || []).forEach(R => { if (R.e.id !== C.e.id) return; R.L = L;
        if (R.src === 'de' && R.kg) R.kg.value = M.log.show(M.log.kgOf(L[R.i] != null ? L[R.i] : L[L.length - 1])); });
      return L;
    }
    function unitHead(C, u) {
      const h = C.art.querySelector('.lh span:nth-child(2)'); if (h && C.art.querySelector('.track.lg-kg')) h.textContent = u;
      C.art.querySelectorAll('.lr input.lkg').forEach(inp => { const i = +inp.closest('.lr').dataset.i; inp.setAttribute('aria-label', `${u}, set ${C.e.sets[i]}`); });
    }

    function apply(vk, id, altId, silent) {
      const C = CARDS[vk + '.' + id]; if (!C) return;
      const x = altId ? C.alts.find(a => a.id === altId) : null;
      if (altId && !x) altId = '';
      const { e, el, orig, art, body } = C;
      art.querySelectorAll('.swa').forEach(n => n.remove());
      C.cur = altId || '';
      C.pan.querySelectorAll('button[data-alt]').forEach(b => b.setAttribute('aria-pressed', b.dataset.alt === C.cur));
      art.classList.toggle('sw-on', !!x);
      // Lỗi a: đồng hồ nghỉ / "tiếp theo" / dòng thời gian đọc tên bài đang dùng.
      if (x) art.dataset.swn = x.n; else delete art.dataset.swn;
      if (C.tlb && C.tlLab) C.tlb.setAttribute('aria-label', x ? C.tlLab.replace(e.n, x.n) : C.tlLab);
      C.lab.hidden = !x; C.back.hidden = !x;
      if (x) {
        const meta = metaOf(e, x);
        C.h3.innerHTML = (e.k === 's' ? '' : e.id.toUpperCase() + ' · ') + esc(x.n);
        if (el.tag) el.tag.textContent = x.why;
        if (el.meta) el.meta.innerHTML = `<span class="mw">Tạ <b data-swmw></b></span>` + meta.map(m => `<span>${esc(m[0])} <b>${esc(m[1])}</b></span>`).join('');
        if (el.breath) el.breath.innerHTML = `<div><b>Hít vào</b>${esc(x.bin)}</div><div><b>Thở ra</b>${esc(x.bout)}</div>`;
        if (el.form) el.form.innerHTML = x.form.map(f => `<li>${esc(f)}</li>`).join('');
        const fig = body.querySelector(':scope > figure.anim');
        if (fig && !x.same) { const p = document.createElement('p'); p.className = 'swfig swa'; p.textContent = 'Hình của bài gốc, chỉ để tham khảo tư thế.'; fig.before(p); }
        if (x.ln) { const p = document.createElement('p'); p.className = 'lnote swa'; p.textContent = x.ln; body.querySelector(':scope > .track').after(p); }
        const L = paintAlt(C, false);
        M.log.rekey[vk](id, `${vk}.${id}~${x.id}`, { meta, warm: e.warm || 0, n: x.n, eq: x.eq }, L);
        ST[vk + '.' + id] = x.id;
      } else {
        C.h3.innerHTML = orig.h3;
        for (const k in el) if (el[k]) el[k].innerHTML = orig[k];
        C.V.paintLoad();
        const L0 = e.ld ? C.V.ld(e, C.V.args()) : null;
        unitHead(C, unitOf(L0));
        M.log.rekey[vk](id);
        delete ST[vk + '.' + id];
      }
      if (!silent) { ST._d = today(); put(); }
    }

    // Khôi phục lựa chọn hôm nay.
    Object.keys(ST).forEach(k => { if (k === '_d') return; const [vk, id] = k.split('.');
      if (CARDS[k]) apply(vk, id, ST[k], true); else delete ST[k]; });

    // Tên bài đang dùng trên thẻ (bài thay nếu đang đổi, không thì bài gốc).
    const nameOf = (vk, id) => { const C = CARDS[vk + '.' + id]; if (C) { const x = C.cur && C.alts.find(a => a.id === C.cur); return x ? x.n : C.e.n; }
      const V = M.VIEWS.find(v => v.key === vk), e = V && V.ex.find(x => x.id === id); return e ? e.n : ''; };
    M.swap = { apply, nameOf, get state() { return Object.assign({}, ST); } };
  };
  if (window.MFT && window.MFT.log) init();
  else document.addEventListener('mft:ready', () => setTimeout(init, 0));
})();
