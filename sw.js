/* Service worker của My Fitness Trainer.
   Đổi VERSION mỗi khi file app đổi để điện thoại tải bản mới. */
const VERSION = 'v17';
const APP = 'mft-app-' + VERSION;
const FONTS = 'mft-fonts-v1';
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/theme.js',
  'js/app.js',
  'js/zoom.js',
  'js/pwa.js',
  // module của builder khác — thiếu file thì bỏ qua, không làm hỏng install
  'js/log.js',
  'js/alts.js',
  'js/swap.js',
  'js/en.js',
  'js/backup.js',
  'js/pose3d/eq.js', 'js/pose3d/push.js', 'js/pose3d/pull.js', 'js/pose3d/legs.js', 'js/fig3d.js',
  'vendor/three/three.module.min.js',
  // mô hình giải phẫu cho hình 3D (BodyParts3D, CC BY 4.0) — tuỳ chọn, lỗi thì hình 3D dùng người khối
  'vendor/anat/body.json',
  'vendor/anat/body.bin',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon-180.png',
];
// file vendor/ (thư viện 3D…) được cache khi dùng lần đầu nhờ cache-first bên dưới;
// có thể liệt kê thêm vào ASSETS để có sẵn offline ngay từ lần cài.

self.addEventListener('install', e => {
  // file lõi phải tải đủ, thiếu một file thì install thất bại và bản cũ vẫn giữ nguyên;
  // file tuỳ chọn (icon, thư viện 3D) lỗi thì bỏ qua.
  const CORE = ['./', 'index.html', 'css/app.css', 'js/theme.js', 'js/app.js', 'js/zoom.js', 'js/pwa.js', 'js/log.js', 'js/alts.js', 'js/swap.js', 'js/en.js', 'js/backup.js', 'manifest.webmanifest'];
  e.waitUntil(caches.open(APP).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))
    .then(() => Promise.all(ASSETS.filter(u => !CORE.includes(u)).map(u =>
      c.add(new Request(u, { cache: 'reload' })).catch(() => null)))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(
    ks.filter(k => k.startsWith('mft-') && k !== APP && k !== FONTS).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});

const isFont = u => u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (isFont(url)) { e.respondWith(fontSWR(e, req)); return; }
  if (url.origin !== self.location.origin) return;
  e.respondWith(appFirst(req));
});

// cache-first cho file app; trang (navigate) bỏ qua ?query và dự phòng index.html khi offline
async function appFirst(req) {
  const c = await caches.open(APP);
  const nav = req.mode === 'navigate';
  const hit = await c.match(req, { ignoreSearch: nav }) || (nav ? await c.match('index.html') : null);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res && res.ok && res.type === 'basic') c.put(req, res.clone()).catch(() => {});
    return res;
  } catch (err) {
    if (nav) { const idx = await c.match('./'); if (idx) return idx; }
    return new Response('', { status: 503, statusText: 'Offline' });
  }
}

// stale-while-revalidate cho font Google; offline mà chưa có thì để trình duyệt dùng font hệ thống
async function fontSWR(e, req) {
  const c = await caches.open(FONTS);
  const hit = await c.match(req);
  const net = fetch(req).then(res => {
    if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()).catch(() => {});
    return res;
  }).catch(() => null);
  if (hit) { e.waitUntil(net); return hit; }
  const res = await net;
  return res || new Response('', { status: 503, statusText: 'Offline' });
}
