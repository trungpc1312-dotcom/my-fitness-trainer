/* Vùng cơ trên da (mục K): biên vùng mượt + khoảng cách tới biên, trường thớ hình quạt của cơ ngực lớn.
   Toạ độ: mét, Y lên, Z ra trước, +X là bên trái người. */

const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* hàng đợi ưu tiên nhỏ (đống nhị phân) cho Dijkstra */
class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val);
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v, top = v[0], lk = k.pop(), lv = v.pop(), n = k.length;
    if (n) {
      let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= lk) break; k[i] = k[c]; v[i] = v[c]; i = c; }
      k[i] = lk; v[i] = lv;
    }
    return top;
  }
}
const elen = (pos, a, b) => Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]);

/* khoảng cách trắc địa (theo cạnh) từ mỗi đỉnh tới biên vùng nhãn của nó; điểm biên nằm trên cạnh nối hai nhãn
   khác nhau, ở tỉ lệ cut(i, j) tính từ i. Trả D (m) và nhãn bên kia biên gần nhất O. Chỉ loang trong cùng nhãn. */
export function boundaryDist(G, A, pos, cut, maxD = 0.03) {
  const n = G.length, D = new Float32Array(n).fill(Infinity), O = new Uint8Array(n).fill(255), H = new Heap();
  for (let i = 0; i < n; i++) for (let j = A.off[i]; j < A.off[i + 1]; j++) {
    const k = A.nb[j]; if (G[k] === G[i]) continue;
    const d = cut(i, k) * elen(pos, i, k);
    if (d < D[i]) { D[i] = d; O[i] = G[k]; }
  }
  for (let i = 0; i < n; i++) if (D[i] < Infinity) H.push(D[i], i);
  while (H.size) {
    const i = H.pop(), di = D[i]; if (di > maxD) continue;
    for (let j = A.off[i]; j < A.off[i + 1]; j++) {
      const k = A.nb[j]; if (G[k] !== G[i]) continue;
      const d = di + elen(pos, i, k);
      if (d < D[k]) { D[k] = d; O[k] = O[i]; H.push(d, k); }
    }
  }
  for (let i = 0; i < n; i++) if (D[i] > maxD) D[i] = maxD;
  return { D, O };
}

/* làm mượt đường biên giữa các vùng nhãn: khuếch tán hàm chỉ thị của từng nhãn trên lưới (its lượt), gán lại nhãn theo
   giá trị lớn nhất; điểm biên trên mỗi cạnh nối hai nhãn khác nhau đặt đúng chỗ hiệu hai hàm chỉ thị bằng 0 (nội suy dưới
   mức cạnh) → đường đồng mức trơn, không răng cưa theo lưới. Trả { D, O } (khoảng cách tới biên, nhãn bên kia) và sửa G. */
export function smoothRegions(G, A, pos, { its = 40, maxD = 0.03, bias = {} } = {}) {
  const n = G.length, labels = [...new Set(G)], Phi = new Map();
  for (const L of labels) {
    let F = new Float32Array(n), T = new Float32Array(n);
    let any = false; for (let i = 0; i < n; i++) if (G[i] === L) F[i] = 1;
    /* chỉ khuếch tán nhãn có biên */
    for (let i = 0; i < n && !any; i++) if (G[i] === L) for (let j = A.off[i]; j < A.off[i + 1]; j++) if (G[A.nb[j]] !== L) { any = true; break; }
    if (any) for (let it = 0; it < its; it++) {
      for (let i = 0; i < n; i++) {
        const a = A.off[i], b = A.off[i + 1]; if (a === b) { T[i] = F[i]; continue; }
        let s = 0; for (let j = a; j < b; j++) s += F[A.nb[j]];
        T[i] = .5 * F[i] + .5 * s / (b - a);
      }
      const x = F; F = T; T = x;
    }
    if (bias[L]) for (let i = 0; i < n; i++) if (F[i] > 0.02) F[i] += typeof bias[L] === 'function' ? bias[L](i) : bias[L];
    Phi.set(L, F);
  }
  /* gán lại nhãn theo chỉ thị lớn nhất (chỉ xét nhãn của chính đỉnh và láng giềng) */
  const G0 = G.slice();
  for (let i = 0; i < n; i++) {
    let best = G0[i], bv = Phi.get(best)[i];
    for (let j = A.off[i]; j < A.off[i + 1]; j++) { const L = G0[A.nb[j]]; const v = Phi.get(L)[i]; if (v > bv) { bv = v; best = L; } }
    G[i] = best;
  }
  const cut = (i, k) => {
    const a = Phi.get(G[i]), b = Phi.get(G[k]), fi = a[i] - b[i], fk = a[k] - b[k];
    return fi > 0 && fk < 0 ? fi / (fi - fk) : .5;
  };
  return { ...boundaryDist(G, A, pos, cut, maxD), Phi };
}

/* khoảng cách có dấu tới một đường ranh trong cùng một nhóm (hai phần 0/1 trong mask): dương phía 0, âm phía 1.
   Nhãn được loang ra ngoài mask (đỉnh gần nhất) để viền ngoài của nhóm không thành biên giả. part được sửa tại chỗ. */
export function signedSplit(part, A, pos, mask, maxD = 0.025) {
  const n = part.length, G = new Uint8Array(n).fill(255);
  let q = []; for (let i = 0; i < n; i++) if (mask[i]) { G[i] = part[i]; q.push(i); }
  while (q.length) { const nq = []; for (const i of q) for (let j = A.off[i]; j < A.off[i + 1]; j++) { const k = A.nb[j]; if (G[k] === 255) { G[k] = G[i]; nq.push(k); } } q = nq; }
  for (let i = 0; i < n; i++) if (G[i] === 255) G[i] = 0;
  const r = smoothRegions(G, A, pos, { its: 30, maxD });
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) { if (!mask[i]) continue; part[i] = G[i]; s[i] = G[i] === 0 ? r.D[i] : -r.D[i]; }
  return s;
}

/* thớ cơ ngực lớn hình quạt: góc quanh điểm hội tụ (nách – đầu xương cánh tay), nhìn trên mặt phẳng trán,
   nhân bán kính tham chiếu → độ dài cung (m). Bó đòn lệch nửa vân để hai bó tách nhau. */
export function fanFiber(p, ins, R0, phase = 0) {
  const s = p[0] >= 0 ? 0 : 1, I = ins[s];
  const th = Math.atan2(p[1] - I[1], Math.abs(I[0]) - Math.abs(p[0]) + 0.012 * (p[2] - I[2]));
  return th * R0 + phase;
}
/* 4 nhãn mạnh nhất + giá trị chỉ thị đã khuếch tán của mỗi đỉnh (biên tô màu lấy từ hiệu các hàm trơn này) */
export function top4(Phi, n) {
  const lab = new Uint8Array(n * 4), val = new Uint8Array(n * 4), E = [...Phi.entries()];
  for (let i = 0; i < n; i++) {
    const r = []; for (const [L, F] of E) if (F[i] > 0.004) r.push([F[i], L]);
    r.sort((a, b) => b[0] - a[0]);
    for (let k = 0; k < 4 && k < r.length; k++) { lab[i * 4 + k] = r[k][1] + 1; val[i * 4 + k] = Math.min(255, Math.round(r[k][0] * 255)); }
  }
  return { lab, val };
}

/* ---------- đường viền giải tích cơ ngực lớn + vai trước (mặt phẳng trán, tư thế nghỉ, bên trái; bên phải lấy gương) ----------
   Tô màu theo từng điểm ảnh trong shader nên viền trơn tuyệt đối, không phụ thuộc lưới tam giác. */
const CHEST = [[.0055, 1.375], [.024, 1.396], [.06, 1.402], [.1, 1.396], [.136, 1.377], [.163, 1.352], [.183, 1.327], [.169, 1.303], [.15, 1.272], [.125, 1.243], [.095, 1.223], [.066, 1.218], [.038, 1.228], [.017, 1.248], [.0055, 1.28]];
const FDELT = [[.108, 1.407], [.138, 1.422], [.168, 1.416], [.19, 1.392], [.204, 1.35], [.208, 1.302], [.203, 1.262], [.193, 1.292], [.186, 1.327], [.17, 1.357], [.143, 1.383]];
function spline(P, m = 10) { /* Catmull-Rom khép kín */
  const o = [], n = P.length;
  for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n];
    for (let k = 0; k < m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(q => +(.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)).toFixed(5))); } }
  return o;
}
export const OUTLINE = { chest: { poly: spline(CHEST), z0: -.02, ins: [.194, 1.322] }, fdelt: { poly: spline(FDELT), z0: -.012, ins: [.206, 1.235] } };
export function sdPoly(P, x, y) { /* < 0 bên trong */
  let d = 1e9, s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1], t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
    d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
    const a = y >= P[i][1], b = y < P[j][1], c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * d;
}
export const sdRegion = (k, p, arm = 0) => Math.max(sdPoly(OUTLINE[k].poly, Math.abs(p[0]), p[1]), OUTLINE[k].z0 - p[2], k === 'chest' ? (arm - .5) * .02 : -1);
export { ss };
