/* Đắp khối cơ cho thân hình cân đối (mục M1).
   Da bọc sát lớp cơ BodyParts3D cho tay chân mảnh (bắp tay 29 cm, đùi 45 cm). Bước này dời da ra ngoài theo pháp tuyến đã làm mượt,
   lượng dời = tổng các "múi" đặt đúng chỗ bụng cơ (toạ độ theo chi: t dọc xương 0–1, góc quanh xương: 0 = trước, +90° = ngoài, −90° = trong),
   về 0 ở khớp, bàn tay, bàn chân, mặt. Vì lượng dời trơn nên rãnh cơ có sẵn trên da vẫn còn.
   Toạ độ: mét, Y lên, Z ra trước. */
import { smoothField } from './skin.mjs';

const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const g = (x, s) => Math.exp(-x * x / (2 * s * s));
const D = Math.PI / 180;
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
/* nội suy trơn qua các mốc [t, giá trị mm] */
const curve = (K, t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * ss(K[i - 1][0], K[i][0], t); return K[K.length - 1][1]; };

/* base: đắp đều (mm) theo t; lobes: [t, σt, góc°, σgóc°, mm]; inner: hệ số ở mặt trong (hướng vào thân / đùi kia) */
export const LIMBS = {
  ua: { a: 'sh', b: 'el', base: [[-.1, 0], [.25, 5], [.45, 9.5], [.68, 8], [.94, 0]], inner: .75, lobes: [
    [.6, .15, -8, 42, 8],      /* nhị đầu */
    [.36, .15, 140, 38, 8.5],  /* tam đầu – đầu ngoài */
    [.46, .17, -150, 38, 8],   /* tam đầu – đầu dài */
    [.74, .1, 80, 32, 3.5],    /* cơ cánh tay */
    [.13, .17, 88, 48, 10.5],    /* delta giữa */
    [.14, .15, 25, 32, 5],     /* delta trước */
    [.14, .15, 150, 34, 6],    /* delta sau */
  ] },
  fa: { a: 'el', b: 'wr', base: [[.02, 0], [.22, 3], [.45, 2.6], [.7, 1], [.88, 0]], inner: .8, lobes: [
    [.2, .13, 65, 40, 4],      /* cánh tay quay */
    [.27, .13, -70, 45, 3.5],  /* nhóm gấp */
    [.3, .14, 160, 40, 2.5],   /* nhóm duỗi */
  ] },
  th: { a: 'hip', b: 'kn', base: [[-.05, 4], [.12, 13], [.3, 20], [.5, 9], [.75, 4], [.93, 0]], inner: .5, lobes: [
    [.46, .18, 72, 42, 7.5],      /* vastus lateralis */
    [.42, .18, 5, 30, 6],      /* rectus femoris */
    [.8, .075, -42, 26, 7],    /* giọt nước (vastus medialis) */
    [.78, .07, 48, 24, 3],     /* vastus lateralis, đầu dưới */
    [.48, .2, 178, 45, 9],     /* đùi sau */
    [.18, .14, -90, 40, 5],    /* cơ khép */
  ] },
  sn: { a: 'kn', b: 'an', base: [[.02, 0], [.2, 3], [.45, 3], [.7, .8], [.86, 0]], inner: .85, lobes: [
    [.29, .1, -140, 36, 6],    /* bụng chân trong (thấp hơn) */
    [.235, .095, 142, 34, 5.5],/* bụng chân ngoài */
    [.44, .1, 180, 60, 2.5],   /* cơ dép */
    [.28, .13, 40, 30, 2.5],   /* chày trước */
  ] },
};
/* múi trên thân: [x, y, z, bán kính x, y, z, mm] (đối xứng hai bên) */
export const TORSO = [
  [.083, .88, -.13, .052, .06, .05, 21], /* mông lớn */
  [.155, .91, -.04, .045, .06, .08, 13],  /* hông ngoài – mông nhỡ */
  [.12, .95, .05, .05, .05, .05, 4],      /* bụng dưới, trước hông */
  [.05, 1.05, -.1, .05, .1, .05, 8],      /* cơ dựng sống */
  [.13, 1.07, -.01, .05, .085, .09, 14],  /* cơ chéo */
  [.05, 1.06, .09, .07, .1, .05, 5],      /* bụng */
  [.15, 1.21, -.05, .05, .08, .08, 17],   /* cơ xô */
  [.08, 1.25, -.11, .07, .09, .05, 14.5],   /* lưng trên */
  [.085, 1.275, .09, .06, .055, .05, 15],     /* ngực lớn */
  [.12, 1.17, .06, .05, .06, .05, 5],     /* răng cưa, sườn trước */
  [.055, 1.455, -.045, .05, .03, .05, 7], /* cơ thang trên */
  [.115, 1.43, -.04, .05, .03, .05, 7],    /* cơ thang – mỏm vai */
  [.0, 1.49, -.02, .08, .02, .08, -1],     /* cổ */
];

export function bulk({ pos, nrm, A, J, arm, leg, wsh }) {
  const nv = pos.length / 3, N = Float32Array.from(nrm), d = new Float32Array(nv);
  smoothField(N, 3, A, 8, .5);
  for (let i = 0; i < nv; i++) {
    const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], s = p[0] >= 0 ? 0 : 1, sx = s ? -1 : 1;
    const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let c = 0; c < 3; c++) N[i * 3 + c] /= l;
    const limb = k => {
      const L = LIMBS[k], a = J[L.a][s], b = J[L.b][s], ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
      const t = ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / L2;
      const lat = (p[0] - a[0] - ab[0] * t) * sx, fr = p[2] - a[2] - ab[2] * t, th = Math.atan2(lat, fr);
      let v = curve(L.base, t); for (const [t0, st, a0, sa, m] of L.lobes) v += m * g(t - t0, st) * g(wrap(th - a0 * D), sa * D);
      if (k === 'ua') v *= .55 + .45 * ss(-.2, -.02, t); /* đỉnh vai: không gồ cao hơn cơ thang */
      /* phần chung của múi không được lấn qua khớp */
      const K = L.base, end = K[K.length - 1][0]; v *= 1 - ss(end - .1, end + .04, t);
      return v * (1 - (1 - L.inner) * ss(.1, .8, -N[i * 3] * sx));
    };
    let v = 0;
    if (arm[i] > .01) v += arm[i] * (p[1] > J.el[s][1] ? limb('ua') : limb('fa'));
    if (leg[i] > .01 && p[1] < .95) v += leg[i] * (p[1] > J.kn[s][1] ? limb('th') : limb('sn'));
    const ta = 1 - arm[i];
    for (const [x, y, z, rx, ry, rz, m] of TORSO) v += ta * m * g(Math.abs(p[0]) - x, rx) * g(p[1] - y, ry) * g(p[2] - z, rz);
    /* đáy quần, đường giữa: giữ phẳng */
    v *= 1 - (1 - ss(.035, .06, Math.abs(p[0]))) * ss(.72, .76, p[1]) * (1 - ss(.88, .93, p[1])) * ss(-.09, -.04, p[2]);
    d[i] = v / 1000;
  }
  /* mặt, đầu giữ nguyên */
  for (let i = 0; i < nv; i++) d[i] *= 1 - ss(1.495, 1.525, pos[i * 3 + 1]);
  smoothField(d, 1, A, 6, .5);
  for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) pos[i * 3 + c] += N[i * 3 + c] * d[i];
  return d;
}
