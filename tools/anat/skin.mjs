/* Lớp da toàn thân cho nhân vật kiểu hình mẫu (mục G).
   Da gốc BodyParts3D (Skin) → chia nhỏ → "bọc co" về sát mặt lớp cơ nông (dáng ít mỡ, rãnh cơ rõ)
   → bụng 6 múi dựng thêm → trọng số skin + nhóm cơ + toạ độ vân thớ chuyển từ lớp cơ sang da
   → quần short (bản sao da làm mượt, nới ra) → bỏ da nằm trong quần. Toạ độ: mét, Y lên, Z ra trước. */

/* ---------- lưới cơ bản ---------- */
export function weld(pos, idx, remap) {
  const map = new Int32Array(pos.length / 3).fill(-1); let nv = 0;
  const ni = new Uint32Array(idx.length);
  for (let t = 0; t < idx.length; t++) { const r = remap[idx[t]]; if (map[r] < 0) map[r] = nv++; ni[t] = map[r]; }
  const np = new Float32Array(nv * 3);
  for (let i = 0; i < map.length; i++) if (map[i] >= 0) np.set(pos.subarray(i * 3, i * 3 + 3), map[i] * 3);
  /* bỏ tam giác suy biến */
  const out = []; for (let t = 0; t < ni.length; t += 3) { const a = ni[t], b = ni[t + 1], c = ni[t + 2]; if (a !== b && b !== c && a !== c) out.push(a, b, c); }
  return { pos: np, idx: Uint32Array.from(out) };
}
export function subdivide(pos, idx) {
  const P = Array.from(pos), E = new Map(), out = [];
  const mid = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; let m = E.get(k); if (m == null) { m = P.length / 3; for (let c = 0; c < 3; c++) P.push((P[a * 3 + c] + P[b * 3 + c]) / 2); E.set(k, m); } return m; };
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  return { pos: Float32Array.from(P), idx: Uint32Array.from(out) };
}
export function normals(pos, idx) {
  const n = new Float32Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const i of [a, b, c]) { n[i] += x; n[i + 1] += y; n[i + 2] += z; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}
export function adjacency(nv, idx) {
  const s = new Set(), cnt = new Uint32Array(nv + 1);
  const pairs = [];
  for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = idx[t + k], b = idx[t + (k + 1) % 3], key = a < b ? a * 4294967296 + b : b * 4294967296 + a;
    if (s.has(key)) continue; s.add(key); pairs.push(a, b); cnt[a]++; cnt[b]++;
  }
  const off = new Uint32Array(nv + 1); for (let i = 0; i < nv; i++) off[i + 1] = off[i] + cnt[i];
  const nb = new Uint32Array(off[nv]), fill = off.slice();
  for (let i = 0; i < pairs.length; i += 2) { nb[fill[pairs[i]]++] = pairs[i + 1]; nb[fill[pairs[i + 1]]++] = pairs[i]; }
  return { off, nb };
}
export function boundary(nv, idx) {
  const m = new Map();
  for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = idx[t + k], b = idx[t + (k + 1) % 3], key = a < b ? a * 4294967296 + b : b * 4294967296 + a; m.set(key, (m.get(key) || 0) + 1);
  }
  const bd = new Uint8Array(nv);
  for (const [k, c] of m) if (c === 1) { bd[Math.floor(k / 4294967296)] = 1; bd[k % 4294967296] = 1; }
  return bd;
}
/* làm mượt một trường vector (dim thành phần/đỉnh) theo lân cận; mask: chỉ đổi đỉnh có mask>0 */
export function smoothField(F, dim, A, its, lam = .5, mask = null) {
  const n = F.length / dim;
  for (let it = 0; it < its; it++) {
    const G = F.slice();
    for (let i = 0; i < n; i++) {
      if (mask && !mask[i]) continue;
      const a = A.off[i], b = A.off[i + 1]; if (a === b) continue;
      const k = lam * (mask ? Math.min(1, mask[i]) : 1);
      for (let c = 0; c < dim; c++) { let s = 0; for (let j = a; j < b; j++) s += F[A.nb[j] * dim + c]; G[i * dim + c] = F[i * dim + c] + k * (s / (b - a) - F[i * dim + c]); }
    }
    F.set(G);
  }
}
export function taubin(pos, A, its, mask) {
  for (let it = 0; it < its; it++) { smoothField(pos, 3, A, 1, .5, mask); smoothField(pos, 3, A, 1, -.53, mask); }
}

/* ---------- tìm điểm gần nhất trên tam giác ---------- */
function closestTri(px, py, pz, T, o, out) {
  const ax = T[o], ay = T[o + 1], az = T[o + 2], bx = T[o + 3], by = T[o + 4], bz = T[o + 5], cx = T[o + 6], cy = T[o + 7], cz = T[o + 8];
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az, apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let u, v;
  if (d1 <= 0 && d2 <= 0) { u = 0; v = 0; }
  else {
    const bpx = px - bx, bpy = py - by, bpz = pz - bz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) { u = 1; v = 0; }
    else {
      const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) { u = d1 / (d1 - d3); v = 0; }
      else {
        const cpx = px - cx, cpy = py - cy, cpz = pz - cz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
        if (d6 >= 0 && d5 <= d6) { u = 0; v = 1; }
        else {
          const vb = d5 * d2 - d1 * d6;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) { u = 0; v = d2 / (d2 - d6); }
          else {
            const va = d3 * d6 - d5 * d4;
            if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); u = 1 - w; v = w; }
            else { const den = 1 / (va + vb + vc); u = vb * den; v = vc * den; }
          }
        }
      }
    }
  }
  out[0] = ax + abx * u + acx * v; out[1] = ay + aby * u + acy * v; out[2] = az + abz * u + acz * v; out[3] = 1 - u - v; out[4] = u; out[5] = v;
  return (out[0] - px) ** 2 + (out[1] - py) ** 2 + (out[2] - pz) ** 2;
}

/* lưới đều chứa tam giác nguồn; mỗi tam giác: 9 toạ độ, pháp tuyến, chỉ số lưới gốc + đỉnh */
export class TriGrid {
  constructor(srcs, cell = 0.02) {
    let n = 0; for (const m of srcs) n += m.idx.length / 3;
    this.T = new Float32Array(n * 9); this.Nm = new Float32Array(n * 3); this.mesh = new Uint16Array(n); this.vid = new Uint32Array(n * 3);
    this.cell = cell; const cells = new Map(); let t = 0;
    srcs.forEach((m, mi) => {
      for (let k = 0; k < m.idx.length; k += 3, t++) {
        let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
        for (let j = 0; j < 3; j++) {
          const v = m.idx[k + j]; this.vid[t * 3 + j] = v;
          const x = m.pos[v * 3], y = m.pos[v * 3 + 1], z = m.pos[v * 3 + 2];
          this.T[t * 9 + j * 3] = x; this.T[t * 9 + j * 3 + 1] = y; this.T[t * 9 + j * 3 + 2] = z;
          x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z); x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z);
        }
        const o = t * 9, ux = this.T[o + 3] - this.T[o], uy = this.T[o + 4] - this.T[o + 1], uz = this.T[o + 5] - this.T[o + 2];
        const vx = this.T[o + 6] - this.T[o], vy = this.T[o + 7] - this.T[o + 1], vz = this.T[o + 8] - this.T[o + 2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
        /* hướng pháp tuyến theo pháp tuyến đỉnh của lưới gốc (ra ngoài) */
        const va = m.idx[k], s = (m.nrm[va * 3] * nx + m.nrm[va * 3 + 1] * ny + m.nrm[va * 3 + 2] * nz) < 0 ? -1 : 1;
        this.Nm[t * 3] = nx / l * s; this.Nm[t * 3 + 1] = ny / l * s; this.Nm[t * 3 + 2] = nz / l * s;
        this.mesh[t] = mi;
        for (let a = Math.floor(x0 / cell); a <= Math.floor(x1 / cell); a++) for (let b = Math.floor(y0 / cell); b <= Math.floor(y1 / cell); b++) for (let c = Math.floor(z0 / cell); c <= Math.floor(z1 / cell); c++) {
          const key = (a + 512) * 1048576 + (b + 512) * 1024 + (c + 512); let L = cells.get(key); if (!L) cells.set(key, L = []); L.push(t);
        }
      }
    });
    this.cells = cells; this.srcs = srcs; this._o = new Float64Array(6);
  }
  /* trả về tam giác gần nhất thoả `ok(t)` trong bán kính maxShell ô; {t, d, p:[x,y,z], b:[w0,w1,w2]} */
  query(x, y, z, ok, maxShell = 3) {
    const c = this.cell, ia = Math.floor(x / c), ib = Math.floor(y / c), ic = Math.floor(z / c), o = this._o;
    let best = -1, bd = Infinity, bp = null;
    for (let s = 0; s <= maxShell; s++) {
      for (let a = -s; a <= s; a++) for (let b = -s; b <= s; b++) for (let cc = -s; cc <= s; cc++) {
        if (Math.max(Math.abs(a), Math.abs(b), Math.abs(cc)) !== s) continue;
        const L = this.cells.get((ia + a + 512) * 1048576 + (ib + b + 512) * 1024 + (ic + cc + 512)); if (!L) continue;
        for (const t of L) { if (!ok(t)) continue; const d = closestTri(x, y, z, this.T, t * 9, o); if (d < bd) { bd = d; best = t; bp = Array.from(o); } }
      }
      if (best >= 0 && Math.sqrt(bd) <= s * c) break;
    }
    return best < 0 ? null : { t: best, d: Math.sqrt(bd), p: bp.slice(0, 3), b: bp.slice(3) };
  }
}

/* ---------- toạ độ ngang thớ cơ: PCA mỗi nhóm cơ mỗi bên ---------- */
export function fiberFrames(srcs) {
  const F = new Map();
  const acc = new Map();
  srcs.forEach(m => {
    if (m.mat !== 'm') return;
    const key = m.key + (m.side > 0 ? 'L' : 'R'); let a = acc.get(key); if (!a) acc.set(key, a = []);
    a.push(m);
  });
  for (const [key, ms] of acc) {
    let n = 0; const c = [0, 0, 0];
    for (const m of ms) for (let i = 0; i < m.pos.length; i += 3) { c[0] += m.pos[i]; c[1] += m.pos[i + 1]; c[2] += m.pos[i + 2]; n++; }
    c[0] /= n; c[1] /= n; c[2] /= n;
    const C = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (const m of ms) for (let i = 0; i < m.pos.length; i += 3) { const d = [m.pos[i] - c[0], m.pos[i + 1] - c[1], m.pos[i + 2] - c[2]]; for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) C[r * 3 + q] += d[r] * d[q] / n; }
    const ev = eig3(C);
    F.set(key, { c, a1: ev[0], a2: ev[1], a3: ev[2] });
  }
  return F;
}
function eig3(C) { /* trị riêng giảm dần bằng lặp luỹ thừa + khử */
  const M = C.slice(), out = [];
  for (let k = 0; k < 3; k++) {
    let v = k === 0 ? [1, .3, .2] : k === 1 ? [.2, 1, .3] : [.3, .2, 1];
    for (let it = 0; it < 200; it++) {
      let w = [0, 1, 2].map(r => M[r * 3] * v[0] + M[r * 3 + 1] * v[1] + M[r * 3 + 2] * v[2]);
      for (const u of out) { const d = w[0] * u[0] + w[1] * u[1] + w[2] * u[2]; w = w.map((x, i) => x - d * u[i]); }
      const l = Math.hypot(...w) || 1; v = w.map(x => x / l);
    }
    out.push(v);
  }
  return out;
}

/* Da BodyParts3D là vỏ dày ~2 mm (mặt ngoài + mặt trong). Giữ mặt ngoài: bắn tia từ tâm tam giác theo pháp tuyến,
   đếm số lần cắt lưới; mặt ngoài cắt bội số của 4 (mỗi phần cơ thể chắn = 2 lớp × 2 mặt), mặt trong lệch 2. */
export function outerShell(pos, idx) {
  const nt = idx.length / 3, g = new TriGrid([{ pos, nrm: normals(pos, idx), idx }], 0.01), keep = new Uint8Array(nt);
  const hit = (o, d, self) => {
    const seen = new Set(); let n = 0; const c = g.cell;
    for (let s = 0.0005; s < 1.2; s += c * 0.5) {
      const x = o[0] + d[0] * s, y = o[1] + d[1] * s, z = o[2] + d[2] * s;
      if (y < -0.05 || y > 1.8 || Math.abs(x) > 0.5 || Math.abs(z) > 0.4) break;
      const L = g.cells.get((Math.floor(x / c) + 512) * 1048576 + (Math.floor(y / c) + 512) * 1024 + (Math.floor(z / c) + 512));
      if (!L) continue;
      for (const t of L) {
        if (t === self || seen.has(t)) continue; seen.add(t);
        const T = g.T, k = t * 9;
        const e1 = [T[k + 3] - T[k], T[k + 4] - T[k + 1], T[k + 5] - T[k + 2]], e2 = [T[k + 6] - T[k], T[k + 7] - T[k + 1], T[k + 8] - T[k + 2]];
        const pv = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
        const det = e1[0] * pv[0] + e1[1] * pv[1] + e1[2] * pv[2]; if (Math.abs(det) < 1e-12) continue;
        const inv = 1 / det, tv = [o[0] - T[k], o[1] - T[k + 1], o[2] - T[k + 2]];
        const u = (tv[0] * pv[0] + tv[1] * pv[1] + tv[2] * pv[2]) * inv; if (u < 0 || u > 1) continue;
        const qv = [tv[1] * e1[2] - tv[2] * e1[1], tv[2] * e1[0] - tv[0] * e1[2], tv[0] * e1[1] - tv[1] * e1[0]];
        const v = (d[0] * qv[0] + d[1] * qv[1] + d[2] * qv[2]) * inv; if (v < 0 || u + v > 1) continue;
        const tt = (e2[0] * qv[0] + e2[1] * qv[1] + e2[2] * qv[2]) * inv; if (tt > 1e-6) n++;
      }
    }
    return n;
  };
  const jit = [[0, 0, 0], [.18, .07, 0], [-.07, .16, .05], [0, -.12, .17], [-.15, 0, -.1]];
  for (let t = 0; t < nt; t++) {
    const o = [0, 0, 0]; for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) o[c] += pos[idx[t * 3 + k] * 3 + c] / 3;
    const n = [g.Nm[t * 3], g.Nm[t * 3 + 1], g.Nm[t * 3 + 2]];
    let vo = 0;
    for (const j of jit) { const d = [n[0] + j[0], n[1] + j[1], n[2] + j[2]], l = Math.hypot(...d); const h = hit(o, d.map(x => x / l), t); vo += (h % 4 === 0) ? 1 : (h % 4 === 2 ? -1 : 0); }
    keep[t] = vo > 0 ? 1 : 0;
  }
  return keep;
}

/* cắt lưới theo trường vô hướng f (giữ f ≥ 0), tạo đỉnh mới đúng trên đường cắt để mép thẳng */
export function cutMesh(pos, idx, f) {
  const P = Array.from(pos), F = Array.from(f), out = [], cache = new Map(), par = [];
  const cut = (a, b) => {
    const key = a < b ? a * 1e7 + b : b * 1e7 + a; if (cache.has(key)) return cache.get(key);
    const t = F[a] / (F[a] - F[b]), i = P.length / 3;
    for (let c = 0; c < 3; c++) P.push(P[a * 3 + c] + (P[b * 3 + c] - P[a * 3 + c]) * t);
    F.push(0); par.push([a, b, t]); cache.set(key, i); return i;
  };
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t], idx[t + 1], idx[t + 2]], ins = v.map(i => F[i] >= 0), n = ins.filter(Boolean).length;
    if (n === 3) out.push(...v);
    else if (n === 1) { const k = ins.indexOf(true), a = v[k], b = v[(k + 1) % 3], c = v[(k + 2) % 3]; out.push(a, cut(a, b), cut(a, c)); }
    else if (n === 2) { const k = ins.indexOf(false), c = v[k], a = v[(k + 1) % 3], b = v[(k + 2) % 3]; const ac = cut(a, c), bc = cut(b, c); out.push(a, b, bc, a, bc, ac); }
  }
  /* bỏ tam giác quá nhỏ sinh ra khi đường cắt sát đỉnh */
  return { pos: Float32Array.from(P), idx: Uint32Array.from(out), n0: pos.length / 3, par };
}

/* lấp lỗ nhỏ: tìm vòng biên, vòng nào thoả `ok(loop)` thì thêm đỉnh tâm và quạt tam giác (đúng chiều) */
export function fillHoles(pos, idx, ok) {
  const cnt = new Map();
  for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = idx[t + k], b = idx[t + (k + 1) % 3], key = a < b ? a * 4294967296 + b : b * 4294967296 + a; cnt.set(key, (cnt.get(key) || 0) + 1); }
  const next = new Map();
  for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = idx[t + k], b = idx[t + (k + 1) % 3], key = a < b ? a * 4294967296 + b : b * 4294967296 + a; if (cnt.get(key) === 1) next.set(b, a); /* biên đi ngược chiều tam giác */ }
  const P = Array.from(pos), out = Array.from(idx), seen = new Set(); let filled = 0;
  for (const s of next.keys()) {
    if (seen.has(s)) continue;
    const loop = []; let v = s, guard = 0;
    while (v != null && !seen.has(v) && guard++ < 5000) { seen.add(v); loop.push(v); v = next.get(v); }
    if (v !== s || loop.length < 3 || !ok(loop.map(i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]))) continue;
    const c = [0, 0, 0]; for (const i of loop) for (let k = 0; k < 3; k++) c[k] += P[i * 3 + k] / loop.length;
    const ci = P.length / 3; P.push(...c);
    for (let j = 0; j < loop.length; j++) out.push(loop[j], loop[(j + 1) % loop.length], ci);
    filled++;
  }
  return { pos: Float32Array.from(P), idx: Uint32Array.from(out), filled };
}

/* làm mượt đường biên (mép vải, mép tóc): mỗi đỉnh biên kéo về trung bình hai đỉnh biên kề */
export function smoothBoundary(pos, idx, its, k = .5) {
  const n = pos.length / 3, A = adjacency(n, idx), bd = boundary(n, idx);
  /* chỉ cạnh biên: cạnh dùng một lần */
  const cnt = new Map();
  for (let t = 0; t < idx.length; t += 3) for (let q = 0; q < 3; q++) { const a = idx[t + q], b = idx[t + (q + 1) % 3], key = a < b ? a * 4294967296 + b : b * 4294967296 + a; cnt.set(key, (cnt.get(key) || 0) + 1); }
  const nb = new Map();
  for (const [key, c] of cnt) if (c === 1) { const a = Math.floor(key / 4294967296), b = key % 4294967296; (nb.get(a) || nb.set(a, []).get(a)).push(b); (nb.get(b) || nb.set(b, []).get(b)).push(a); }
  for (let it = 0; it < its; it++) {
    const G = pos.slice();
    for (const [i, L] of nb) { if (L.length !== 2) continue; for (let c = 0; c < 3; c++) G[i * 3 + c] = pos[i * 3 + c] * (1 - k) + k * (pos[L[0] * 3 + c] + pos[L[1] * 3 + c]) / 2; }
    pos.set(G);
  }
  return bd;
}
