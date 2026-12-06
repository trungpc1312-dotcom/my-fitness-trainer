/* Đăng ký service worker (không đăng ký ở chế độ ?test). */
(function () {
  if (!('serviceWorker' in navigator) || /[?&]test\b/.test(location.search)) return;
  const reg = () => navigator.serviceWorker.register('sw.js').catch(() => {});
  if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg);
})();
