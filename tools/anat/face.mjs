/* Khuôn mặt + tóc dựng mới (mục G3). Không dùng bề mặt mặt thô của BodyParts3D làm bề mặt cuối:
   lưới da đầu được chia mịn (~1,5 mm), làm trơn thành "đầu gốc", rồi mỗi đỉnh được đẩy dọc pháp tuyến tới mặt
   F = 0 của một trường khoảng cách có dấu (SDF) điêu khắc: gờ mày, hốc mắt + mí trên/dưới, sống mũi, cánh mũi,
   gò má, hàm vuông, cằm, môi. Lưới da giữ nguyên tô-pô nên nối liền với cổ/thân (không có đường nối).
   Toạ độ: mét, Y lên, Z ra trước, +X là bên trái người. */
import { adjacency, smoothField, taubin, normals, TriGrid, cutMesh, weld, boundary, fillHoles } from './skin.mjs';

const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const len = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

/* ---------- chia mịn có chọn lọc (không nứt): cạnh thoả pred được chia, tam giác tách 2/3/4 ---------- */
export function refineEdges(pos, idx, pred) {
  const P = Array.from(pos), mid = new Map(), out = [];
  const key = (a, b) => a < b ? a * 4194304 + b : b * 4194304 + a;
  const m = (a, b) => {
    const k = key(a, b); let v = mid.get(k);
    if (v === undefined) {
      if (!pred([P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]])) { mid.set(k, -1); return -1; }
      v = P.length / 3; for (let c = 0; c < 3; c++) P.push((P[a * 3 + c] + P[b * 3 + c]) / 2); mid.set(k, v);
    }
    return v;
  };
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t], idx[t + 1], idx[t + 2]], e = [m(v[0], v[1]), m(v[1], v[2]), m(v[2], v[0])], n = e.filter(x => x >= 0).length;
    if (n === 0) out.push(...v);
    else if (n === 3) out.push(v[0], e[0], e[2], e[0], v[1], e[1], e[2], e[1], v[2], e[0], e[1], e[2]);
    else if (n === 1) { const k = e.findIndex(x => x >= 0), a = v[k], b = v[(k + 1) % 3], c = v[(k + 2) % 3], ab = e[k]; out.push(a, ab, c, ab, b, c); }
    else { /* 2 cạnh: cạnh không chia là k */
      const k = e.findIndex(x => x < 0), a = v[k], b = v[(k + 1) % 3], c = v[(k + 2) % 3], bc = e[(k + 1) % 3], ca = e[(k + 2) % 3];
      out.push(a, b, ca, b, bc, ca, ca, bc, c);
    }
  }
  return { pos: Float32Array.from(P), idx: Uint32Array.from(out) };
}

/* ---------- các khối SDF ---------- */
const sdEll = (p, c, r) => { /* ellipsoid xấp xỉ (Inigo Quilez) */
  const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2];
  const k0 = len(x, y, z), k1 = len(x / r[0], y / r[1], z / r[2]);
  return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(...r);
};
const sdCap = (p, a, b, ra, rb = ra) => { /* đoạn thẳng có bán kính thay đổi */
  const pa = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], ba = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const h = Math.max(0, Math.min(1, (pa[0] * ba[0] + pa[1] * ba[1] + pa[2] * ba[2]) / (ba[0] ** 2 + ba[1] ** 2 + ba[2] ** 2)));
  return len(pa[0] - ba[0] * h, pa[1] - ba[1] * h, pa[2] - ba[2] * h) - (ra + (rb - ra) * h);
};
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);

/* thông số khuôn mặt (người nam trẻ, đường nét rõ) — gốc toạ độ theo mắt của mô hình */
export function faceModel(eyes, mouth = null) {
  const [eL, eR] = eyes; /* tâm nhãn cầu trái (+x), phải */
  const ey = (eL.c[1] + eR.c[1]) / 2, ex = (eL.c[0] - eR.c[0]) / 2, ez = (eL.c[2] + eR.c[2]) / 2, er = eL.r;
  const fz = ez + er; /* mặt trước nhãn cầu */
  const M = { ey, ex, ez, er, fz };
  /* môi: tâm đường miệng, vòng cung lùi về khoé */
  const mouthY = mouth ? mouth.y : ey - 0.0615, mouthZ = mouth ? mouth.z : fz + 0.0255;
  const lipZ = x => mouthZ - 22 * x * x;
  M.mouthY = mouthY; M.lipZ = lipZ;
  const sides = [1, -1];
  M.F = p => {
    const [x, y, z] = p, ax = Math.abs(x), q = [ax, y, z];
    /* gờ mày nhẹ, nối qua gốc mũi */
    let d = sdEll(q, [ex * 0.95, ey + 0.0165, fz + 0.0045], [0.023, 0.0065, 0.009]);
    d = smin(d, sdEll(q, [0, ey + 0.012, fz + 0.008], [0.011, 0.008, 0.008]), 0.008);
    /* sống mũi thẳng */
    d = smin(d, sdCap(q, [0, ey + 0.002, fz + 0.0105], [0, ey - 0.03, fz + 0.033], 0.0045, 0.0065), 0.008);
    /* đầu mũi + cánh mũi */
    d = smin(d, sdEll(q, [0, ey - 0.032, fz + 0.0325], [0.0098, 0.0082, 0.0088]), 0.007);
    d = smin(d, sdEll(q, [0.0105, ey - 0.0365, fz + 0.022], [0.0058, 0.0058, 0.0065]), 0.005);
    /* môi tự nhiên (mỏng) */
    d = smin(d, sdCap(q, [0, mouthY + 0.0038, lipZ(0) - 0.0055], [0.017, mouthY + 0.001, lipZ(0.017) - 0.008], 0.003, 0.0013), 0.003);
    d = smin(d, sdCap(q, [0, mouthY - 0.0042, lipZ(0) - 0.0065], [0.015, mouthY - 0.0016, lipZ(0.015) - 0.0085], 0.0036, 0.0014), 0.003);
    /* cằm vuông + đường hàm */
    d = smin(d, sdEll(q, [0, ey - 0.1, fz + 0.002], [0.019, 0.01, 0.009]), 0.01);
    d = smin(d, sdCap(q, [0.045, ey - 0.09, fz - 0.066], [0.02, ey - 0.102, fz - 0.008], 0.002, 0.003), 0.012);
    /* gò má nhẹ */
    d = smin(d, sdEll(q, [ex + 0.01, ey - 0.019, fz - 0.016], [0.016, 0.01, 0.012]), 0.012);
    /* mí mắt: vỏ ôm nhãn cầu */
    return d;
  };
  /* mí mắt: vỏ ôm nhãn cầu (thêm sau khi khoét hốc mắt) */
  M.L = p => { const [x, y, z] = p; let d = 1e9; for (const e of [eL, eR]) d = Math.min(d, len(x - e.c[0], y - e.c[1], z - e.c[2]) - (er + 0.0017)); return d; };
  /* phần lõm: hốc mắt (nông, dưới gờ mày), khe miệng, lỗ mũi, nếp mí, rãnh nhân trung, má hóp nhẹ */
  M.G = p => {
    const [x, y, z] = p, ax = Math.abs(x), q = [ax, y, z];
    let g = sdEll(q, [ex, ey + 0.0015, fz + 0.01], [0.0175, 0.0115, 0.0095]);
    return g;
  };
  /* khe mắt hình hạnh nhân (mở ra phía trước nhãn cầu); K9: mí trên che ~2 mm mống mắt, mí dưới chạm mép dưới → nhìn tập trung */
  const EO = { w: 0.0128, dx: 0.0004, dy: 0.0002, top: 0.0048, bot: 0.0056, tilt: 0.1, ...(M.eo || {}) };
  M.eyes = eyes;
  M.lid = dx => { const u = Math.max(-1, Math.min(1, (dx + EO.dx) / EO.w)); return EO.dy + EO.top * Math.cos(u * Math.PI / 2) ** 0.8 * (1 + EO.tilt * u); };
  M.O = p => {
    const [x, y, z] = p; let o = 1e9;
    for (const e of [eL, eR]) {
      const dx = (x - e.c[0]) * Math.sign(e.c[0]), dy = y - e.iris[1] - EO.dy;
      const w = EO.w, u = Math.max(-1, Math.min(1, (dx + EO.dx) / w));
      const top = EO.top * Math.cos(u * Math.PI / 2) ** 0.8 * (1 + EO.tilt * u), bot = -EO.bot * Math.cos(u * Math.PI / 2) ** 0.9 * (1 - 0.15 * u);
      const inXY = Math.max(dy - top, bot - dy, Math.abs(dx + 0.0005) - w);
      o = Math.min(o, Math.max(inXY, e.c[2] + 0.003 - z));
    }
    return o;
  };
  /* rãnh nhỏ: khe miệng, nếp mí trên, lỗ mũi */
  M.groove = p => {
    const [x, y, z] = p, ax = Math.abs(x);
    let g = 1e9;
    if (ax < 0.024 && z > lipZ(ax) - 0.01) g = Math.min(g, Math.max(Math.abs(y - mouthY) - 0.0006 * (1 - ax / 0.024), ax - 0.0225));
    return g;
  };
  M.total = p => {
    let f = 1e9; /* f: khoảng cách tới phần lồi */
    return f;
  };
  return M;
}

/* bóng mềm: độ lõm so với bề mặt làm trơn (hốc mắt, dưới mũi, dưới môi, dưới hàm) */
export function cavityAO(S, A, mask, scale = 0.009, its = 40) {
  const nv = S.pos.length / 3, Sm = S.pos.slice();
  smoothField(Sm, 3, A, its, .5, null);
  const N = normals(S.pos, S.idx), ao = new Float32Array(nv);
  for (let i = 0; i < nv; i++) {
    if (!mask[i]) continue;
    const d = (Sm[i * 3] - S.pos[i * 3]) * N[i * 3] + (Sm[i * 3 + 1] - S.pos[i * 3 + 1]) * N[i * 3 + 1] + (Sm[i * 3 + 2] - S.pos[i * 3 + 2]) * N[i * 3 + 2];
    ao[i] = Math.max(0, Math.min(1, d / scale)) * mask[i];
  }
  smoothField(ao, 1, A, 3, .5);
  return ao;
}

/* tóc ngắn: khối liền bọc sọ, dày trên đỉnh, mái vuốt nhẹ lên, hai bên tông ngắn; rãnh nhẹ theo hướng chải */
export function hairline(M) {
  const hc = [0, M.ey + 0.02, M.ez - 0.085];
  return p => { /* > 0: trong vùng tóc */
    const az = Math.atan2(p[0], p[2] - hc[2]), a = Math.abs(az);
    /* chân tóc: trán giữa hơi thấp, hõm thái dương, tóc mai trước tai, vòng trên tai, xuống gáy */
    const T = [[0, .068], [.35, .071], [.62, .073], [.82, .05], [.95, .02], [1.04, -.012], [1.17, -.014], [1.26, .026], [1.55, .03], [1.75, .004], [2.0, -.034], [2.7, -.052], [Math.PI, -.056]].map(([a, y]) => [a, M.ey + y]);
    let yl = T[T.length - 1][1];
    for (let k = 1; k < T.length; k++) if (a <= T[k][0]) { const s = (a - T[k - 1][0]) / (T[k][0] - T[k - 1][0]); yl = T[k - 1][1] + (T[k][1] - T[k - 1][1]) * (s * s * (3 - 2 * s)); break; }
    return p[1] - yl;
  };
}

/* hướng chải tóc: toả từ xoáy đỉnh. v = độ dài cung từ xoáy (m), a = toạ độ ngang dòng chải (m, theo góc phương vị) */
export function hairFlow(M) {
  const H = [0, M.ey + 0.02, M.ez - 0.085], C = [0, M.ey + 0.1, M.ez - 0.075];
  let c = [C[0] - H[0], C[1] - H[1], C[2] - H[2]]; const lc = len(...c); c = c.map(v => v / lc);
  const e1 = [1, 0, 0], e2 = [c[1] * e1[2] - c[2] * e1[1], c[2] * e1[0] - c[0] * e1[2], c[0] * e1[1] - c[1] * e1[0]];
  return p => {
    const r = [p[0] - H[0], p[1] - H[1], p[2] - H[2]], lr = len(...r) || 1, d = (r[0] * c[0] + r[1] * c[1] + r[2] * c[2]) / lr;
    const ang = Math.acos(Math.max(-1, Math.min(1, d))), az = Math.atan2((r[0] * e1[0] + r[1] * e1[1] + r[2] * e1[2]), -(r[0] * e2[0] + r[1] * e2[1] + r[2] * e2[2]));
    return { v: ang * 0.1, a: az * 0.06 };
  };
}

/* ---------- lưới mặt trung gian: "surface nets" trên lưới đều ---------- */
export function surfaceNets(V, nx, ny, nz, o, h) {
  const id = (i, j, k) => (k * ny + j) * nx + i;
  const cell = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1), pos = [];
  const cid = (i, j, k) => (k * (ny - 1) + j) * (nx - 1) + i;
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const f = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let neg = 0; for (let c = 0; c < 8; c++) { f[c] = V[id(i + C[c][0], j + C[c][1], k + C[c][2])]; if (f[c] < 0) neg++; }
    if (neg === 0 || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) { if ((f[a] < 0) === (f[b] < 0)) continue; const t = f[a] / (f[a] - f[b]); sx += C[a][0] + (C[b][0] - C[a][0]) * t; sy += C[a][1] + (C[b][1] - C[a][1]) * t; sz += C[a][2] + (C[b][2] - C[a][2]) * t; n++; }
    cell[cid(i, j, k)] = pos.length / 3; pos.push(o[0] + (i + sx / n) * h, o[1] + (j + sy / n) * h, o[2] + (k + sz / n) * h);
  }
  const idx = [];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v0 = V[id(i, j, k)];
    if (i < nx - 1) { const v1 = V[id(i + 1, j, k)]; if ((v0 < 0) !== (v1 < 0)) quad(cell[cid(i, j - 1, k - 1)], cell[cid(i, j, k - 1)], cell[cid(i, j, k)], cell[cid(i, j - 1, k)], v0 < 0); }
    if (j < ny - 1) { const v1 = V[id(i, j + 1, k)]; if ((v0 < 0) !== (v1 < 0)) quad(cell[cid(i - 1, j, k - 1)], cell[cid(i - 1, j, k)], cell[cid(i, j, k)], cell[cid(i, j, k - 1)], v0 < 0); }
    if (k < nz - 1) { const v1 = V[id(i, j, k + 1)]; if ((v0 < 0) !== (v1 < 0)) quad(cell[cid(i - 1, j - 1, k)], cell[cid(i, j - 1, k)], cell[cid(i, j, k)], cell[cid(i - 1, j, k)], v0 < 0); }
  }
  return { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) };
}

/* khoảng cách có dấu tới lưới (dải hẹp) trên lưới đều; ngoài dải: dấu theo loang từ biên miền */
export function meshSDF(mesh, nx, ny, nz, o, h, band, plugs = [], seedTop = true) {
  const G = new TriGrid([mesh], 0.01), V = new Float32Array(nx * ny * nz).fill(NaN);
  const id = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = o[0] + i * h, y = o[1] + j * h, z = o[2] + k * h, c = G.cell;
    const cx = Math.floor(x / c), cy = Math.floor(y / c), cz = Math.floor(z / c); let near = false;
    for (let a = -1; a <= 1 && !near; a++) for (let b = -1; b <= 1 && !near; b++) for (let d = -1; d <= 1; d++) if (G.cells.has((cx + a + 512) * 1048576 + (cy + b + 512) * 1024 + (cz + d + 512))) { near = true; break; }
    if (!near) continue;
    const q = G.query(x, y, z, () => true, 1); if (!q || q.d > band) continue;
    /* dấu theo pháp tuyến nội suy tại điểm gần nhất */
    const t = q.t; let nn = [0, 0, 0]; for (let e = 0; e < 3; e++) { const v = G.vid[t * 3 + e]; for (let cc = 0; cc < 3; cc++) nn[cc] += mesh.nrm[v * 3 + cc] * q.b[e]; }
    const sg = (x - q.p[0]) * nn[0] + (y - q.p[1]) * nn[1] + (z - q.p[2]) * nn[2] >= 0 ? 1 : -1;
    V[id(i, j, k)] = sg * q.d;
  }
  /* nút bịt lỗ (hốc mắt, miệng, mũi của da gốc): đánh dấu trong trước khi loang */
  for (const [c, r] of plugs) {
    const i0 = Math.max(0, Math.floor((c[0] - r - o[0]) / h)), i1 = Math.min(nx - 1, Math.ceil((c[0] + r - o[0]) / h));
    const j0 = Math.max(0, Math.floor((c[1] - r - o[1]) / h)), j1 = Math.min(ny - 1, Math.ceil((c[1] + r - o[1]) / h));
    const k0 = Math.max(0, Math.floor((c[2] - r - o[2]) / h)), k1 = Math.min(nz - 1, Math.ceil((c[2] + r - o[2]) / h));
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = len(o[0] + i * h - c[0], o[1] + j * h - c[1], o[2] + k * h - c[2]) - r, n = id(i, j, k);
      if (d < 0 && (Number.isNaN(V[n]) || V[n] > d)) V[n] = d;
    }
  }
  /* loang "ngoài" từ các mặt biên của miền (trừ đáy: cổ đi qua) qua ô chưa biết hoặc dương */
  const st = [];
  const push = n => { if (Number.isNaN(V[n])) { V[n] = band; st.push(n); } };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { push(id(0, j, k)); push(id(nx - 1, j, k)); }
  if (seedTop) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) push(id(i, ny - 1, k));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { push(id(i, j, 0)); push(id(i, j, nz - 1)); }
  while (st.length) {
    const n = st.pop(), i = n % nx, j = Math.floor(n / nx) % ny, k = Math.floor(n / nx / ny);
    if (i > 0) push(n - 1); if (i < nx - 1) push(n + 1); if (j > 0) push(n - nx); if (j < ny - 1) push(n + nx); if (k > 0) push(n - nx * ny); if (k < nz - 1) push(n + nx * ny);
  }
  for (let n = 0; n < V.length; n++) if (Number.isNaN(V[n])) V[n] = -band;
  return V;
}

/* nối hai vòng biên cùng nằm trên mặt phẳng y = yc (khoá kéo theo góc quanh tâm) */
function zipLoops(P, la, lb) {
  const cen = L => { const c = [0, 0]; for (const v of L) { c[0] += P[v * 3] / L.length; c[1] += P[v * 3 + 2] / L.length; } return c; };
  const c = cen(la), ang = v => Math.atan2(P[v * 3] - c[0], P[v * 3 + 2] - c[1]);
  const ord = L => { const a = L.map(v => [ang(v), v]).sort((x, y) => x[0] - y[0]); return a; };
  const A = ord(la), B = ord(lb), out = [];
  let i = 0, j = 0; const na = A.length, nb = B.length;
  while (i < na || j < nb) {
    const a0 = A[i % na], a1 = A[(i + 1) % na], b0 = B[j % nb], b1 = B[(j + 1) % nb];
    const ta = i < na ? A[(i + 1) % na][0] + (i + 1 >= na ? 2 * Math.PI : 0) : 1e9, tb = j < nb ? B[(j + 1) % nb][0] + (j + 1 >= nb ? 2 * Math.PI : 0) : 1e9;
    if (ta <= tb) { out.push(a0[1], a1[1], b0[1]); i++; } else { out.push(a0[1], b1[1], b0[1]); j++; }
  }
  return out;
}
const loopsOf = (pos, idx) => {
  const cnt = new Map();
  for (let t = 0; t < idx.length; t += 3) for (let q = 0; q < 3; q++) { const a = idx[t + q], b = idx[t + (q + 1) % 3], k = a < b ? a * 4194304 + b : b * 4194304 + a; cnt.set(k, (cnt.get(k) || 0) + 1); }
  const nb = new Map(); for (const [k, c] of cnt) if (c === 1) { const a = Math.floor(k / 4194304), b = k % 4194304; (nb.get(a) || nb.set(a, []).get(a)).push(b); (nb.get(b) || nb.set(b, []).get(b)).push(a); }
  const seen = new Set(), L = [];
  for (const s of nb.keys()) { if (seen.has(s)) continue; const st = [s], o = []; seen.add(s); while (st.length) { const v = st.pop(); o.push(v); for (const w of nb.get(v)) if (!seen.has(w)) { seen.add(w); st.push(w); } } L.push(o); }
  return L;
};
const orientOut = (m, c) => { /* hướng tam giác ra ngoài (so với tâm c) */
  const N = normals(m.pos, m.idx); let s = 0;
  for (let i = 0; i < m.pos.length / 3; i++) s += N[i * 3] * (m.pos[i * 3] - c[0]) + N[i * 3 + 1] * (m.pos[i * 3 + 1] - c[1]) + N[i * 3 + 2] * (m.pos[i * 3 + 2] - c[2]);
  if (s < 0) for (let t = 0; t < m.idx.length; t += 3) { const x = m.idx[t + 1]; m.idx[t + 1] = m.idx[t + 2]; m.idx[t + 2] = x; }
  return m;
};
export const keepBig = m => { /* bỏ mảnh vụn rời */
  const n = m.pos.length / 3, par = Int32Array.from({ length: n }, (_, i) => i), f = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (let t = 0; t < m.idx.length; t += 3) { par[f(m.idx[t])] = f(m.idx[t + 1]); par[f(m.idx[t + 1])] = f(m.idx[t + 2]); }
  const cnt = new Map(); for (let t = 0; t < m.idx.length; t += 3) { const r = f(m.idx[t]); cnt.set(r, (cnt.get(r) || 0) + 1); }
  let best = -1, bc = 0; for (const [r, c] of cnt) if (c > bc) { bc = c; best = r; }
  const o = []; for (let t = 0; t < m.idx.length; t += 3) if (f(m.idx[t]) === best) o.push(m.idx[t], m.idx[t + 1], m.idx[t + 2]);
  return { pos: m.pos, idx: Uint32Array.from(o) };
};

/* dựng lại đầu: SDF (đầu gốc làm trơn ∪ khối điêu khắc − lõm − khe mắt) → lưới → nối với da cổ tại y = yc */
export function rebuildHead(S, eyes, opt = {}) {
  const log = opt.log || (() => {}), h = opt.h || 0.0016, yc = opt.yc || 1.476, band = 0.02;
  const M = faceModel(eyes, opt.mouth);
  /* đầu gốc: phần da trên cổ, mặt được làm trơn mạnh (xoá nét mặt thô) */
  const keep = []; for (let t = 0; t < S.idx.length; t += 3) if (S.pos[S.idx[t] * 3 + 1] > yc - 0.04 || S.pos[S.idx[t + 1] * 3 + 1] > yc - 0.04) keep.push(S.idx[t], S.idx[t + 1], S.idx[t + 2]);
  const map = new Int32Array(S.pos.length / 3).fill(-1); let n = 0; for (const v of keep) if (map[v] < 0) map[v] = n++;
  let bp = new Float32Array(n * 3); for (let i = 0; i < map.length; i++) if (map[i] >= 0) bp.set(S.pos.subarray(i * 3, i * 3 + 3), map[i] * 3);
  let bi = Uint32Array.from(keep, v => map[v]);
  /* da gốc hở ở mắt, mũi, miệng: lấp kín (trừ mép cắt cổ) để trường khoảng cách đúng dấu */
  { const f = fillHoles(bp, bi, L => { let y = 0; for (const q of L) y += q[1] / L.length; return y > yc + 0.02; }); bp = f.pos; bi = f.idx; n = bp.length / 3; log('lấp lỗ mặt', f.filled); }
  const BA = adjacency(n, bi), bb = boundary(n, bi);
  const faceW = p => ss(M.ey - 0.125, M.ey - 0.095, p[1]) * (1 - ss(M.ey + 0.06, M.ey + 0.085, p[1])) * ss(M.ez - 0.08, M.ez - 0.045, p[2]) * (1 - ss(0.072, 0.09, Math.abs(p[0])));
  /* làm trơn toàn bộ đầu (trên cổ), mạnh ở vùng mặt; mép cắt giữ nguyên */
  const mask = Float32Array.from({ length: n }, (_, i) => bb[i] ? 0 : ss(yc + 0.005, yc + 0.03, bp[i * 3 + 1]) * (0.35 + 0.65 * faceW([bp[i * 3], bp[i * 3 + 1], bp[i * 3 + 2]])));
  /* K9: giữ nét mặt gốc (người thật), chỉ làm trơn nhẹ để xoá mặt phẳng gãy */
  taubin(bp, BA, opt.baseIts ?? 10, mask);
  /* da đầu dưới tóc: làm trơn mạnh (tóc bọc theo sọ trơn, không u cục) */
  { const hl0 = hairline(M); taubin(bp, BA, 80, Float32Array.from({ length: n }, (_, i) => bb[i] ? 0 : ss(-0.012, 0.004, hl0([bp[i * 3], bp[i * 3 + 1], bp[i * 3 + 2]])))); }
  const base = { pos: bp, idx: bi, nrm: normals(bp, bi) };
  /* miền lưới */
  /* lưới đối xứng qua x = 0 (để đối xứng hoá đầu: mặt cân đối) */
  const hx = Math.ceil(0.105 / h), nx = 2 * hx + 1, o = [-hx * h, yc - 0.012, M.ez - 0.2], ny = Math.ceil((1.775 - o[1]) / h) + 1, nz = Math.ceil(0.34 / h) + 1;
  const plugs = [...eyes.map(e => [[e.c[0], e.c[1], e.c[2] - 0.006], 0.022]), [[0, M.mouthY, M.lipZ(0) - 0.012], 0.014], [[0, M.ey - 0.04, M.fz + 0.016], 0.011]];
  const V0 = meshSDF(base, nx, ny, nz, o, h, band, plugs);
  /* làm mờ trường (xoá mặt phẳng gãy của lưới gốc thô) — hộp 5 ô, 2 lượt, theo 3 trục */
  { const T = new Float32Array(V0.length), R = opt.blurR ?? 1;
    for (let pass = 0; pass < (opt.blurN ?? 1); pass++) for (const [st, nn] of [[1, nx], [nx, ny], [nx * ny, nz]]) {
      for (let n = 0; n < V0.length; n++) {
        const c = Math.floor(n / st) % nn; let s2 = 0, k = 0;
        for (let d = -R; d <= R; d++) { const cc = c + d; if (cc < 0 || cc >= nn) continue; s2 += V0[n + d * st]; k++; }
        T[n] = s2 / k;
      }
      V0.set(T);
    } }
  /* K9: đối xứng hoá trái–phải (trung bình với ảnh gương), chuyển dần từ mép nối cổ */
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) {
    const ws = ss(yc + 0.004, yc + 0.03, o[1] + j * h); if (ws <= 0) continue;
    for (let i = 0; i < hx; i++) {
      const a = (k * ny + j) * nx + i, b = (k * ny + j) * nx + (nx - 1 - i), m = (V0[a] + V0[b]) / 2;
      V0[a] += (m - V0[a]) * ws; V0[b] += (m - V0[b]) * ws;
    }
  }
  log('SDF đầu gốc', nx + '×' + ny + '×' + nz);
  const V = new Float32Array(V0.length), VH = new Float32Array(V0.length), hl = hairline(M), flow = hairFlow(M);
  const field = (p, b) => {
    const w = ss(yc + 0.01, yc + 0.03, p[1]); /* khối điêu khắc tắt dần về phía mép nối cổ */
    let f = b;
    if (w > 0) {
      /* K9: mặt gốc + sửa biểu cảm: mí ôm nhãn cầu, khe mắt hơi nheo, môi khép (khe miệng mảnh), lỗ mũi */
      if (M.F2) f = M.F2(p, f);
      f = smax(f, -M.groove(p), 0.0012);
      f = smin(f, M.L(p), 0.003);
      f = Math.max(f, -M.O(p));
    }
    return f;
  };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const nI = (k * ny + j) * nx + i, p = [o[0] + i * h, o[1] + j * h, o[2] + k * h];
    V[nI] = field(p, V0[nI]);
    /* tóc (K10): vỏ ngoài đầu gốc, mỏng dần về chân tóc (không gờ cứng), dày trên đỉnh/trước; xếp lớp kiểu ngói theo hướng chải
       từ xoáy đỉnh (mỗi lớp dày dần rồi bậc xuống ở mép lớp) */
    const d = hl(p);
    if (d > -0.004) {
      /* hai bên cắt sát (1,5–4 mm), đỉnh dày hơn; mép mỏng dần sát da */
      const up = ss(M.ey + 0.01, M.ey + 0.07, p[1]), top = ss(M.ey + 0.05, M.ey + 0.1, p[1]), front = ss(M.ez - 0.1, M.ez - 0.02, p[2]);
      let th = 0.0014 + 0.0026 * up + 0.0045 * top + 0.003 * top * front;
      th *= ss(-0.001, 0.012, d); th = Math.max(th, 0.0004);
      VH[nI] = V0[nI] >= band - 1e-6 ? band : V0[nI] - th;
    } else VH[nI] = band;
  }
  /* hướng tam giác theo gradient của trường (ra phía dương = ngoài) */
  const orientGrad = (m, F) => {
    const at = (x, y, z) => { const i = Math.max(0, Math.min(nx - 1, Math.round((x - o[0]) / h))), j = Math.max(0, Math.min(ny - 1, Math.round((y - o[1]) / h))), k = Math.max(0, Math.min(nz - 1, Math.round((z - o[2]) / h))); return F[(k * ny + j) * nx + i]; };
    let fl = 0;
    for (let t = 0; t < m.idx.length; t += 3) {
      const A0 = m.idx[t] * 3, B0 = m.idx[t + 1] * 3, C0 = m.idx[t + 2] * 3, P = m.pos;
      const u = [P[B0] - P[A0], P[B0 + 1] - P[A0 + 1], P[B0 + 2] - P[A0 + 2]], v = [P[C0] - P[A0], P[C0 + 1] - P[A0 + 1], P[C0 + 2] - P[A0 + 2]];
      const g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...g) || 1;
      const c = [(P[A0] + P[B0] + P[C0]) / 3, (P[A0 + 1] + P[B0 + 1] + P[C0 + 1]) / 3, (P[A0 + 2] + P[B0 + 2] + P[C0 + 2]) / 3], e = 1.5 * h;
      const d = at(c[0] + g[0] / l * e, c[1] + g[1] / l * e, c[2] + g[2] / l * e) - at(c[0] - g[0] / l * e, c[1] - g[1] / l * e, c[2] - g[2] / l * e);
      if (d < 0) { const x = m.idx[t + 1]; m.idx[t + 1] = m.idx[t + 2]; m.idx[t + 2] = x; fl++; }
    }
    return fl;
  };
  let head = keepBig(surfaceNets(V, nx, ny, nz, o, h));
  log('đảo hướng tam giác đầu', orientGrad(head, V));
  if (opt.dump) opt.dump({ base, head });

  /* làm mượt (surface nets có bậc thang nhẹ) */
  { const A2 = adjacency(head.pos.length / 3, head.idx); taubin(head.pos, A2, 16, null); }
  /* cắt tại y = yc, nối với da thân (phần dưới yc) */
  const ch = cutMesh(head.pos, head.idx, Float32Array.from({ length: head.pos.length / 3 }, (_, i) => head.pos[i * 3 + 1] - yc));
  const cb = cutMesh(S.pos, S.idx, Float32Array.from({ length: S.pos.length / 3 }, (_, i) => yc - S.pos[i * 3 + 1]));
  const wh = weld(ch.pos, ch.idx, remapPos(ch.pos)), wb = weld(cb.pos, cb.idx, remapPos(cb.pos));
  const nB = wb.pos.length / 3, P = new Float32Array(wb.pos.length + wh.pos.length); P.set(wb.pos); P.set(wh.pos, wb.pos.length);
  const I = [...wb.idx, ...Array.from(wh.idx, v => v + nB)];
  const onPlane = (L, pos) => L.filter(v => Math.abs(pos[v * 3 + 1] - yc) < 1e-5);
  const lh = loopsOf(wh.pos, wh.idx).map(L => onPlane(L, wh.pos)).sort((a, b) => b.length - a.length)[0].map(v => v + nB);
  const lb = loopsOf(wb.pos, wb.idx).map(L => onPlane(L, wb.pos)).sort((a, b) => b.length - a.length)[0];
  let Z = zipLoops(P, lb, lh);
  /* hướng tam giác nối: pháp tuyến ra ngoài cổ */
  { const c = [0, 0]; for (const v of lb) { c[0] += P[v * 3] / lb.length; c[1] += P[v * 3 + 2] / lb.length; }
    let s = 0; for (let t = 0; t < Z.length; t += 3) { const a = Z[t] * 3, b = Z[t + 1] * 3, d = Z[t + 2] * 3;
      const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], w = [P[d] - P[a], P[d + 1] - P[a + 1], P[d + 2] - P[a + 2]];
      const g = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      s += g[0] * (P[a] - c[0]) + g[2] * (P[a + 2] - c[1]); }
    if (s < 0) for (let t = 0; t < Z.length; t += 3) { const x = Z[t + 1]; Z[t + 1] = Z[t + 2]; Z[t + 2] = x; } }
  log('nối cổ', lb.length, '+', lh.length, 'đỉnh biên');
  /* tóc: vỏ ngoài, cắt theo chân tóc */
  let hair = keepBig(surfaceNets(VH, nx, ny, nz, o, h)); log('đảo hướng tam giác tóc', orientGrad(hair, VH));
  { const A3 = adjacency(hair.pos.length / 3, hair.idx); taubin(hair.pos, A3, 10, null); }
  const hc = cutMesh(hair.pos, hair.idx, Float32Array.from({ length: hair.pos.length / 3 }, (_, i) => hl([hair.pos[i * 3], hair.pos[i * 3 + 1], hair.pos[i * 3 + 2]])));
  hair = weld(hc.pos, hc.idx, remapPos(hc.pos));
  return { S: { pos: P, idx: Uint32Array.from([...I, ...Z]) }, hair, M };
}
const remapPos = pos => { const m = new Map(), r = new Uint32Array(pos.length / 3); for (let i = 0; i < r.length; i++) { const k = Math.round(pos[i * 3] * 1e6) + ',' + Math.round(pos[i * 3 + 1] * 1e6) + ',' + Math.round(pos[i * 3 + 2] * 1e6); if (!m.has(k)) m.set(k, i); r[i] = m.get(k); } return r; };

/* lọn tóc: dải thon cong bám mặt tóc nền, vuốt chéo sang bên + ra sau ở đỉnh, xuôi xuống ở quanh đỉnh; xếp chồng thành lớp */
export function hairLocks(hair, M, hl) {
  const G = new TriGrid([{ pos: hair.pos, idx: hair.idx, nrm: normals(hair.pos, hair.idx) }], 0.01), nH = normals(hair.pos, hair.idx);
  let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const near = p => { const q = G.query(p[0], p[1], p[2], () => true, 6); if (!q) return null; const n = [0, 0, 0]; for (let e = 0; e < 3; e++) { const v = G.vid[q.t * 3 + e]; for (let c = 0; c < 3; c++) n[c] += nH[v * 3 + c] * q.b[e]; } const l = len(...n) || 1; return { p: q.p, n: n.map(v => v / l) }; };
  const cen = [0, M.ey + 0.02, M.ez - 0.085], pos = [], idx = [], fib = [], ln = [], seeds = [];
  /* rải đều trên phần đỉnh (lưới lệch ngẫu nhiên theo góc) */
  for (let k = 0; k < 6000 && seeds.length < 330; k++) {
    const u = rnd() * 2 * Math.PI, c = .12 + .88 * rnd(), s = Math.sqrt(1 - c * c), q = near([cen[0] + .1 * s * Math.cos(u), cen[1] + .1 * c, cen[2] + .115 * s * Math.sin(u)]);
    if (!q || q.p[1] < M.ey + 0.05 || hl(q.p) < 0.004) continue;
    if (seeds.some(o => len(o.p[0] - q.p[0], o.p[1] - q.p[1], o.p[2] - q.p[2]) < 0.0068)) continue;
    seeds.push(q);
  }
  /* hàng lọn sát chân tóc trán (che mép tóc nền) */
  for (const [off, m, sh] of [[0.0008, 27, 0], [0.0055, 25, .5], [0.0105, 23, .2]]) for (let k = 0; k < m; k++) {
    const a = ((k + sh) / (m - 1) - .5) * 1.75; let lo = M.ey + .03, hi = M.ey + .12, q = null;
    for (let it = 0; it < 14; it++) { const y = (lo + hi) / 2; q = near([cen[0] + .1 * Math.sin(a), y, cen[2] + .115 * Math.cos(a)]); if (!q) break; if (hl(q.p) < off) lo = y; else hi = y; }
    if (q && hl(q.p) > off - .003) seeds.push({ ...q, edge: 1 });
  }
  for (const s0 of seeds) {
    const topw = s0.edge ? 1 - .5 * ss(.05, .075, Math.abs(s0.p[0])) : ss(M.ey + 0.055, M.ey + 0.095, s0.p[1]), fr = ss(M.ez - 0.05, M.ez + 0.005, s0.p[2]) * topw, out = [s0.p[0], 0, s0.p[2] - cen[2]], lo = len(...out) || 1;
    const jit = (rnd() - .5) * .7, L = (0.017 + 0.017 * topw + 0.008 * fr) * (.8 + .4 * rnd()), w0 = 0.0036 + 0.0022 * rnd(), lift = 0.0012 + (0.0022 + 0.0045 * fr) * topw * (.5 + rnd());
    /* đỉnh: vuốt sang phải người + ra sau; quanh đỉnh: toả xuống */
    let d = [(-.75 + jit) * topw + (1 - topw) * out[0] / lo * .3, -(1 - topw), (-.55 - .4 * jit) * topw + (1 - topw) * (out[2] / lo * .3 - .45)];
    let p = s0.p, n = s0.n; const N = 4, base = pos.length / 3, tone = rnd();
    for (let k = 0; k <= N; k++) {
      const t = k / N, dn = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; let T = d.map((v, c) => v - dn * n[c]); const lt = len(...T) || 1; T = T.map(v => v / lt);
      const B = [n[1] * T[2] - n[2] * T[1], n[2] * T[0] - n[0] * T[2], n[0] * T[1] - n[1] * T[0]], w = w0 * Math.sin(Math.PI * Math.min(1, (s0.edge ? .3 : .18) + (s0.edge ? .7 : .82) * t)) ** .8 + (k === N ? 0 : 0.0003);
      const h0 = s0.edge ? 0.0004 : -0.0012, h = h0 + (lift - h0) * Math.sin(Math.PI * Math.min(1, t * 1.15) * .62), c0 = p.map((v, c) => v + n[c] * h);
      for (const [a, e] of [[-1, -0.0012], [0, 0.0007], [1, -0.0012]]) { pos.push(...c0.map((v, c) => v + B[c] * w * a + n[c] * e * (k === N ? 0 : 1))); fib.push(a * w + tone * .1); ln.push(.35 + .5 * t + .15 * tone); }
      const q = near(p.map((v, c) => v + T[c] * L / N)); if (!q) break; p = q.p; n = q.n;
      if (k < N) for (let a = 0; a < 2; a++) { const i = base + k * 3 + a; idx.push(i, i + 1, i + 3, i + 1, i + 4, i + 3); }
    }
  }
  const m = { pos: Float32Array.from(pos), idx: Uint32Array.from(idx), fib, ln }; m.nrm = normals(m.pos, m.idx);
  /* chiều tam giác hướng ra ngoài */
  let sgn = 0; for (let i = 0; i < m.pos.length; i += 3) sgn += m.nrm[i] * (m.pos[i] - cen[0]) + m.nrm[i + 1] * (m.pos[i + 1] - cen[1]) + m.nrm[i + 2] * (m.pos[i + 2] - cen[2]);
  if (sgn < 0) { for (let t = 0; t < m.idx.length; t += 3) { const x = m.idx[t + 1]; m.idx[t + 1] = m.idx[t + 2]; m.idx[t + 2] = x; } m.nrm = normals(m.pos, m.idx); }
  return m;
}

/* màu mặt theo vị trí: môi (khoảng cách tới lưới môi gốc + khe miệng sẫm), lông mày (mảnh, thon dần, mép mềm),
   viền mi trên (đường mi sẫm làm rõ mắt). lipG: TriGrid của lưới môi BodyParts3D (có thể null) */
export function facePaint(pos, M, lipG = null) {
  const nv = pos.length / 3, lip = new Float32Array(nv), brow = new Float32Array(nv), lash = new Float32Array(nv);
  const eyes = M.eyes;
  for (let i = 0; i < nv; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], ax = Math.abs(x);
    if (y > 1.49 && y < 1.57 && z > M.lipZ(ax) - 0.016 && ax < 0.03) {
      /* môi: viền trên có cung, viền dưới tròn; khe miệng thẳng, khoé hơi xuống (nét nghiêm, tập trung) */
      const mY = M.mouthY, a = Math.min(1, ax / 0.0245), b = Math.min(1, ax / 0.0235);
      const yU = mY + 0.0066 * (1 - a * a) ** 0.55 - 0.0009 * Math.exp(-((ax / 0.0035) ** 2)) + 0.0003 * Math.exp(-(((ax - 0.0055) / 0.003) ** 2));
      const yL = mY - 0.0082 * (1 - b * b) ** 0.5;
      lip[i] = ss(-0.0006, 0.0008, yU - y) * ss(-0.0006, 0.0008, y - yL) * (1 - ss(0.022, 0.026, ax));
      const ml = (1 - ss(0.0003, 0.0014, Math.abs(y - mY + 0.0007 * (ax / 0.022) ** 2))) * (1 - ss(0.02, 0.025, ax));
      lash[i] = 0.55 * ml;
    }
    const u = (ax - 0.012) / 0.042;
    if (u > -0.15 && u < 1.15 && z > M.ez - 0.01 && y > M.ey + 0.005) {
      const uc = Math.min(1, Math.max(0, u));
      const yc = M.ey + 0.0176 + 0.0036 * Math.sin(uc * Math.PI * 0.85) - 0.0012 * uc;
      const hw = 0.0031 * (1 - 0.6 * uc) + 0.0007;
      brow[i] = 0.88 * ss(0.0011, -0.0006, Math.abs(y - yc) - hw) * ss(-0.15, 0.04, u) * (1 - ss(0.9, 1.12, u));
    }
    if (eyes && M.lid) for (const e of eyes) {
      const dx = (x - e.c[0]) * Math.sign(e.c[0]); if (Math.abs(dx) > 0.016 || z < e.c[2]) continue;
      const t = M.lid(dx), dyl = y - e.iris[1] - t;
      lash[i] = Math.max(lash[i], (1 - ss(0.0002, 0.0012, Math.abs(dyl - 0.0004))) * (1 - ss(0.009, 0.0135, Math.abs(dx + 0.001))));
    }
  }
  return { lip, brow, lash };
}
