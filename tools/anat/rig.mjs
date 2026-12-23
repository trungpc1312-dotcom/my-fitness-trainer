/* Khung xương + trọng số skin cho mô hình giải phẫu.
   Khớp tư thế đứng ước lượng từ xương BodyParts3D; chỉ số 0 = bên trái người (+X), 1 = bên phải.
   Trọng số: nghịch đảo khoảng cách tới đoạn xương (đường nối hai khớp), lọc theo loại phần
   (thân / chi / cơ bắc qua khớp), giữ tối đa 4 xương mỗi đỉnh. Cẳng tay chia 4 mức xoắn. */
export const LIMB = ['ua', 'fa', 'faA', 'faB', 'hand', 'fing', 'th', 'sn', 'foot'];
/* xương phụ "nửa góc" ở vai, hông, gối, khuỷu: xoay bằng nửa góc giữa hai đoạn kề nhau,
   giữ khối cơ quanh khớp không bị bóp dẹt khi gập/dang lớn */
export const HELP = ['shH', 'hipH', 'knH', 'elH'];
/* đốt ngón (K2): mỗi ngón 3 xương gốc/giữa/ngọn (khớp bàn–ngón → khớp giữa → khớp ngọn → đầu ngón);
   ngón cái 3 xương: pol1 = xương bàn 1 (gốc ở mô cái, khớp cổ–bàn), pol2 = đốt gần, pol3 = đốt xa.
   Thêm vào CUỐI danh sách để chỉ số xương cũ không đổi. */
export const FING = ['idx', 'mid', 'rng', 'lit', 'pol'];
export const FBONES = FING.flatMap(f => [1, 2, 3].flatMap(k => [f + k + 'L', f + k + 'R']));
export const UATW = ['uaAL', 'uaAR', 'uaBL', 'uaBR', 'shAL', 'shAR', 'shCL', 'shCR'];
export const BONES = ['torso', 'head', ...LIMB.map(b => b + 'L'), ...LIMB.map(b => b + 'R'), ...HELP.flatMap(h => [h + 'L', h + 'R']), 'clavL', 'clavR', 'deltL', 'deltR', ...FBONES,
  /* cánh tay trên chia mức xoắn (M3): uaA ≈ 1/4, uaB ≈ 5/8 góc xoay quanh trục xương cánh tay; 'ua' = xoay đủ;
     shA/shC = 1/4 và 3/4 góc giữa đai vai và cánh tay (shH = 1/2) → da quanh vai chuyển từng bước ≤ 40°, không bị kéo dồn */ ...UATW];
const B = (name, s) => BONES.indexOf(name + (s === 0 ? 'L' : 'R'));

const r4 = v => v.map(x => +x.toFixed(4));
function cen(pos, f) { const s = [0, 0, 0]; let c = 0; for (let i = 0; i < pos.length; i += 3) { const v = [pos[i], pos[i + 1], pos[i + 2]]; if (f(v)) { s[0] += v[0]; s[1] += v[1]; s[2] += v[2]; c++; } } return s.map(x => x / Math.max(1, c)); }
function yr(pos) { let a = 1e9, b = -1e9; for (let i = 1; i < pos.length; i += 3) { a = Math.min(a, pos[i]); b = Math.max(b, pos[i]); } return [a, b]; }
const avg = (...v) => [0, 1, 2].map(c => v.reduce((s, x) => s + x[c], 0) / v.length);
const add = (a, b, k = 1) => a.map((v, c) => v + b[c] * k);

export function restJoints(P) {
  const side = name => {
    const hu = P(name + ' humerus').pos, [h0, h1] = yr(hu);
    const ra = P(name + ' radius').pos, ul = P(name + ' ulna').pos;
    const fe = P(name + ' femur').pos, [f0, f1] = yr(fe);
    const ti = P(name + ' tibia').pos, [t0, t1] = yr(ti);
    const ta = P(name + ' talus').pos;
    const sc = P(name + ' scapula').pos;
    const cl = P(name + ' clavicle').pos;
    const mc3 = P(name + ' third metacarpal bone').pos, mc2 = P(name + ' second metacarpal bone').pos, mc5 = P(name + ' fifth metacarpal bone').pos;
    const tip = P('Distal phalanx of ' + name.toLowerCase() + ' middle finger').pos;
    const mt2 = P(name + ' second metatarsal bone').pos;
    const ca = P(name + ' calcaneus').pos;
    const sx = Math.sign(cen(hu, () => true)[0]);
    /* chỏm xương cánh tay: phần trên, phía trong */
    const top = cen(hu, v => v[1] > h1 - 0.045 && Math.abs(v[0]) < Math.abs(cen(hu, w => w[1] > h1 - 0.045)[0]) + 0.004);
    const sh = add(top, [sx * 0.008, -0.012, -0.004]);
    const el = add(cen(hu, v => v[1] < h0 + 0.02), [0, 0.008, 0]);
    const wr = add(avg(cen(ra, v => v[1] < yr(ra)[0] + 0.015), cen(ul, v => v[1] < yr(ul)[0] + 0.015)), [0, 0.01, 0]);
    const mcp = cen(mc3, v => v[1] < yr(mc3)[0] + 0.012);
    const ft = cen(tip, v => v[1] < yr(tip)[0] + 0.006);
    /* chỏm xương đùi: phần trên, phía trong (bỏ mấu chuyển lớn) */
    const fTop = cen(fe, v => v[1] > f1 - 0.07);
    const hip = add(cen(fe, v => v[1] > f1 - 0.07 && Math.abs(v[0]) < Math.abs(fTop[0]) - 0.005), [0, -0.012, 0]);
    const kn = avg(cen(fe, v => v[1] < f0 + 0.03), cen(ti, v => v[1] > t1 - 0.02));
    const an = add(cen(ta, () => true), [0, 0.006, 0]);
    /* mấu chuyển lớn: điểm ngoài cùng phần trên xương đùi; lồi củ mông thấp hơn ~10 cm */
    let troch = [0, 0, 0], tx = 0; for (let i = 0; i < fe.length; i += 3) if (fe[i + 1] > f1 - 0.1 && Math.abs(fe[i]) > tx) { tx = Math.abs(fe[i]); troch = [fe[i], fe[i + 1], fe[i + 2]]; }
    const tub = [troch[0] - sx * 0.015, troch[1] - 0.1, troch[2] - 0.02];
    const toe = cen(mt2, v => v[2] > 0.06);
    const heel = cen(ca, v => v[2] < -0.065);
    /* mỏm cùng vai: điểm ngoài cùng của xương vai ở phần trên */
    let acr = [0, 0, 0], bx = 0; for (let i = 0; i < sc.length; i += 3) if (sc[i + 1] > 1.38 && Math.abs(sc[i]) > bx) { bx = Math.abs(sc[i]); acr = [sc[i], sc[i + 1], sc[i + 2]]; }
    /* khớp ức-đòn: đầu trong xương đòn */
    let scj = [0, 0, 0], mx = 1; for (let i = 0; i < cl.length; i += 3) if (Math.abs(cl[i]) < mx) { mx = Math.abs(cl[i]); scj = [cl[i], cl[i + 1], cl[i + 2]]; }
    /* pháp tuyến lòng bàn tay (tư thế giải phẫu: hướng ra trước) */
    const ax = [mcp[0] - wr[0], mcp[1] - wr[1], mcp[2] - wr[2]];
    const across = [0, 1, 2].map(c => cen(mc2, () => true)[c] - cen(mc5, () => true)[c]);
    let pn = [ax[1] * across[2] - ax[2] * across[1], ax[2] * across[0] - ax[0] * across[2], ax[0] * across[1] - ax[1] * across[0]];
    if (pn[2] < 0) pn = pn.map(v => -v);
    const l = Math.hypot(...pn); pn = pn.map(v => v / l);
    return { sx, sh, el, wr, mcp, tip: ft, hip, kn, an, toe, heel, acr, troch, tub, scj, palm: pn, sole: yr(ca)[0] };
  };
  /* khớp các đốt ngón: hai đầu mỗi xương đốt theo trục dài (đầu gần = phía cổ tay) */
  const ends = (pos, wr) => {
    const c = cen(pos, () => true); let a = [0, 0, 0];
    for (let i = 0; i < pos.length; i += 3) { const d = [pos[i] - c[0], pos[i + 1] - c[1], pos[i + 2] - c[2]]; if (d[0] * a[0] + d[1] * a[1] + d[2] * a[2] < 0) { a[0] -= d[0]; a[1] -= d[1]; a[2] -= d[2]; } else { a[0] += d[0]; a[1] += d[1]; a[2] += d[2]; } }
    const la = Math.hypot(...a) || 1; a = a.map(v => v / la);
    let lo = 1e9, hi = -1e9; const tt = []; for (let i = 0; i < pos.length; i += 3) { const t = (pos[i] - c[0]) * a[0] + (pos[i + 1] - c[1]) * a[1] + (pos[i + 2] - c[2]) * a[2]; tt.push(t); lo = Math.min(lo, t); hi = Math.max(hi, t); }
    const r = hi - lo, e0 = [0, 0, 0], e1 = [0, 0, 0]; let n0 = 0, n1 = 0;
    for (let i = 0; i < tt.length; i++) { if (tt[i] < lo + 0.1 * r) { for (let k = 0; k < 3; k++) e0[k] += pos[i * 3 + k]; n0++; } if (tt[i] > hi - 0.1 * r) { for (let k = 0; k < 3; k++) e1[k] += pos[i * 3 + k]; n1++; } }
    const A = e0.map(v => v / n0), Bq = e1.map(v => v / n1), dA = Math.hypot(A[0] - wr[0], A[1] - wr[1], A[2] - wr[2]), dB = Math.hypot(Bq[0] - wr[0], Bq[1] - wr[1], Bq[2] - wr[2]);
    return dA < dB ? [A, Bq] : [Bq, A];
  };
  const fingers = (name, wr) => {
    const nm = name.toLowerCase(), o = {};
    for (const [f, fn] of [['idx', 'index finger'], ['mid', 'middle finger'], ['rng', 'ring finger'], ['lit', 'little finger']]) {
      const a = ends(P('Proximal phalanx of ' + nm + ' ' + fn).pos, wr), b = ends(P('Middle phalanx of ' + nm + ' ' + fn).pos, wr), c = ends(P('Distal phalanx of ' + nm + ' ' + fn).pos, wr);
      o[f] = [a[0], avg(a[1], b[0]), avg(b[1], c[0]), c[1]];
    }
    const m1 = ends(P(name + ' first metacarpal bone').pos, wr), pp = ends(P('Proximal phalanx of ' + nm + ' thumb').pos, wr), dp = ends(P('Distal phalanx of ' + nm + ' thumb').pos, wr);
    o.pol = [m1[0], avg(m1[1], pp[0]), avg(pp[1], dp[0]), dp[1]];
    return o;
  };
  const L = side('Left'), R = side('Right');
  /* đối xứng hoá: trung bình hai bên (lật X) */
  const sym = k => { const a = L[k], b = R[k]; const m = [(a[0] - b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; return [r4(m), r4([-m[0], m[1], m[2]])]; };
  const J = {};
  for (const k of ['sh', 'el', 'wr', 'mcp', 'tip', 'hip', 'kn', 'an', 'toe', 'heel', 'acr', 'troch', 'tub', 'scj', 'palm']) J[k] = sym(k);
  if (L.sx < 0) for (const k in J) J[k].reverse(); /* bảo đảm [0] là +X */
  J.sole = +((L.sole + R.sole) / 2).toFixed(4);
  { /* khớp đốt ngón, đối xứng hoá; J.fj[ngón] = [[4 khớp bên trái], [4 khớp bên phải]] */
    const fl = fingers('Left', L.wr), fr = fingers('Right', R.wr), swap = L.sx < 0;
    J.fj = {};
    for (const f of FING) J.fj[f] = [0, 1].map(s => fl[f].map((a, k) => { const b = fr[f][k], m = [(a[0] - b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; return r4(((s === 0) !== swap) ? m : [-m[0], m[1], m[2]]); }));
  }
  J.pc = r4(avg(J.hip[0], J.hip[1]));
  const c7 = P('Seventh cervical vertebra').bounds, ax = P('Axis').bounds;
  const fr = P('Frontal bone').bounds, oc = P('Occipital bone').bounds;
  J.neck = r4([0, (c7[0][1] + c7[1][1]) / 2, (c7[0][2] + c7[1][2]) / 2 + 0.01]);
  J.neck2 = r4([0, (ax[0][1] + ax[1][1]) / 2, (ax[0][2] + ax[1][2]) / 2]);
  J.head = r4([0, (fr[1][1] + oc[0][1]) / 2 - 0.01, (fr[1][2] + oc[0][2]) / 2]);
  J.pelvis = r4([0, J.pc[1] + 0.07, J.pc[2] - 0.02]);
  return J;
}

/* ---------- trọng số ---------- */
function segD(p, a, b) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
  const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L2));
  return { d: Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t), t, tr: (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L2, L: Math.sqrt(L2) };
}
function lineD(p, a, b) { /* khoảng cách vuông góc tới đường thẳng ab + toạ độ dọc (m) */
  const s = segD(p, a, b), ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const q = [a[0] + ab[0] * s.tr, a[1] + ab[1] * s.tr, a[2] + ab[2] * s.tr];
  return { r: Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), tm: s.tr * s.L };
}
const ss = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const E2 = 0.015 ** 2;
const inv = d => 1 / (d * d + E2) ** 2;

export function skinWeights(m, J, cb) {
  const n = m.pos.length / 3;
  const thumb = /thumb|first metacarpal|pollicis|trapezium/i.test(m.name);
  const delt = /deltoid/i.test(m.name);
  for (let i = 0; i < n; i++) {
    const p = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]];
    const s = (m.kind === 'arm' || m.kind === 'leg' || m.kind === 'cross' || m.kind === 'lats') ? (m.side > 0 ? 0 : 1) : (p[0] >= 0 ? 0 : 1);
    const w = new Map();
    const put = (b, v) => w.set(b, (w.get(b) || 0) + v);
    const dT = Math.min(
      segD(p, J.pelvis, J.neck).d,
      segD(p, J.neck, J.acr[0]).d, segD(p, J.neck, J.acr[1]).d,
      segD(p, J.hip[0], J.hip[1]).d,
    );
    const dH = segD(p, J.neck2, J.head).d;
    const ua = segD(p, J.sh[s], J.el[s]), fa = segD(p, J.el[s], J.wr[s]);
    const hd = segD(p, J.wr[s], J.mcp[s]), fg = segD(p, J.mcp[s], J.tip[s]);
    const th = segD(p, J.hip[s], J.kn[s]), sn = segD(p, J.kn[s], J.an[s]), ft = segD(p, J.an[s], J.toe[s]);
    const k = m.kind;
    if (k === 'lats') { /* cơ xô: phần ôm thân theo thân, phần gân rời thân dần theo xương cánh tay */
      const a = ss(m.s1 - .2, 1, m.fiber[i]); put(0, 1 - a); put(B('ua', s), a);
    } else if (m.key === 'gmed' || m.key === 'glute') {
      /* cơ mông: bám chậu/xương cùng (thân), chỉ phần gần chỗ bám xương đùi (mấu chuyển, lồi củ mông) theo đùi */
      const dI = segD(p, J.troch[s], J.tub[s]).d;
      const a = m.key === 'gmed' ? 1 - ss(0.02, 0.19, dI) : 1 - ss(0.02, 0.22, dI);
      put(0, 1 - a); put(B('th', s), a);
    } else if (k === 'cross' && p[1] > 1.1) {
      /* cơ bắc qua vai: chuyển mượt thân → cánh tay trên cả bề rộng cơ (tránh rách ở nách) */
      const ln = lineD(p, J.sh[s], J.el[s]);
      let a;
      if (delt) a = ss(-0.07, 0.05, ln.tm) * (1 - ss(0.06, 0.12, ln.r));
      else a = (1 - ss(0.015, 0.14, ln.r)) * (1 - ss(0.12, 0.22, ln.tm)) * ss(-0.06, 0.04, ln.tm);
      put(0, 1 - a); put(B('ua', s), a);
    } else if (k === 'head') put(1, 1);
    else if (k === 'neck' || k === 'torso' || k === 'skinhead') { put(0, inv(dT)); put(1, inv(dH) * (p[1] > 1.4 ? 1 : 0)); }
    else if (k === 'arm' || (k === 'cross' && p[1] > 1.1)) {
      put(0, inv(dT));
      let g = 1;
      if (k !== 'arm') {
        const ln = lineD(p, J.sh[s], J.el[s]);
        g = ss(0.078, 0.045, ln.r);
        if (!delt) g *= ss(0.17, 0.10, ln.tm);
      }
      put(B('ua', s), inv(ua.d) * g);
      if (k === 'arm') {
        const wf = inv(fa.d);
        /* chia cẳng tay theo 4 mức xoắn */
        const t = fa.tr, KN = [0.2, 0.47, 0.73, 1.0], BN = ['fa', 'faA', 'faB', 'hand'];
        if (t <= KN[0]) put(B('fa', s), wf);
        else if (t >= 1) put(B('hand', s), wf);
        else for (let q = 1; q < 4; q++) if (t <= KN[q]) { const a = (t - KN[q - 1]) / (KN[q] - KN[q - 1]); put(B(BN[q - 1], s), wf * (1 - a)); put(B(BN[q], s), wf * a); break; }
        put(B('hand', s), inv(hd.d));
        if (!thumb) put(B('fing', s), inv(fg.d));
        /* đốt ngón: phần thuộc một ngón (xương đốt/xương bàn 1) chia trọng số giữa các đốt theo khoảng cách tới từng đốt (mượt ở khớp) */
        const fm = m.name.match(/(index|middle|ring|little) finger|thumb|first metacarpal/i);
        if (fm && J.fj) {
          const f = /thumb|first metacarpal/i.test(fm[0]) ? 'pol' : { index: 'idx', middle: 'mid', ring: 'rng', little: 'lit' }[fm[1].toLowerCase()], ch = J.fj[f][s];
          const src = f === 'pol' ? B('hand', s) : B('fing', s), tot = w.get(src) || 0;
          if (tot > 0) {
            const ws = [0, 1, 2].map(k => 1 / (segD(p, ch[k], ch[k + 1]).d ** 2 + 0.003 ** 2) ** 2), sw = ws[0] + ws[1] + ws[2];
            w.set(src, f === 'pol' ? tot * 0.15 : 0);
            ws.forEach((x, k) => put(BONES.indexOf(f + (k + 1) + (s === 0 ? 'L' : 'R')), tot * (f === 'pol' ? 0.85 : 1) * x / sw));
          }
        }
      }
    } else if (k === 'leg' || k === 'cross') {
      /* hông: phần chân so với chậu theo toạ độ dọc trục đùi (chuyển mượt trên ~16 cm),
         để vùng bẹn/mông không giãn dồn khi gập hông sâu; trong chân chia đùi/cẳng/bàn theo khoảng cách */
      const tm = lineD(p, J.hip[s], J.kn[s]).tm, leg = ss(-0.05, 0.11, tm);
      const a1 = inv(th.d), a2 = inv(sn.d), a3 = inv(ft.d), sum = a1 + a2 + a3;
      put(0, 1 - leg); put(B('th', s), leg * a1 / sum); put(B('sn', s), leg * a2 / sum); put(B('foot', s), leg * a3 / sum);
    } else put(0, 1);
    /* đai vai (xương đòn + xương vai): phần thân quanh vai theo xương "clav" (nâng khi dang tay) */
    const sd = p[0] * (s === 0 ? 1 : -1);
    const gc = (1 - ss(0.05, 0.13, segD(p, J.scj[s], J.acr[s]).d)) * ss(0.035, 0.075, sd) * (k === 'head' ? 0 : 1);
    if (gc > 0 && w.get(0)) { const t = w.get(0); w.set(0, t * (1 - gc)); put(B('clav', s), t * gc); }
    /* đổi pha trộn hai đoạn kề nhau sang đoạn – xương nửa góc – đoạn (phần gần có thể gồm 2 xương: thân + đai vai) */
    for (const [As, Bb, H] of [[[0, B('clav', s)], B('ua', s), B('shH', s)], [[0], B('th', s), B('hipH', s)], [[B('th', s)], B('sn', s), B('knH', s)], [[B('ua', s)], B('fa', s), B('elH', s)]]) {
      const wa = As.reduce((q, A) => q + (w.get(A) || 0), 0), wb = w.get(Bb) || 0; if (!wa || !wb) continue;
      const tot = wa + wb, a = wb / tot, keep = Math.max(0, 1 - 2 * a) * tot / wa;
      As.forEach(A => { if (w.get(A)) w.set(A, w.get(A) * keep); });
      w.set(Bb, tot * Math.max(0, 2 * a - 1)); put(H, tot * (1 - Math.abs(2 * a - 1)));
    }
    /* cơ delta: phần theo cánh tay chuyển sang xương "delt" (= cánh tay + co ngắn/phình theo góc dang) */
    if (m.key === 'sdelt') { /* vai giữa: một khối theo xương "delt" (cứng, co/phình), chỉ đầu bám tận chuyển dần sang cánh tay */
      const tq = lineD(p, J.sh[s], J.el[s]).tm, f = 1 - ss(0.09, 0.15, tq);
      w.clear(); put(B('delt', s), f); put(B('ua', s), 1 - f);
    }
    const arr = [...w.entries()].filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
    let sum = arr.reduce((a, e) => a + e[1], 0);
    /* bỏ ảnh hưởng quá nhỏ (<2%) */
    const kept = arr.filter(e => e[1] / sum > 0.02); sum = kept.reduce((a, e) => a + e[1], 0);
    cb(i, kept.map(e => e[0]), kept.map(e => e[1] / sum));
  }
}
