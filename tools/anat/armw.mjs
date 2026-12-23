/* Trọng số vai – nách – cổ trên da (mục M3): thân/tay tách theo mặt rạch nách, làm mượt quanh vòm nách, mặt sau vai, cổ;
   phần cánh tay trên chia theo mức xoắn (uaA → uaB → ua). Sửa W tại chỗ. */
import { BONES } from './rig.mjs';
import { AX } from './axilla.mjs';
import { smoothField } from './skin.mjs';
const NB = BONES.length, bi = n => BONES.indexOf(n);
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const OPT = {
  /* vùng làm mượt: [lệch x, y, z so với khớp vai, bán kính (m), tỉ lệ y, lượt] */
  zones: [[0, -.06, 0, .17, .9, 40]],
  /* vùng khuếch tán "độ theo tay" (dải chuyển càng rộng da càng ít giãn) */
  arm: [.37, .62, .27],
  body: [.085, .145, 1.15, 1.245],
  dk: .3, /* phần khối delta giữ theo xương "delt" (phình khi giơ tay), còn lại theo chuỗi */
  az: [[0, -.08, 0, .21, .7, 4000], [0, -.11, -.01, .135, 1, 2000, 1]],
};
export function armWeights({ W, pos, A, TAG, ISLAT, J, opt = OPT }) {
  const nv = pos.length / 3, armB = BONES.map((b, j) => /^(ua|shH|delt|elH)/.test(b) ? j : -1).filter(j => j >= 0);
  for (let i = 0; i < nv; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], s = x >= 0 ? 0 : 1, cl = bi(s ? 'clavR' : 'clavL');
    /* sườn, hông, cơ xô phía dưới: chỉ theo thân; quanh nách: theo nhãn tay/thân */
    const body = Math.max((1 - ss(1.19, 1.245, y)) * (1 - ss(.148, .158, Math.abs(x))) * ss(.8, .85, y), ISLAT[i] ? 1 - ss(1.21, 1.27, y) : 0);
    const tagged = TAG[i] >= 0 && y < AX.top + .03, f = tagged ? 1 - ss(AX.top, AX.top + .03, y) : body, want = tagged ? TAG[i] : 0; if (f <= 0) continue;
    let A0 = 0; for (const j of armB) A0 += W[i * NB + j]; const T0 = W[i * NB] + W[i * NB + cl], tot = A0 + T0; if (tot <= 0) continue;
    const wA = A0 + (tot * want - A0) * f, wT = tot - wA;
    if (A0 > 1e-6) for (const j of armB) W[i * NB + j] *= wA / A0; else W[i * NB + bi(s ? 'uaR' : 'uaL')] = wA;
    if (T0 > 1e-6) { W[i * NB] *= wT / T0; W[i * NB + cl] *= wT / T0; } else W[i * NB] = wT;
  }
  smoothField(W, NB, A, 3, .5);
  for (const [dx, dy, dz, r, ky, it] of opt.zones) {
    const m = new Float32Array(nv);
    for (let i = 0; i < nv; i++) { const s = pos[i * 3] >= 0 ? 0 : 1, c = J.sh[s]; m[i] = 1 - ss(r * .5, r, Math.hypot(pos[i * 3] - c[0] - (s ? -dx : dx), (pos[i * 3 + 1] - c[1] - dy) * ky, pos[i * 3 + 2] - c[2] - dz)); }
    smoothField(W, NB, A, it, .5, m);
  }
  /* cổ (nối đầu dựng lại với thân): trọng số đầu–cổ–thân chuyển đều trên cả dải cổ */
  smoothField(W, NB, A, 90, .5, Float32Array.from({ length: nv }, (_, i) => { const y = pos[i * 3 + 1], z = pos[i * 3 + 2]; return ss(1.42, 1.46, y) * (1 - ss(1.56 + .03 * ss(0, -.06, z), 1.61, y)); }));
  /* mỗi đỉnh quanh vai có một "độ theo tay" a (0 = đai vai, 1 = cánh tay) biến thiên trơn; a chia lên chuỗi xương góc trung gian
     (đai vai → shA 1/4 → shH 1/2 → shC 3/4 → cánh tay). Phần theo khối delta (delt) giữ riêng. */
  const a = new Float32Array(nv), B2 = [0, 1].map(s => { const S = s ? 'R' : 'L'; return Object.fromEntries(['clav', 'shA', 'shH', 'shC', 'delt', 'ua', 'uaA', 'uaB'].map(k => [k, bi(k + S)])); });
  for (let i = 0; i < nv; i++) { const b = B2[pos[i * 3] >= 0 ? 0 : 1], g0 = W[i * NB + b.shH], g = k => W[i * NB + b[k]], T = W[i * NB] + g('clav'), dl = g('delt') * (1 - opt.dk), tot = T + g0 + g('ua') + dl; W[i * NB + b.delt] -= dl; W[i * NB + b.shH] += dl; /* phần delta chuyển vào chuỗi */
    a[i] = tot > 1e-6 ? (.5 * g0 + g('ua') + .75 * dl) / tot : g('delt') > 0 ? .75 : 0; }
  const a0 = a.slice();
  for (const [dx, dy, dz, r, ky, it, free] of opt.az || []) {
    const m = new Float32Array(nv);
    for (let i = 0; i < nv; i++) { const s = pos[i * 3] >= 0 ? 0 : 1, c = J.sh[s]; m[i] = 1 - ss(r * .6, r, Math.hypot(pos[i * 3] - c[0] - (s ? -dx : dx), (pos[i * 3 + 1] - c[1] - dy) * ky, pos[i * 3 + 2] - c[2] - dz));
      /* cánh tay từ dưới gốc delta trở xuống cứng theo xương (không mềm như ống nước) */
      const e = J.el[s]; let n = 0, d = 0; for (let k = 0; k < 3; k++) { n += (pos[i * 3 + k] - c[k]) * (e[k] - c[k]); d += (e[k] - c[k]) ** 2; } 
      /* mặt trong (phía nách) cần dải chuyển dài hơn mặt ngoài */
      const t = n / d, rx = (pos[i * 3] - c[0] - (e[0] - c[0]) * t) * (s ? -1 : 1), rz = pos[i * 3 + 2] - c[2] - (e[2] - c[2]) * t, inn = opt.arm[2] * ss(-.6, .8, -rx / (Math.hypot(rx, rz) || 1));
      /* phía thân: chỉ da quanh nách, bờ ngoài ngực và cơ xô trượt theo tay; giữa ngực, sườn dưới đứng yên (lồng ngực không phồng) */
      const B = opt.body; if (a0[i] < .5) m[i] *= ss(B[0], B[1], Math.abs(pos[i * 3])) * ss(B[2], B[3], pos[i * 3 + 1]);
      m[i] *= a0[i] < .5 || free ? 1 : 1 - ss(opt.arm[0] + inn, opt.arm[1] + inn, t); }
    smoothField(a, 1, A, it, .5, m);
  }
  for (let i = 0; i < nv; i++) {
    const s = pos[i * 3] >= 0 ? 0 : 1, b = B2[s], o = i * NB, T0 = W[o], C0 = W[o + b.clav], tot = T0 + C0 + W[o + b.shH] + W[o + b.ua]; if (tot < 1e-6) continue;
    const v = Math.max(0, Math.min(1, a[i])) * 4, e = Math.floor(Math.min(3.9999, v)), fr = v - e, w = [0, 0, 0, 0, 0]; w[e] = tot * (1 - fr); w[e + 1] = tot * fr;
    const cr = T0 + C0 > 1e-6 ? C0 / (T0 + C0) : 1; W[o] = w[0] * (1 - cr); W[o + b.clav] = w[0] * cr; W[o + b.shA] = w[1]; W[o + b.shH] = w[2]; W[o + b.shC] = w[3];
    /* gốc delta gần như không xoắn theo xương cánh tay, từ giữa cánh tay trở xuống xoay đủ */
    const p = J.sh[s], q = J.el[s]; let n = 0, d = 0; for (let k = 0; k < 3; k++) { n += (pos[i * 3 + k] - p[k]) * (q[k] - p[k]); d += (q[k] - p[k]) ** 2; }
    const t = Math.max(0, Math.min(2, (n / d - .05) / .32));
    W[o + b.ua] = w[4] * Math.max(0, t - 1); W[o + b.uaA] = w[4] * Math.max(0, 1 - t); W[o + b.uaB] = w[4] * (t < 1 ? t : 2 - t);
  }
}
