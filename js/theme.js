/* Màu nhấn: Đỏ cam (mặc định), Vàng chanh, Thép xám.
   Nạp trong <head> để áp màu trước khi vẽ trang (không nháy); dựng nút khi DOM sẵn sàng.
   Màu đặt bằng data-accent trên <html>; biến CSS nằm trong khối A của css/app.css. */
(function () {
  const ACCENTS = [
    { key: 'red', name: 'Đỏ cam', hex: '#FF4D2E' },
    { key: 'lime', name: 'Vàng chanh', hex: '#D4E600' },
    { key: 'slate', name: 'Thép xám', hex: '#64748B' },
  ];
  const PFX = /[?&]test\b/.test(location.search) ? 'test:' : '';
  const root = document.documentElement;
  const valid = k => ACCENTS.some(a => a.key === k) ? k : 'red';
  const read = () => { try { return valid((JSON.parse(localStorage.getItem(PFX + 'theme')) || {}).accent); } catch (e) { return 'red'; } };
  const write = v => {
    if (window.MFT && MFT.save) MFT.save('theme', v);
    else try { localStorage.setItem(PFX + 'theme', JSON.stringify(v)); } catch (e) {}
  };
  let cur = read();
  root.setAttribute('data-accent', cur);

  function apply(k) {
    cur = valid(k);
    root.setAttribute('data-accent', cur);
    write({ accent: cur });
    document.querySelectorAll('.thpop [data-accent]').forEach(b => b.setAttribute('aria-checked', b.dataset.accent === cur));
    document.dispatchEvent(new CustomEvent('mft:theme', { detail: { accent: cur } }));
  }

  function build() {
    const btn = document.getElementById('thbtn'), pop = document.getElementById('thpop');
    if (!btn || !pop || btn.dataset.ready) return;
    btn.dataset.ready = '1';
    pop.innerHTML = ACCENTS.map(a => `<button type="button" role="menuitemradio" data-accent="${a.key}" aria-checked="${a.key === cur}"><i style="background:${a.hex}"></i>${a.name}</button>`).join('');
    const items = () => [...pop.querySelectorAll('button')];
    const open = () => { pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); (pop.querySelector('[aria-checked=true]') || items()[0]).focus(); };
    const close = (refocus) => { if (pop.hidden) return; pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (refocus) btn.focus(); };
    btn.addEventListener('click', () => pop.hidden ? open() : close());
    pop.addEventListener('click', e => { const b = e.target.closest('[data-accent]'); if (b) { apply(b.dataset.accent); close(true); } });
    pop.addEventListener('keydown', e => {
      const l = items(), i = l.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus(); }
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(true); });
    document.addEventListener('pointerdown', e => { if (!pop.hidden && !e.target.closest('.thm')) close(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
  window.MFTTheme = { ACCENTS, apply, get: () => cur };
})();
