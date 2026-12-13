/* I. Sao lưu / khôi phục (chân trang: "Xuất dữ liệu" / "Nhập dữ liệu").
   File xuất: { app: 'my-fitness-trainer', v: 1, at: ISO, data: { <khoá>: <giá trị> } }, tên my-fitness-trainer-YYYY-MM-DD.json.
   Chỉ khoá của app (KEY_RE), đúng tiền tố 'test:' khi URL có ?test. Không xuất 'meta' và 'backup' (khoá riêng của máy).

   Khoá của app (tìm mọi MFT.save/MFT.load/localStorage trong js/):
     log                 — kg × rep (js/log.js): { "<view>.<bài>[~<bài thay>]": { "YYYY-MM-DD": [0 | {k, r, t}] } }
     swap                — đổi bài hôm nay (js/swap.js): { _d, "<view>.<id>": altId }
     <store>-done        — set đã xong hôm nay (js/app.js): { _d, <bài>: [bool] }  (nguc60, vai40, taysau15, lung60, taytruoc15, chan60, bung20)
     <store>-calc        — ô 1RM/mức tạ đang dùng (js/app.js)
     gym-bw              — cân nặng (js/app.js)
     gym-mode            — chế độ tập (js/app.js)
     theme               — màu nhấn (js/theme.js)
     fig3d               — bật/tắt hình 3D (js/fig3d.js)
   Khoá riêng của module này: meta = { saved: ISO, k: { <khoá>: ISO } } — thời điểm máy ghi khoá đó lần cuối;
   backup = { at: ISO } — lần xuất gần nhất.

   Luật gộp khi Nhập (người dùng chốt "giữ bản mới hơn", không mất buổi nào):
     • log: gộp theo bài → ngày → set. Ô chỉ có ở một bên → lấy ô đó. Có ở cả hai → giữ ô có t lớn hơn
       (t = giây Unix lúc ghi; thiếu t coi như 0); t bằng nhau → giữ bản trên máy.
       Ô đã xoá trên máy (0) không có dấu thời gian nên ô từ file sẽ được lấy lại.
     • swap, *-done: chỉ lấy nếu _d của file là hôm nay (MFT.log.today()). Máy chưa có dữ liệu hôm nay → lấy file.
       Cả hai đều hôm nay → gộp từng mục: mục máy chưa có (hoặc rỗng) lấy file; mục có cả hai thì lấy file
       khi file.at mới hơn lần ghi khoá đó trên máy (meta.k), ngược lại giữ máy.
     • Cài đặt (theme, gym-bw, gym-mode, fig3d, *-calc): máy chưa có → lấy file. Có rồi → lấy file nếu file.at
       mới hơn lần ghi khoá đó trên máy (meta.k); không rõ lần ghi (ghi trước khi có module này) coi như rất cũ → lấy file.
   meta.k được cập nhật bằng cách bọc Storage.prototype.setItem (app.js lưu bằng hàm save nội bộ, không qua
   MFT.save, nên bọc MFT.save không đủ). Chỉ đánh dấu khi giá trị thật sự đổi. */
(function () {
  'use strict';
  const APP = 'my-fitness-trainer', VER = 1, MAX = 5 * 1024 * 1024;
  const TEST = /[?&]test\b/.test(location.search), PFX = TEST ? 'test:' : '';
  const KEY_RE = /^(log|swap|theme|gym-bw|gym-mode|fig3d|[a-z]+\d+-(done|calc))$/;
  const BAD = 'File không đúng định dạng sao lưu';
  const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const daily = k => k === 'swap' || /-done$/.test(k);
  let LS = null; try { LS = window.localStorage; } catch (e) {}
  if (!LS) return;

  const rawSet = Storage.prototype.setItem;
  const rd = k => { try { return JSON.parse(LS.getItem(PFX + k)); } catch (e) { return null; } };
  const wr = (k, v) => rawSet.call(LS, PFX + k, JSON.stringify(v));
  const nowISO = () => new Date().toISOString();

  // Đánh dấu thời điểm ghi mỗi khoá của app.
  let quiet = false;
  function stamp(name) {
    try { const m = rd('meta'), meta = isObj(m) ? m : {}, t = nowISO();
      meta.saved = t; meta.k = isObj(meta.k) ? meta.k : {}; meta.k[name] = t; wr('meta', meta); } catch (e) {}
  }
  Storage.prototype.setItem = function (k, v) {
    let name = null;
    if (!quiet && this === LS && typeof k === 'string' && k.startsWith(PFX)) {
      const n = k.slice(PFX.length);
      if (KEY_RE.test(n) && this.getItem(k) !== String(v)) name = n;
    }
    const r = rawSet.apply(this, arguments);
    if (name) stamp(name);
    return r;
  };

  const pad = x => String(x).padStart(2, '0');
  const today = () => {
    const M = window.MFT; if (M && M.log && M.log.today) return M.log.today();
    const f = TEST && (location.search.match(/[?&]today=(\d{4}-\d{2}-\d{2})\b/) || [])[1]; if (f) return f;
    const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const appKeys = () => { const out = [];
    for (let i = 0; i < LS.length; i++) { const k = LS.key(i); if (k == null || !k.startsWith(PFX)) continue;
      const n = k.slice(PFX.length); if (KEY_RE.test(n)) out.push(n); }
    return out.sort(); };
  const collect = () => { const d = {}; appKeys().forEach(k => { const v = rd(k); if (v != null) d[k] = v; }); return d; };

  // ---------- Thông báo trong trang ----------
  let toastEl = null, toastT = 0;
  function toast(msg, bad) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'bktoast'; toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite'); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.toggle('bad', !!bad); toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), bad ? 6000 : 4000);
  }
  const MSG = PFX + 'mft-bk-msg';

  // ---------- Xuất ----------
  const fmt = iso => { const d = new Date(iso); if (!isFinite(d)) return 'chưa có';
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  function paintLast() { const el = document.getElementById('bklast'); if (!el) return;
    const b = rd('backup'); el.textContent = 'Lần xuất gần nhất: ' + (isObj(b) && b.at ? fmt(b.at) : 'chưa có'); }
  function exported(at) { try { wr('backup', { at }); } catch (e) {} paintLast(); toast('Đã xuất dữ liệu'); }
  function download(blob, name) {
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = name; a.hidden = true; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 30000);
  }
  function doExport() {
    const at = nowISO(), name = `${APP}-${today()}.json`;
    const text = JSON.stringify({ app: APP, v: VER, at, data: collect() });
    const blob = new Blob([text], { type: 'application/json' });
    let file = null; try { file = new File([text], name, { type: 'application/json' }); } catch (e) {}
    let can = false;
    try { can = !!(file && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })); } catch (e) {}
    if (can) {
      navigator.share({ files: [file], title: 'Sao lưu My Fitness Trainer' }).then(() => exported(at), err => {
        if (err && err.name === 'AbortError') return; // người dùng đóng bảng chia sẻ
        download(blob, name); exported(at);
      });
      return;
    }
    download(blob, name); exported(at);
  }

  // ---------- Nhập ----------
  // Kiểm tra định dạng; trả về data đã lọc (chỉ khoá của app) hoặc null nếu sai.
  function validate(p) {
    if (!isObj(p) || p.app !== APP || p.v !== VER || !isObj(p.data) || !isFinite(Date.parse(p.at))) return null;
    const out = {};
    for (const k of Object.keys(p.data)) {
      if (!KEY_RE.test(k)) continue;
      const v = p.data[k]; if (!isObj(v)) return null;
      if (k === 'log') for (const ex of Object.keys(v)) {
        if (!isObj(v[ex])) return null;
        for (const d of Object.keys(v[ex])) { const a = v[ex][d];
          if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !Array.isArray(a) || !a.every(c => !c || isObj(c))) return null; }
      }
      if (daily(k) && v._d != null && typeof v._d !== 'string') return null;
      out[k] = v;
    }
    return out;
  }
  const tOf = c => { const t = +(c && c.t); return isFinite(t) ? t : 0; };
  function mergeLog(L, F) {
    const R = JSON.parse(JSON.stringify(L)), had = new Set(), nw = new Set(), up = new Set();
    for (const ex of Object.keys(R)) if (isObj(R[ex])) for (const d of Object.keys(R[ex])) if ((R[ex][d] || []).some(Boolean)) had.add(d);
    for (const ex of Object.keys(F)) for (const d of Object.keys(F[ex])) {
      const fa = F[ex][d], cur = isObj(R[ex]) && Array.isArray(R[ex][d]) ? R[ex][d] : [], res = cur.slice(); let ch = false;
      fa.forEach((f, i) => { if (!f) return; const l = res[i];
        if (!l || tOf(f) > tOf(l)) { if (JSON.stringify(f) !== JSON.stringify(l)) { res[i] = f; ch = true; } } });
      if (!ch) continue;
      for (let i = 0; i < res.length; i++) if (res[i] === undefined || res[i] === null) res[i] = 0;
      if (!isObj(R[ex])) R[ex] = {};
      R[ex][d] = res; (had.has(d) ? up : nw).add(d);
    }
    return { log: R, nw: nw.size, up: up.size };
  }
  function merge(F, at) {
    const meta = isObj(rd('meta')) ? rd('meta') : {}, mk = isObj(meta.k) ? meta.k : {}, ft = Date.parse(at), td = today();
    const localT = k => { const t = Date.parse(mk[k]); return isFinite(t) ? t : 0; };
    const out = {}, src = {}; let nw = 0, up = 0;
    for (const k of Object.keys(F)) {
      const L = rd(k), V = F[k];
      if (k === 'log') { const r = mergeLog(isObj(L) ? L : {}, V); if (r.nw || r.up) { out.log = r.log; src.log = 'm'; } nw = r.nw; up = r.up; }
      else if (daily(k)) {
        if (V._d !== td) continue;
        if (!isObj(L) || L._d !== td) { out[k] = V; src[k] = 'f'; continue; }
        const newer = ft > localT(k), m = Object.assign({}, L);
        const empty = x => !x || (Array.isArray(x) && !x.some(Boolean));
        for (const e of Object.keys(V)) { if (e === '_d') continue; if (empty(L[e]) || newer) m[e] = V[e]; }
        if (JSON.stringify(m) !== JSON.stringify(L)) { out[k] = m; src[k] = 'm'; }
      } else if (!isObj(L) || ft > localT(k)) { if (JSON.stringify(L) !== JSON.stringify(V)) { out[k] = V; src[k] = 'f'; } }
    }
    return { out, src, nw, up, meta };
  }
  // Ghi tất cả hoặc không gì (lỗi giữa chừng → trả lại giá trị cũ).
  function commit(r, at) {
    const old = {}, keys = Object.keys(r.out), now = nowISO();
    keys.forEach(k => { old[k] = LS.getItem(PFX + k); });
    quiet = true;
    try {
      keys.forEach(k => wr(k, r.out[k]));
      const meta = r.meta; meta.k = isObj(meta.k) ? meta.k : {};
      keys.forEach(k => { meta.k[k] = r.src[k] === 'f' ? at : now; }); meta.saved = now; wr('meta', meta);
      return true;
    } catch (e) {
      keys.forEach(k => { try { if (old[k] == null) LS.removeItem(PFX + k); else rawSet.call(LS, PFX + k, old[k]); } catch (e2) {} });
      return false;
    } finally { quiet = false; }
  }
  function doImport(text) {
    let p = null; try { p = JSON.parse(text); } catch (e) {}
    const F = validate(p);
    if (!F) { toast(BAD, true); return; }
    const r = merge(F, p.at);
    if (!commit(r, p.at)) { toast('Không lưu được: bộ nhớ máy đã đầy', true); return; }
    const msg = `Đã nhập: ${r.nw} buổi mới, ${r.up} buổi cập nhật`;
    toast(msg);
    try { sessionStorage.setItem(MSG, msg); } catch (e) {}
    setTimeout(() => location.reload(), 800); // tải lại để mọi phần hiện số mới
  }

  // ---------- Giao diện ----------
  function init() {
    const out = document.getElementById('bkout'), inp = document.getElementById('bkin'), file = document.getElementById('bkfile');
    if (!out || !inp || !file || init.done) return; init.done = true;
    paintLast();
    out.addEventListener('click', doExport);
    inp.addEventListener('click', () => file.click());
    file.addEventListener('change', () => {
      const f = file.files && file.files[0];
      if (!f) return;
      if (f.size > MAX) { toast(BAD, true); file.value = ''; return; }
      const rdr = new FileReader();
      rdr.onload = () => { file.value = ''; doImport(String(rdr.result || '')); };
      rdr.onerror = () => { file.value = ''; toast(BAD, true); };
      rdr.readAsText(f);
    });
    try { const m = sessionStorage.getItem(MSG); if (m) { sessionStorage.removeItem(MSG); toast(m); } } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.MFTBackup = { collect, validate, merge, keys: appKeys };
})();
