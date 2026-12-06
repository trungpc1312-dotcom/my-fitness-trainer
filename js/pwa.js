/* Đăng ký service worker (không đăng ký ở chế độ ?test).
   Có bản mới: SW mới kích hoạt (skipWaiting + claim) → tải lại trang một lần để dùng ngay bản mới,
   thay vì phải mở app lần thứ hai. Mỗi lần quay lại app cũng hỏi máy chủ có bản mới không. */
(function () {
  if (!('serviceWorker' in navigator) || /[?&]test\b/.test(location.search)) return;
  const had = !!navigator.serviceWorker.controller;
  let done = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had || done) return; done = true; location.reload(); });
  const reg = () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    const up = () => { if (!document.hidden) r.update().catch(() => {}); };
    document.addEventListener('visibilitychange', up); up();
  }).catch(() => {});
  if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg);
})();
