/* Số đo cơ thể ở tư thế nghỉ (mục M1): chu vi bao lồi của mặt cắt da (như thước dây), đơn vị cm. */
export function loopAt(pos, idx, o, n) { /* bao lồi mặt cắt kín quanh điểm o, mặt phẳng pháp tuyến n → { g: chu vi, w: bề ngang } */
  const l = Math.hypot(...n); n = n.map(v => v / l);
  const D = i => (pos[i * 3] - o[0]) * n[0] + (pos[i * 3 + 1] - o[1]) * n[1] + (pos[i * 3 + 2] - o[2]) * n[2], nb = new Map(), pt = new Map();
  const cut = (a, b, x, y) => { const k = a < b ? a * 4194304 + b : b * 4194304 + a; if (!pt.has(k)) { const s = x / (x - y); pt.set(k, [0, 1, 2].map(c => pos[a * 3 + c] * (1 - s) + pos[b * 3 + c] * s - o[c])); } return k; };
  const link = (a, b) => { const L = nb.get(a); if (L) L.push(b); else nb.set(a, [b]); };
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t], idx[t + 1], idx[t + 2]], d = v.map(D), e = [];
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) if ((d[a] >= 0) !== (d[b] >= 0)) e.push(cut(v[a], v[b], d[a], d[b]));
    if (e.length === 2 && e[0] !== e[1]) { link(e[0], e[1]); link(e[1], e[0]); }
  }
  const x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], u = Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
  let e1 = x(u, n); const k = Math.hypot(...e1); e1 = e1.map(v => v / k); const e2 = x(n, e1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const seen = new Set(); let best = null;
  for (const s of nb.keys()) {
    if (seen.has(s)) continue; const st = [s], q = []; seen.add(s);
    while (st.length) { const v = st.pop(), p = pt.get(v); q.push([dot(p, e1), dot(p, e2)]); for (const w of nb.get(v)) if (!seen.has(w)) { seen.add(w); st.push(w); } }
    const X = q.map(a => a[0]), Y = q.map(a => a[1]); if (Math.min(...X) > .005 || Math.max(...X) < -.005 || Math.min(...Y) > .005 || Math.max(...Y) < -.005) continue;
    if (!best || q.length > best.length) best = q;
  }
  if (!best) return null;
  best.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = P => { const s = []; for (const p of P) { while (s.length > 1 && (s[s.length - 1][0] - s[s.length - 2][0]) * (p[1] - s[s.length - 2][1]) - (s[s.length - 1][1] - s[s.length - 2][1]) * (p[0] - s[s.length - 2][0]) <= 0) s.pop(); s.push(p); } s.pop(); return s; };
  const H = half(best).concat(half(best.slice().reverse())); let g = 0; H.forEach((a, i) => { const b = H[(i + 1) % H.length]; g += Math.hypot(a[0] - b[0], a[1] - b[1]); });
  const X = H.map(a => a[0]); return { g: g * 100, w: (Math.max(...X) - Math.min(...X)) * 100 };
}
export function girths(pos, idx, J) {
  const seg = (a, b, t, s = 0) => loopAt(pos, idx, J[a][s].map((v, k) => v + (J[b][s][k] - v) * t), J[a][s].map((v, k) => J[b][s][k] - v));
  const G = r => r ? r.g : 0, best = (f, L, m = Math.max) => m(...L.map(f).map(G).filter(v => v > 0)), rng = (a, b, st) => Array.from({ length: Math.round((b - a) / st) + 1 }, (_, i) => a + i * st), r1 = v => +v.toFixed(1);
  const flat = (y, x = 0) => loopAt(pos, idx, [x, y, -.02], [0, 1, 0]);
  let hi = -9, lo = 9, sh = 0; for (let i = 0; i < pos.length; i += 3) { hi = Math.max(hi, pos[i + 1]); lo = Math.min(lo, pos[i + 1]); if (pos[i + 1] > 1.3 && pos[i + 1] < 1.42) sh = Math.max(sh, Math.abs(pos[i])); }
  return { cao: r1((hi - lo) * 100), bapTay: r1(G(seg('sh', 'el', .5))), cangTay: r1(best(t => seg('el', 'wr', t), rng(.15, .4, .05))), coTay: r1(G(seg('el', 'wr', .92))),
    duiLon: r1(best(t => seg('hip', 'kn', t), rng(.32, .5, .02))), duiGiua: r1(G(seg('hip', 'kn', .5))), bapChan: r1(best(t => seg('kn', 'an', t), rng(.15, .45, .05))), coChan: r1(G(seg('kn', 'an', .8))),
    co: r1(G(loopAt(pos, idx, [0, 1.487, -.02], [0, 1, .25]))), nguc: r1(G(flat(1.24))), eo: r1(best(y => flat(y), rng(1.02, 1.12, .01), Math.min)), hong: r1(best(y => flat(y), rng(.86, .96, .01))), vai: r1(sh * 200) };
}
