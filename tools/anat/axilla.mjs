/* Tách hõm nách (mục M3). Da BodyParts3D dính cánh tay vào thân tới ngang ngực dưới (y ≈ 1,205 m, dày 7–8 cm) nên khi giơ tay
   mảng dính bị kéo thành màng, rách mép. Bỏ một dải mỏng dọc mặt phẳng giữa tay và thân từ đáy mảng dính lên tới đỉnh nách,
   rồi vá hai vách: mặt trong cánh tay và mặt bên thân, gặp nhau ở vòm nách. Toạ độ: mét, Y lên, Z ra trước. */
/* mặt rạch đi qua rãnh trước (x ≈ 0,162 ở z ≈ 0) và rãnh sau (x ≈ 0,148 ở z ≈ −0,08), đo trên da gốc */
export const AX = { x: (y, z) => { const f = .161 + (y - 1.205) * .09, b = .147 + (y - 1.21) * .17; return f + (b - f) * Math.max(0, Math.min(1, -z / .08)); }, bot: 1.15, top: 1.287, dome: .014, w: .003, edge: .008 };

export function splitAxilla(pos, idx, sx) {
  let P = Array.from(pos), I = Array.from(idx);
  const f = i => P[i * 3] * sx - AX.x(P[i * 3 + 1], P[i * 3 + 2]), p3 = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
  /* chia tam giác theo hai mặt f = ±w để mép dải thẳng */
  for (const w of [-AX.w, AX.w]) {
    const F = Array.from({ length: P.length / 3 }, (_, i) => { const d = f(i) - w; return Math.abs(d) < 3e-4 ? (d < 0 ? -3e-4 : 3e-4) : d; }), cache = new Map(), out = [];
    const cut = (a, b) => {
      const key = a < b ? a * 1e7 + b : b * 1e7 + a; if (cache.has(key)) return cache.get(key);
      const t = F[a] / (F[a] - F[b]), q = [0, 1, 2].map(c => P[a * 3 + c] + (P[b * 3 + c] - P[a * 3 + c]) * t);
      let i = -1; if (q[1] > AX.bot && q[1] < AX.top + .01 && Math.abs(q[2]) < .13) { i = P.length / 3; P.push(...q); } cache.set(key, i); return i;
    };
    for (let t = 0; t < I.length; t += 3) {
      const v = [I[t], I[t + 1], I[t + 2]], s = v.map(i => F[i] > 0);
      if (s[0] === s[1] && s[1] === s[2]) { out.push(...v); continue; }
      const k = s[0] === s[1] ? 2 : s[1] === s[2] ? 0 : 1, c = v[k], a = v[(k + 1) % 3], b = v[(k + 2) % 3], ac = cut(a, c), bc = cut(b, c);
      if (ac >= 0 && bc >= 0) out.push(c, ac, bc, a, b, bc, a, bc, ac);
      else if (ac >= 0) out.push(a, b, ac, ac, b, c); else if (bc >= 0) out.push(a, b, bc, a, bc, c); else out.push(...v);
    }
    I = out;
  }
  { const out = []; for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], c = (v.map(f).reduce((a, b) => a + b)) / 3, y = v.reduce((a, i) => a + P[i * 3 + 1], 0) / 3, z = P[v[0] * 3 + 2]; if (!(Math.abs(c) < AX.w && v.every(i => Math.abs(f(i)) < AX.w + 6e-4) && y > AX.bot && y < AX.top && Math.abs(z) < .13)) out.push(...v); } I = out; }
  /* vòng biên lớn nhất quanh dải vừa bỏ */
  const cnt = new Map(), key = (a, b) => a < b ? a * 1e7 + b : b * 1e7 + a, next = new Map();
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const q = key(I[t + k], I[t + (k + 1) % 3]); cnt.set(q, (cnt.get(q) || 0) + 1); }
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + (k + 1) % 3]; if (cnt.get(key(a, b)) === 1 && Math.abs(f(a)) < .03 && P[a * 3 + 1] > 1.1 && P[a * 3 + 1] < 1.34) (next.get(b) || next.set(b, []).get(b)).push(a); }
  let L = [];
  for (const s0 of [...next.keys()]) while ((next.get(s0) || []).length) {
    const path = [s0], at = new Map([[s0, 0]]); let v = next.get(s0).pop();
    while (v !== undefined) { if (at.has(v)) { const q = path.splice(at.get(v)); q.forEach(x => at.delete(x)); if (q.length > L.length) L = q; if (!path.length) break; } at.set(v, path.length); path.push(v); const n = next.get(v); v = n && n.length ? n.pop() : undefined; }
  }
  const n = L.length, arm = L.map(i => f(i) > 0);
  /* đoạn đổi bên quá ngắn (đỉnh nhiễu ở mép): nhập vào đoạn kề */
  for (let g = 0; g < 20; g++) { const c = arm.map((_, j) => j).filter(j => arm[j] !== arm[(j + 1) % n]); if (c.length <= 2) break;
    let b = 0, bl = 1e9; c.forEach((j, q) => { const l = (c[(q + 1) % c.length] - j + n) % n; if (l < bl) { bl = l; b = j; } }); for (let k = 1; k <= bl; k++) arm[(b + k) % n] = !arm[(b + k) % n]; }
  /* hai chỗ đổi bên: đỉnh dải phía trước và phía sau; lấy cặp cao nhất mỗi phía */
  const sw = L.map((_, j) => j).filter(j => arm[j] !== arm[(j + 1) % n]); if (n < 20 || sw.length !== 2) throw new Error(`nách: vòng biên ${n} đỉnh, đổi bên ${sw.length} lần`);
  const chain = (j0, j1) => { const o = []; for (let j = (j0 + 1) % n; ; j = (j + 1) % n) { o.push(L[j]); if (j === j1) break; } return o; };
  const C = [chain(sw[0], sw[1]), chain(sw[1], sw[0])], A = arm[(sw[0] + 1) % n] ? C[0] : C[1], T = A === C[0] ? C[1] : C[0];
  /* gộp các đỉnh mép quá sát nhau (đường cắt sinh nhiều đỉnh vụn) → vách ít tam giác, không gãy mặt khi giơ tay */
  const nbr = new Map(), link = (a, b) => (nbr.get(a) || nbr.set(a, new Set()).get(a)).add(b);
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { link(I[t + k], I[t + (k + 1) % 3]); link(I[t + (k + 1) % 3], I[t + k]); }
  for (const c of [A, T]) for (let j = 1; j < c.length - 1;) {
    const a = c[j - 1], b = c[j], pa = p3(a), pb = p3(b), common = [...nbr.get(b)].filter(x => nbr.get(a).has(x));
    if (Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]) > AX.edge || common.length !== 1) { j++; continue; }
    for (const x of nbr.get(b)) { nbr.get(x).delete(b); if (x !== a) { nbr.get(x).add(a); nbr.get(a).add(x); } } nbr.delete(b);
    for (let t = 0; t < I.length; t++) if (I[t] === b) I[t] = a; c.splice(j, 1);
  }
  I = I.filter((_, t) => { const o = t - t % 3; return I[o] !== I[o + 1] && I[o + 1] !== I[o + 2] && I[o] !== I[o + 2]; });
  /* vòm nách: các đỉnh chung của hai vách, nối cuối A → đầu A */
  const a0 = p3(A[0]), a1 = p3(A[A.length - 1]), M = 9, top = [];
  for (let k = 1; k <= M; k++) { const u = k / (M + 1); top.push(P.length / 3); P.push(...a1.map((v, c) => v + (a0[c] - v) * u + (c === 1 ? AX.dome * Math.sin(Math.PI * u) : 0) - (c === 0 ? sx * AX.w * Math.sin(Math.PI * u) : 0))); }
  const lab = [];
  const wall = (Q, side) => {
    Q.forEach(i => { if (!top.includes(i) && i !== A[0] && i !== A[A.length - 1]) lab[i] = side; }); const v0 = P.length / 3;
    const m = Q.length, c = [0, 0, 0]; Q.forEach(i => p3(i).forEach((v, k) => { c[k] += v / m; }));
    let R = Q; for (const g of [.7, .4]) {
      const N = Q.map(i => { const q = p3(i), j = P.length / 3; P.push(...q.map((v, k) => c[k] + (v - c[k]) * g)); return j; });
      for (let j = 0; j < m; j++) { const k = (j + 1) % m; I.push(R[j], R[k], N[k], R[j], N[k], N[j]); } R = N;
    }
    const o = P.length / 3; P.push(...c); for (let j = 0; j < m; j++) I.push(R[j], R[(j + 1) % m], o);
    for (let i = v0; i < P.length / 3; i++) lab[i] = side;
  };
  /* L đi ngược chiều tam giác ở biên → vá đúng chiều quấn */
  wall([...A, ...top], 1); wall([...T, A[0], ...top.slice().reverse(), A[A.length - 1]], 0); top.forEach(i => { lab[i] = .5; });
  /* nhãn vách theo vị trí (kể cả trung điểm cạnh, dùng sau khi chia nhỏ lưới) */
  const walls = new Map(), kp = q => q.map(v => Math.round(v * 1e6)).join(), F3 = Math.fround;
  for (let i = 0; i < P.length / 3; i++) if (lab[i] !== undefined) walls.set(kp(p3(i).map(F3)), lab[i]);
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + (k + 1) % 3]; if (lab[a] !== undefined && lab[b] !== undefined) { const A1 = p3(a).map(F3), B1 = p3(b).map(F3); walls.set(kp(A1.map((v, c) => F3((v + B1[c]) / 2))), (lab[a] + lab[b]) / 2); } }
  return { pos: Float32Array.from(P), idx: Uint32Array.from(I), walls, kp, n: A.length + T.length, info: process.env.AXDBG && [A, T].map(c => c.map(i => p3(i).map(v => v.toFixed(3)).join()).join(' ')), y0: Math.min(...L.map(i => P[i * 3 + 1])) };
}

/* bỏ mảnh da rời rất nhỏ (rác của lưới gốc) ở thân, cánh tay, đùi; móng tay, móng chân giữ nguyên */
export function dropBits(pos, idx) {
  const n = pos.length / 3, par = Int32Array.from({ length: n }, (_, i) => i), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  for (let t = 0; t < idx.length; t += 3) { const a = find(idx[t]); par[find(idx[t + 1])] = a; par[find(idx[t + 2])] = a; }
  const cnt = new Uint32Array(n); for (let i = 0; i < n; i++) cnt[find(i)]++;
  const out = []; for (let t = 0; t < idx.length; t += 3) { const i = idx[t], y = pos[i * 3 + 1], x = Math.abs(pos[i * 3]); if (cnt[find(i)] < 40 && y > .3 && y < 1.45 && !(x > .19 && y < .95)) continue; out.push(i, idx[t + 1], idx[t + 2]); }
  return Uint32Array.from(out);
}
