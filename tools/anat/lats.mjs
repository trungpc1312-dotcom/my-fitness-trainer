/* Dựng cơ xô (latissimus dorsi) — BodyParts3D không có cơ này.
   Tấm cơ cong: bám nguyên uỷ dọc mỏm gai ngực 7–12, mạc ngực-thắt lưng, mào chậu;
   các thớ chạy ôm sát bề mặt lồng ngực (bản đồ độ sâu trụ quanh thân) tới nếp nách sau,
   rồi xoắn thành gân bám rãnh gian củ xương cánh tay.
   Toạ độ: mét, Y lên, Z ra trước, +X là bên trái người. Dựng bên trái rồi lật cho bên phải. */
const ZC = -0.01;                       /* trục trụ của thân */
const Y0 = 0.94, Y1 = 1.40, DY = 0.005;  /* dải chiều cao bản đồ độ sâu */
const T0 = 0, T1 = 130, DT = 2.5;        /* góc (độ) quanh thân: 0 = giữa lưng, 90 = mặt bên */
const NY = Math.round((Y1 - Y0) / DY) + 1, NT = Math.round((T1 - T0) / DT) + 1;

function depthMap(under) {
  const R = new Float32Array(NY * NT).fill(-1);
  for (const m of under) {
    const p = m.pos;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2];
      if (x < -0.004 || y < Y0 - DY || y > Y1 + DY) continue;
      const th = Math.atan2(x, -(z - ZC)) * 180 / Math.PI, r = Math.hypot(x, z - ZC);
      const iy = Math.round((y - Y0) / DY), it = Math.round((th - T0) / DT);
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        const yy = iy + a, tt = it + b; if (yy < 0 || yy >= NY || tt < 0 || tt >= NT) continue;
        const k = yy * NT + tt; if (r > R[k]) R[k] = r;
      }
    }
  }
  /* lấp ô trống rồi làm mượt */
  for (let pass = 0; pass < 60; pass++) {
    let empty = 0; const C = R.slice();
    for (let y = 0; y < NY; y++) for (let t = 0; t < NT; t++) {
      const k = y * NT + t; if (R[k] >= 0) continue; empty++;
      let s = 0, n = 0;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const yy = y + a, tt = t + b; if (yy < 0 || yy >= NY || tt < 0 || tt >= NT) continue; const v = R[yy * NT + tt]; if (v >= 0) { s += v; n++; } }
      if (n) C[k] = s / n;
    }
    R.set(C); if (!empty) break;
  }
  for (let pass = 0; pass < 3; pass++) {
    const C = R.slice();
    for (let y = 1; y < NY - 1; y++) for (let t = 1; t < NT - 1; t++) {
      let s = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s += R[(y + a) * NT + t + b];
      let mx = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) mx = Math.max(mx, R[(y + a) * NT + t + b]);
      C[y * NT + t] = Math.max(R[y * NT + t], 0.5 * mx + s / 18);
    }
    R.set(C);
  }
  return (y, th) => {
    const fy = Math.min(NY - 1.001, Math.max(0, (y - Y0) / DY)), ft = Math.min(NT - 1.001, Math.max(0, (th - T0) / DT));
    const iy = Math.floor(fy), it = Math.floor(ft), a = fy - iy, b = ft - it;
    const g = (yy, tt) => R[yy * NT + tt];
    return (g(iy, it) * (1 - b) + g(iy, it + 1) * b) * (1 - a) + (g(iy + 1, it) * (1 - b) + g(iy + 1, it + 1) * b) * a;
  };
}

const lerp = (a, b, k) => a + (b - a) * k;
function pw(ts, vs, t) { /* nội suy tuyến tính từng đoạn */
  for (let i = 1; i < ts.length; i++) if (t <= ts[i]) { const k = (t - ts[i - 1]) / (ts[i] - ts[i - 1]); return vs[i - 1].map((v, c) => lerp(v, vs[i][c], k)); }
  return vs[vs.length - 1].slice();
}
const cyl = (y, th, r) => { const a = th * Math.PI / 180; return [Math.sin(a) * r, y, ZC - Math.cos(a) * r]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrmz = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

export function buildLats(under, J, side) {
  const depth = depthMap(under);
  const NTt = 22, NS = 28, S1 = 0.64;
  /* nguyên uỷ (y, góc) theo t: 0 = thớ trên (ngang đốt ngực 7), 1 = thớ dưới (mào chậu ngoài) */
  const OT = [0, .25, .5, .75, 1];
  const OV = [[1.285, 3], [1.17, 3], [1.09, 18], [1.045, 38], [1.025, 56]];
  /* điểm rời thân ở nếp nách sau */
  const AT = [0, 1], AV = [[1.255, 82], [1.215, 91]];
  const sh = J.sh[0], el = J.el[0];
  const ua = nrmz(sub(el, sh));
  const ins = t => { const d = 0.062 + 0.02 * t; return [sh[0] + ua[0] * d - 0.013, sh[1] + ua[1] * d, sh[2] + ua[2] * d + 0.012]; };
  const thick = (s, t) => {
    const b = Math.pow(Math.sin(Math.PI * Math.min(1, s / 0.86)), 0.7);
    const edge = 0.55 + 0.45 * Math.sin(Math.PI * t);
    const apo = t > 0.3 ? Math.min(1, s / 0.28) : 1; /* phần mạc ngực-thắt lưng mỏng */
    return 0.004 + 0.008 * b * edge * apo + (s > 0.86 ? 0.003 * (1 - (s - 0.86) / 0.14) : 0);
  };
  const G = [];
  for (let i = 0; i <= NTt; i++) {
    const t = i / NTt, o = pw(OT, OV, t), a = pw(AT, AV, t);
    const pA = cyl(a[0], a[1], depth(a[0], a[1]) + thick(S1, t));
    const pI = ins(t);
    /* tiếp tuyến tại A: theo hướng thớ trên mặt trụ */
    const a2 = [lerp(o[0], a[0], S1 - 0.04), lerp(o[1], a[1], S1 - 0.04)];
    const pA2 = cyl(a2[0], a2[1], depth(a2[0], a2[1]) + thick(S1 - .04, t));
    const tan = nrmz(sub(pA, pA2));
    const L = Math.hypot(...sub(pI, pA));
    const c1 = [pA[0] + tan[0] * L * .45, pA[1] + tan[1] * L * .45, pA[2] + tan[2] * L * .45];
    const row = [];
    for (let j = 0; j <= NS; j++) {
      const s = j / NS;
      if (s <= S1) {
        const k = s / S1, y = lerp(o[0], a[0], k), th = lerp(o[1], a[1], k);
        row.push(cyl(y, th, depth(y, th) + thick(s, t)));
      } else {
        const k = (s - S1) / (1 - S1), u = 1 - k; /* bezier bậc 2 A → c1 → I */
        row.push([0, 1, 2].map(c => u * u * pA[c] + 2 * u * k * c1[c] + k * k * pI[c]));
      }
    }
    G.push(row);
  }
  const pos = [], nrm = [], idx = [], fs = [];
  const W = NS + 1;
  for (let i = 0; i <= NTt; i++) for (let j = 0; j <= NS; j++) {
    const p = G[i][j];
    const dt = sub(G[Math.min(NTt, i + 1)][j], G[Math.max(0, i - 1)][j]);
    const ds = sub(G[i][Math.min(NS, j + 1)], G[i][Math.max(0, j - 1)]);
    let n = nrmz(cross(ds, dt));
    const out = [p[0], 0, p[2] - ZC];
    if (n[0] * out[0] + n[2] * out[2] < 0) n = n.map(v => -v);
    pos.push(p[0] * side, p[1], p[2]); nrm.push(n[0] * side, n[1], n[2]); fs.push(j / NS);
  }
  /* hướng tam giác: pháp tuyến hình học cùng phía pháp tuyến đỉnh */
  for (let i = 0; i < NTt; i++) for (let j = 0; j < NS; j++) {
    const a = i * W + j, b = a + 1, c = a + W, d = c + 1;
    for (const [p, q, r] of [[a, b, d], [a, d, c]]) {
      const P = k => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]];
      const g = cross(sub(P(q), P(p)), sub(P(r), P(p)));
      const n = [nrm[p * 3], nrm[p * 3 + 1], nrm[p * 3 + 2]];
      if (g[0] * n[0] + g[1] * n[1] + g[2] * n[2] >= 0) idx.push(p, q, r); else idx.push(p, r, q);
    }
  }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), idx: new Uint32Array(idx), fiber: new Float32Array(fs), s1: S1 };
}
