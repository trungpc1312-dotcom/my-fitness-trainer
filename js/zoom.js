/* Chạm vào hình chuyển động (.stage trong figure.anim) để phóng to hết chiều ngang màn hình.
   Chạm lần nữa hoặc bấm "Đóng" để thu lại. Bỏ qua chạm vào nút/ô nhập và thao tác kéo (> 10px).
   Module khác muốn tự xử lý chạm: gọi e.preventDefault() trong click, hoặc đặt data-nozoom trên phần tử.
   Phát sự kiện mft:zoom {fig, on} trên document. */
(function () {
  const MOVE = 10;
  let down = null, curFig = null;

  const place = fig => {
    const st = fig.querySelector('.stage');
    if (!st) return;
    st.style.removeProperty('--zl');
    const left = st.getBoundingClientRect().left;
    st.style.setProperty('--zl', (-left) + 'px');
    st.style.setProperty('--zw', document.documentElement.clientWidth + 'px');
  };

  function setZoom(fig, on) {
    const st = fig.querySelector('.stage');
    if (!st || fig.classList.contains('zm') === on) return;
    if (on) {
      if (curFig && curFig !== fig) setZoom(curFig, false);
      fig.classList.add('zm');
      place(fig);
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'zclose'; b.textContent = 'Đóng';
      b.addEventListener('click', ev => { ev.stopPropagation(); setZoom(fig, false); });
      st.appendChild(b);
      curFig = fig;
      try { st.scrollIntoView({ block: 'nearest' }); } catch (e) {}
    } else {
      fig.classList.remove('zm');
      st.style.removeProperty('--zl'); st.style.removeProperty('--zw');
      const b = st.querySelector('.zclose'); if (b) b.remove();
      if (curFig === fig) curFig = null;
    }
    document.dispatchEvent(new CustomEvent('mft:zoom', { detail: { fig, on } }));
  }

  const stageOf = t => t && t.closest && t.closest('figure.anim .stage');

  document.addEventListener('pointerdown', e => {
    down = stageOf(e.target) ? { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId } : null;
  }, true);
  document.addEventListener('pointermove', e => {
    if (down && e.pointerId === down.id && Math.hypot(e.clientX - down.x, e.clientY - down.y) > MOVE) down.moved = true;
  }, true);
  document.addEventListener('click', e => {
    const st = stageOf(e.target);
    const d = down; down = null;
    if (!st || e.defaultPrevented) return;
    if (d && d.moved) return;
    if (e.target.closest('button,input,select,textarea,a,label,[data-nozoom]')) return;
    const fig = st.closest('figure.anim');
    setZoom(fig, !fig.classList.contains('zm'));
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && curFig) setZoom(curFig, false); });
  window.addEventListener('resize', () => { if (curFig) place(curFig); });
  document.addEventListener('click', e => {
    // đổi tab thì thu hình đang phóng to
    if (curFig && e.target.closest && e.target.closest('.tabin button,#gymbtn')) setZoom(curFig, false);
  });
  window.MFTZoom = { set: setZoom, get: () => curFig };
})();
