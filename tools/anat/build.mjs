/* Tiền xử lý nhân vật 3D (mục F + G).
   Nguồn: BodyParts3D 4.0 © DBCLS, CC BY 4.0 (dữ liệu thô không nằm trong repo).
   Chạy: node tools/anat/build.mjs [thư mục chứa atlas.json + body-*.bin]
   Ra:   vendor/anat/body.bin + vendor/anat/body.json
   Các bước: lớp nguồn (cơ nông + xương, cơ xô dựng thêm, trọng số skin) → da toàn thân bọc sát lớp cơ
   (dáng săn chắc, bụng 6 múi) → nhóm cơ + vân thớ + trọng số chuyển sang da → quần short → tóc, mắt, tai
   → giảm chi tiết → lượng tử hoá. Chỉ các lớp vẽ (da, quần, tóc, mắt) được ghi ra. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { MeshoptSimplifier as MS } from 'meshoptimizer';
import { openAtlas, SRC } from './src.mjs';
import { GROUPS, PICK, RENDER, BONE_TGT, norm } from './select.mjs';
import { buildLats } from './lats.mjs';
import { restJoints, BONES, skinWeights } from './rig.mjs';
import { rebuildHead, facePaint, cavityAO, hairline, hairFlow } from './face.mjs';
import { smoothRegions, signedSplit, fanFiber } from './regions.mjs';
import { weld, subdivide, normals, adjacency, boundary, smoothField, taubin, TriGrid, fiberFrames, outerShell, cutMesh, fillHoles, smoothBoundary } from './skin.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'vendor/anat');
const SKIN_TRIS = Number(process.env.ANAT_SKIN || 58000), SHORTS_TRIS = 8000;
const NB = BONES.length;
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);

await MS.ready;
const { parts, get } = openAtlas(SRC);
const P = n => get(parts.find(p => p.name === n));
const keys = Object.keys(GROUPS);

function simplifyMesh(m, keep, flags = []) {
  const remap = MS.generatePositionRemap(m.pos, 3);
  let idx = m.idx.map(i => remap[i]);
  const target = Math.max(90, Math.floor(idx.length * Math.min(1, keep) / 3) * 3);
  if (target < idx.length) { let [out] = MS.simplify(idx, m.pos, 3, target, 0.12, flags); if (out.length >= 36) idx = out; }
  return compact(m.pos, idx, m.nrm);
}
function compact(pos, idx, nrm, extra = {}) {
  const map = new Int32Array(pos.length / 3).fill(-1); let nv = 0;
  for (const i of idx) if (map[i] < 0) map[i] = nv++;
  const o = { pos: new Float32Array(nv * 3), idx: new Uint32Array(idx.length), map };
  if (nrm) o.nrm = new Float32Array(nv * 3);
  for (const k in extra) o[k] = new extra[k].constructor(nv * (extra[k].length / (pos.length / 3)));
  for (let i = 0; i < map.length; i++) if (map[i] >= 0) {
    const j = map[i];
    for (let c = 0; c < 3; c++) { o.pos[j * 3 + c] = pos[i * 3 + c]; if (nrm) o.nrm[j * 3 + c] = nrm[i * 3 + c] / (nrm instanceof Int16Array ? 32767 : 1); }
    for (const k in extra) { const d = extra[k].length / (pos.length / 3); for (let c = 0; c < d; c++) o[k][j * d + c] = extra[k][i * d + c]; }
  }
  for (let i = 0; i < idx.length; i++) o.idx[i] = map[idx[i]];
  return o;
}

/* ---------- 1. lớp nguồn + lớp vẽ phụ ---------- */
const srcs = [], deco = [];
for (const p of parts) {
  if (!/muscular|skeletal|connective|integumentary|sensory/.test(p.system)) continue;
  const n = norm(p.name), rule = PICK.find(r => r.re.test(n));
  if (!rule) continue;
  const m = get(p), side = p.bounds[0][0] + p.bounds[1][0] > 0 ? 1 : -1;
  const base = { name: n, full: p.name, key: rule.key, kind: rule.kind, side, mat: GROUPS[rule.key][2] };
  if (RENDER.has(rule.key)) {
    if (rule.key === 'hair' || rule.key === 'ear') { /* vỏ dày: giữ mặt ngoài */
      const w = weld(m.pos, m.idx, MS.generatePositionRemap(m.pos, 3)), keep = outerShell(w.pos, w.idx), o = [];
      for (let t = 0; t < keep.length; t++) if (keep[t]) o.push(w.idx[t * 3], w.idx[t * 3 + 1], w.idx[t * 3 + 2]);
      if (o.length > keep.length * 0.3) { const c = compact(w.pos, Uint32Array.from(o)); m.pos = c.pos; m.idx = c.idx; m.nrm = normals(c.pos, c.idx); }
    }
    const s = rule.key === 'lip' ? { pos: m.pos, idx: m.idx, nrm: Float32Array.from(m.nrm, v => v / 32767) } : simplifyMesh(m, rule.key === 'hair' && /hair of head/i.test(n) ? .45 : rule.keep);
    deco.push({ ...base, ...s });
  } else {
    srcs.push({ ...base, pos: m.pos, nrm: Float32Array.from(m.nrm, v => v / 32767), idx: m.idx, tgt: rule.key !== 'bone' || BONE_TGT.test(n) });
  }
}
const J = restJoints(P);
const under = srcs.filter(m => ['serr', 'abs', 'lowb', 'teres', 'infra'].includes(m.key) || /hip bone|vertebra|sacrum|scapula/i.test(m.name));
for (const s of [1, -1]) srcs.push({ name: 'latissimus dorsi', full: 'latissimus dorsi', key: 'lats', kind: 'lats', side: s, mat: 'm', tgt: true, ...buildLats(under, J, s) });
log('nguồn', srcs.length, 'phần');

/* trọng số trên lớp nguồn */
for (const m of srcs) {
  const n = m.pos.length / 3; m.wi = new Uint8Array(n * 4); m.ww = new Float32Array(n * 4);
  skinWeights(m, J, (i, ids, ws) => { for (let k = 0; k < 4; k++) { m.wi[i * 4 + k] = ids[k] || 0; m.ww[i * 4 + k] = ws[k] || 0; } });
}
const FR = fiberFrames(srcs);
const grid = new TriGrid(srcs, 0.02);
log('lưới tìm kiếm xong');

/* ---------- 2. da toàn thân ---------- */
const skinRaw = P('Skin');
let S = weld(skinRaw.pos, skinRaw.idx, MS.generatePositionRemap(skinRaw.pos, 3));
{ /* chỉ giữ mặt ngoài của vỏ da */
  const keep = outerShell(S.pos, S.idx), o = []; for (let t = 0; t < keep.length; t++) if (keep[t]) o.push(S.idx[t * 3], S.idx[t * 3 + 1], S.idx[t * 3 + 2]);
  log('mặt ngoài da', o.length / 3, '/', keep.length);
  const c = compact(S.pos, Uint32Array.from(o)); S = { pos: c.pos, idx: c.idx };
  /* lấp lỗ vùng thân/chi (bỏ qua mắt, miệng, mũi ở đầu) */
  const f = fillHoles(S.pos, S.idx, L => { let y = 0; for (const p of L) y += p[1] / L.length; return y < 1.45 && L.length < 400; });
  S = { pos: f.pos, idx: f.idx }; log('lấp lỗ da', f.filled);
  /* vùng sinh dục (luôn bị quần che): cắt bỏ rồi lấp bằng một đĩa phẳng → quần ở đáy là mặt căng, không gấp */
  const o2 = [];
  for (let t = 0; t < S.idx.length; t += 3) {
    const c = [0, 1, 2].map(k => (S.pos[S.idx[t] * 3 + k] + S.pos[S.idx[t + 1] * 3 + k] + S.pos[S.idx[t + 2] * 3 + k]) / 3);
    if (Math.abs(c[0]) < 0.045 && c[1] > 0.775 && c[1] < 0.885 && c[2] > -0.03) continue;
    o2.push(S.idx[t], S.idx[t + 1], S.idx[t + 2]);
  }
  const c2 = compact(S.pos, Uint32Array.from(o2));
  const f2 = fillHoles(c2.pos, c2.idx, L => { let x = 0, y = 0; for (const p of L) { x += Math.abs(p[0]) / L.length; y += p[1] / L.length; } return y > 0.7 && y < 0.9 && x < 0.06; });
  S = { pos: f2.pos, idx: f2.idx }; log('đĩa đáy quần', f2.filled);
}
/* vùng quần: từ cạp (ngang mào chậu, sau cao hơn trước) tới gấu (trên gối); tay buông cạnh đùi không tính */
const waistY = (x, z) => 0.995 + 0.012 * (z < J.pc[2] ? 1 : 0) - 0.01 * Math.max(0, z - 0.04) / 0.08;
/* gấu quần (K11): mặt phẳng vuông góc trục đùi ở ~37% từ hông xuống gối, nghiêng cho phía ngoài cao hơn phía trong ~3 cm.
   hemD(p) > 0: dưới gấu (đùi lộ ra) */
const HEM = [0, 1].map(s => {
  const hp = J.hip[s], kn = J.kn[s], d = [kn[0] - hp[0], kn[1] - hp[1], kn[2] - hp[2]], L = Math.hypot(...d), u = d.map(v => v / L), sx = s ? -1 : 1;
  const n0 = [u[0] + sx * 0.2, u[1], u[2]], ln = Math.hypot(...n0);
  return { c: hp.map((v, k) => v + u[k] * L * 0.37), n: n0.map(v => v / ln) };
});
const hemD = p => { const H = HEM[p[0] >= 0 ? 0 : 1]; return (p[0] - H.c[0]) * H.n[0] + (p[1] - H.c[1]) * H.n[1] + (p[2] - H.c[2]) * H.n[2]; };
const nearArm = p => { const s = p[0] >= 0 ? 0 : 1, a = J.el[s], b = J.tip[s], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / L2)); return Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t, p[2] - a[2] - d[2] * t) < 0.045 || (Math.abs(p[0]) > 0.205 && p[1] > 0.7); };
const regF = (pos, m1, m2) => { const n = pos.length / 3, f = new Float32Array(n); for (let i = 0; i < n; i++) { const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; f[i] = nearArm(p) ? -1 : Math.min(waistY(p[0], p[2]) - m1 - p[1], -hemD(p) - m2); } return f; };
S = subdivide(S.pos, S.idx);
/* ---------- đầu dựng mới (G3): mặt điêu khắc bằng SDF + tóc khối, nối liền da cổ ---------- */
/* nhãn cầu: tâm hộp bao mống mắt (trung bình đỉnh lệch vì lưới thưa), đối xứng hoá hai bên (K9: mặt cân đối) */
const EYES = (() => {
  const E = deco.filter(m => m.key === 'iris').map(ir => {
    const n = ir.pos.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], nn = [0, 0, 0];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], ir.pos[i * 3 + k]); hi[k] = Math.max(hi[k], ir.pos[i * 3 + k]); nn[k] += ir.nrm[i * 3 + k]; }
    const L = Math.hypot(...nn); for (let k = 0; k < 3; k++) nn[k] /= L; if (nn[2] < 0) for (let k = 0; k < 3; k++) nn[k] = -nn[k];
    return { iris: lo.map((v, k) => (v + hi[k]) / 2), nn };
  }).sort((a, b) => b.iris[0] - a.iris[0]);
  const ir = [(E[0].iris[0] - E[1].iris[0]) / 2, (E[0].iris[1] + E[1].iris[1]) / 2, (E[0].iris[2] + E[1].iris[2]) / 2];
  const nn = [(E[0].nn[0] - E[1].nn[0]) / 2, (E[0].nn[1] + E[1].nn[1]) / 2, (E[0].nn[2] + E[1].nn[2]) / 2], l = Math.hypot(...nn), r = 0.0118;
  return [1, -1].map(s => { const n = [nn[0] / l * s, nn[1] / l, nn[2] / l], c = [ir[0] * s, ir[1], ir[2]]; return { c: c.map((v, k) => v - n[k] * (r + 0.0009)), r, iris: c, nn: n }; });
})();
const LIPG = new TriGrid(deco.filter(m => m.key === 'lip'), 0.01);
/* màu tóc vẽ lên da quanh chân tóc: chuyển mềm ~6 mm (chân tóc ngắn), không viền cứng */
const HAIRPAINT = d => 0.8 * ss(-0.0075, 0.004, d) + 0.12 * ss(0, 0.004, d);
/* miệng: theo lưới môi gốc (khe miệng ở giữa viền môi, mặt trước môi) */
const MOUTH = (() => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const m of deco.filter(m => m.key === 'lip')) for (let i = 0; i < m.pos.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], m.pos[i + k]); hi[k] = Math.max(hi[k], m.pos[i + k]); }
  return { y: lo[1] + 0.0092, z: hi[2] - 0.004 }; })();
log('miệng', JSON.stringify(MOUTH));
const RH = rebuildHead(S, EYES, { mouth: MOUTH, log, dump: process.env.DUMP ? (o => { fs.writeFileSync('/tmp/g/head.json', JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, m]) => [k, { pos: Array.from(m.pos, v => +v.toFixed(5)), idx: Array.from(m.idx) }])))); process.exit(0); }) : null });
S = weld(RH.S.pos, RH.S.idx, MS.generatePositionRemap(RH.S.pos, 3));
if (process.env.HEADDUMP) { /* xem nhanh đầu (công cụ phát triển): da trên cổ + tóc + mắt */
  const sel = (m, y0) => { const o = []; for (let t = 0; t < m.idx.length; t += 3) if (m.pos[m.idx[t] * 3 + 1] > y0) o.push(m.idx[t], m.idx[t + 1], m.idx[t + 2]); const c = compact(m.pos, Uint32Array.from(o)); return { pos: Array.from(c.pos, v => +v.toFixed(5)), idx: Array.from(c.idx) }; };
  const FMd = RH.M, HLd = hairline(FMd), sk = sel(S, 1.38), fp = facePaint(Float32Array.from(sk.pos), FMd, LIPG);
  sk.paint = Array.from({ length: sk.pos.length / 3 }, (_, i) => [+fp.lip[i].toFixed(2), +Math.max(fp.brow[i], 0.8 * fp.lash[i], HAIRPAINT(HLd([sk.pos[i * 3], sk.pos[i * 3 + 1], sk.pos[i * 3 + 2]]))).toFixed(2)]);
  fs.writeFileSync(process.env.HEADDUMP, JSON.stringify({ skin: sk, hair: sel(RH.hair, 0), eyes: EYES, iris: deco.filter(m => m.key === 'iris').map(m => ({ pos: Array.from(m.pos), idx: Array.from(m.idx) })), ears: deco.filter(m => m.key === 'ear').map(m => ({ pos: Array.from(m.pos), idx: Array.from(m.idx) })) }));
  log('HEADDUMP xong'); process.exit(0);
}
const FM = RH.M, HL = hairline(FM);
/* đường nối cổ (đầu dựng lại ↔ da thân ở y = 1,455): làm trơn dải ±1,5 cm cho liền mạch */
{ const An = adjacency(S.pos.length / 3, S.idx); taubin(S.pos, An, 20, Float32Array.from({ length: S.pos.length / 3 }, (_, i) => Math.exp(-(((S.pos[i * 3 + 1] - 1.455) / 0.011) ** 2)))); }
let nv = S.pos.length / 3, SN = normals(S.pos, S.idx);
const A = adjacency(nv, S.idx);
log('da', nv, 'đỉnh', S.idx.length / 3, 'tam giác');

const sideOf = x => x >= 0 ? 0 : 1;
const v3 = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
function handFade(p) { /* 1 = thân/tay, 0 = bàn tay (giữ nguyên da) */
  const s = sideOf(p[0]), e = J.el[s], w = J.wr[s], d = [w[0] - e[0], w[1] - e[1], w[2] - e[2]], L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  const t = ((p[0] - e[0]) * d[0] + (p[1] - e[1]) * d[1] + (p[2] - e[2]) * d[2]) / L2;
  const r = Math.hypot(p[0] - e[0] - d[0] * t, p[1] - e[1] - d[1] * t, p[2] - e[2] - d[2] * t);
  return r < 0.07 ? 1 - ss(0.9, 1.0, t) : 1;
}
const DISP = new Float32Array(nv * 3), WSH = new Float32Array(nv);
const W = new Float32Array(nv * NB), GID = new Uint8Array(nv), FIB = new Float32Array(nv);
const gSkin = keys.indexOf('skin');
const ROLEK = new Set(['chest', 'fdelt', 'sdelt', 'rdelt', 'traps', 'lats', 'tri', 'bi', 'quad', 'glute', 'gmed', 'ham', 'lowb', 'calf']);
for (let i = 0; i < nv; i++) {
  const p = v3(S.pos, i), n = v3(SN, i);
  const agree = (t, lim) => grid.Nm[t * 3] * n[0] + grid.Nm[t * 3 + 1] * n[1] + grid.Nm[t * 3 + 2] * n[2] > lim;
  const ht = grid.query(p[0], p[1], p[2], t => srcs[grid.mesh[t]].tgt && agree(t, .25), 3);
  let w = handFade(p) * (1 - ss(1.43, 1.455, p[1])) * ss(0.07, 0.11, p[1]);
  if (ht) {
    const tm = srcs[grid.mesh[ht.t]], o = ht.t * 3;
    /* pháp tuyến nội suy tại điểm gần nhất */
    const qn = [0, 0, 0]; for (let k = 0; k < 3; k++) { const v = grid.vid[o + k]; for (let c = 0; c < 3; c++) qn[c] += tm.nrm[v * 3 + c] * ht.b[k]; }
    const l = Math.hypot(...qn) || 1, off = 0.003;
    const tg = ht.p.map((x, c) => x + qn[c] / l * off), d = tg.map((x, c) => x - p[c]), dist = Math.hypot(...d);
    w *= 0.93 * (1 - ss(0.035, 0.06, dist));
    for (let c = 0; c < 3; c++) DISP[i * 3 + c] = d[c] * w;
  } else w = 0;
  WSH[i] = w;
  /* nguồn cho trọng số/nhóm cơ: lớp nông nếu gần, không thì bất kỳ phần nào gần nhất */
  const h = ht && ht.d < 0.05 ? ht : grid.query(p[0], p[1], p[2], t => agree(t, -.2), 5) || grid.query(p[0], p[1], p[2], () => true, 8);
  if (!h) continue;
  const m = srcs[grid.mesh[h.t]], o = h.t * 3;
  for (let k = 0; k < 3; k++) { const v = grid.vid[o + k]; for (let q = 0; q < 4; q++) W[i * NB + m.wi[v * 4 + q]] += m.ww[v * 4 + q] * h.b[k]; }
  GID[i] = m.mat === 'm' ? keys.indexOf(m.key) : gSkin;
  /* ưu tiên cơ có vai trò tập (ngực, vai, lưng, tay, chân) nếu nằm gần ngang cơ vừa tìm (cơ nông phủ lên) */
  if (!ROLEK.has(m.key)) { const h2 = grid.query(p[0], p[1], p[2], t => ROLEK.has(srcs[grid.mesh[t]].key) && agree(t, -.2), 2); if (h2 && h2.d < h.d + 0.012) GID[i] = keys.indexOf(srcs[grid.mesh[h2.t]].key); }
  const f = FR.get(m.key + (m.side > 0 ? 'L' : 'R'));
  if (f) FIB[i] = (p[0] - f.c[0]) * f.a2[0] + (p[1] - f.c[1]) * f.a2[1] + (p[2] - f.c[2]) * f.a2[2];
}
log('bọc co + chuyển trọng số');
smoothField(DISP, 3, A, 4, .5);
for (let i = 0; i < nv * 3; i++) S.pos[i] += DISP[i];
const smask = Float32Array.from(WSH, w => w > 0.05 ? 0.7 : 0);
taubin(S.pos, A, 2, smask);


/* ---------- 3. bụng 6 múi (BodyParts3D không có cơ thẳng bụng) ---------- */
SN = normals(S.pos, S.idx);
const gAbs = keys.indexOf('abs');
for (let i = 0; i < nv; i++) {
  const [x, y, z] = v3(S.pos, i), nz = SN[i * 3 + 2];
  if (z < 0 || nz < 0.25 || Math.abs(x) > 0.11 || y < 0.93 || y > 1.28) continue;
  const ax = Math.abs(x);
  const m = ss(0.25, 0.55, nz) * (1 - ss(0.085, 0.105, ax)) * ss(0.93, 0.98, y) * (1 - ss(1.235, 1.27, y));
  let d = 0.0035 * Math.cos(Math.min(1, ax / 0.085) * Math.PI / 2); /* cơ nhô nhẹ */
  d -= 0.0038 * Math.exp(-((ax / 0.0065) ** 2)); /* đường trắng giữa */
  d -= 0.0028 * Math.exp(-(((ax - 0.083) / 0.009) ** 2)); /* đường bán nguyệt */
  for (const yi of [1.195, 1.125, 1.055]) d -= 0.0030 * Math.exp(-(((y - yi + 0.012 * (ax / 0.08) ** 2) / 0.0065) ** 2)) * (1 - ss(0.07, 0.09, ax));
  d *= m;
  for (let c = 0; c < 3; c++) S.pos[i * 3 + c] += SN[i * 3 + c] * d;
  if (m > 0.5 && y < 1.215 && !ROLEK.has(keys[GID[i]])) GID[i] = gAbs;
}
/* eo gọn hơn (chữ V) — chỉ dời theo phương ngang quanh trục thân, không đụng khớp */
for (let i = 0; i < nv; i++) {
  const y = S.pos[i * 3 + 1], x = S.pos[i * 3];
  if (Math.abs(x) > 0.2) continue;
  const waist = ss(0.95, 1.05, y) * (1 - ss(1.12, 1.22, y));
  S.pos[i * 3] *= 1 - 0.05 * waist; S.pos[i * 3 + 2] = J.pc[2] + (S.pos[i * 3 + 2] - J.pc[2]) * (1 - 0.03 * waist);
}
taubin(S.pos, A, 1, smask);
SN = normals(S.pos, S.idx);

/* da thân dưới nách (mặt bên thân, cơ xô) không theo cánh tay */
{
  const armB = BONES.map((b, j) => /^(ua|shH|delt|elH)/.test(b) ? j : -1).filter(j => j >= 0), gL = keys.indexOf('lats');
  for (let i = 0; i < nv; i++) {
    const [x, y] = v3(S.pos, i);
    const f = Math.max((1 - ss(1.19, 1.245, y)) * (1 - ss(0.148, 0.158, Math.abs(x))) * ss(0.8, 0.85, y), GID[i] === gL ? 1 - ss(1.21, 1.27, y) : 0);
    if (f <= 0) continue;
    let mv = 0; for (const j of armB) { mv += W[i * NB + j] * f; W[i * NB + j] *= 1 - f; } W[i * NB] += mv;
  }
}
/* da trên cạp quần (eo, mông nhỡ trên) theo chậu, không theo đùi */
{
  const legB = BONES.map((b, j) => /^(th|sn|foot|hipH|knH)/.test(b) ? j : -1).filter(j => j >= 0);
  for (let i = 0; i < nv; i++) {
    const [x, y, z] = v3(S.pos, i); if (Math.abs(x) > 0.2 || y > 1.12) continue;
    const f = ss(0.955, 1.0, y); if (f <= 0) continue;
    let mv = 0; for (const j of legB) { mv += W[i * NB + j] * f; W[i * NB + j] *= 1 - f; } W[i * NB] += mv;
  }
}
/* đầu cứng theo xương đầu: trên cằm/gáy chỉ xương đầu, chuyển dần ở cổ (nghiêng theo mặt cổ trước thấp, sau cao) */
{
  const HB = BONES.indexOf('head');
  for (let i = 0; i < nv; i++) {
    const [x, y, z] = v3(S.pos, i), yh = 1.47 - 0.015 * ss(0.02, -0.06, z), f = ss(yh - 0.02, yh + 0.13, y);
    if (f <= 0) continue;
    for (let b = 0; b < NB; b++) W[i * NB + b] *= 1 - f;
    let s2 = 0; for (let b = 0; b < NB; b++) s2 += W[i * NB + b];
    W[i * NB + HB] += f * Math.max(s2 / Math.max(1e-6, 1 - f), 1);
  }
}
/* đốt ngón (K2): trọng số "ngón chung" chia cho 3 đốt của ngón gần nhất; ngón cái lấy phần bàn tay quanh chuỗi xương ngón cái */
{
  const segD = (p, a, b) => { const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
    const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L2)); return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t); };
  const FG = ['idx', 'mid', 'rng', 'lit'];
  let nf = 0, np = 0;
  for (let i = 0; i < nv; i++) {
    const p = v3(S.pos, i); if (p[1] > 1.0 || Math.abs(p[0]) < 0.2) continue;
    const s = sideOf(p[0]), S2 = s ? 'R' : 'L', bF = BONES.indexOf('fing' + S2), bH = BONES.indexOf('hand' + S2);
    const wf = W[i * NB + bF];
    if (wf > 0) {
      let best = null, bd = 1e9; for (const f of FG) { const ch = J.fj[f][s]; const d = Math.min(segD(p, ch[0], ch[1]), segD(p, ch[1], ch[2]), segD(p, ch[2], ch[3])); if (d < bd) { bd = d; best = ch.f = f; best = f; } }
      const ch = J.fj[best][s], ws = [0, 1, 2].map(k => 1 / (segD(p, ch[k], ch[k + 1]) ** 2 + 0.004 ** 2) ** 2), sw = ws[0] + ws[1] + ws[2];
      W[i * NB + bF] = 0; ws.forEach((x, k) => { W[i * NB + BONES.indexOf(best + (k + 1) + S2)] += wf * x / sw; }); nf++;
    }
    const ch = J.fj.pol[s], dp = Math.min(segD(p, ch[1], ch[2]), segD(p, ch[2], ch[3])), d1 = segD(p, ch[0], ch[1]);
    const a = Math.max((1 - ss(0.009, 0.02, dp)), 0.7 * (1 - ss(0.012, 0.025, d1)) * ss(0.2, 0.8, ((p[0] - ch[0][0]) * (ch[1][0] - ch[0][0]) + (p[1] - ch[0][1]) * (ch[1][1] - ch[0][1]) + (p[2] - ch[0][2]) * (ch[1][2] - ch[0][2])) / ((ch[1][0] - ch[0][0]) ** 2 + (ch[1][1] - ch[0][1]) ** 2 + (ch[1][2] - ch[0][2]) ** 2)));
    const wh = W[i * NB + bH] * a;
    if (wh > 0 && dp < 0.03) {
      const ws = [0, 1, 2].map(k => 1 / (segD(p, ch[k], ch[k + 1]) ** 2 + 0.005 ** 2) ** 2), sw = ws[0] + ws[1] + ws[2];
      W[i * NB + bH] -= wh; ws.forEach((x, k) => { W[i * NB + BONES.indexOf('pol' + (k + 1) + S2)] += wh * x / sw; }); np++;
    }
  }
  log('đốt ngón: đỉnh ngón', nf, 'ngón cái', np);
}
/* trọng số: làm mượt trên da, giữ 4 xương lớn nhất */
smoothField(W, NB, A, 3, .5);
/* dưới nách: tách da theo mặt phẳng dọc giữa mặt bên thân và mặt trong cánh tay (chuyển mượt ±1,5 cm)
   — da thân không bị kéo theo tay, da tay không bị giữ lại ở thân khi dang tay */
{
  const armB = BONES.map((b, j) => /^(ua|shH|delt|elH)/.test(b) ? j : -1).filter(j => j >= 0);
  for (let i = 0; i < nv; i++) {
    const [x, y, z] = v3(S.pos, i), s = sideOf(x), sh = J.sh[s];
    if (y > 1.3 || y < 1.0 || Math.abs(z - sh[2]) > 0.075 || Math.abs(x) < 0.12) continue;
    /* mặt hướng sang bên (pháp tuyến ±x) phân theo hướng: hướng ra ngoài = thân, hướng vào trong = cánh tay;
       mặt hướng trước/sau phân theo vị trí so với mặt phẳng ngăn */
    const xs = 0.153 + 0.022 * ss(1.19, 1.28, y), nx = SN[i * 3] * (s ? -1 : 1), wn = ss(0.15, 0.4, Math.abs(nx)) * (1 - ss(1.2, 1.26, y));
    const el = J.el[s], tt = Math.max(0, Math.min(1, (sh[1] - y) / (sh[1] - el[1]))), axX = Math.abs(sh[0] + (el[0] - sh[0]) * tt);
    const a = Math.abs(x) > axX - 0.005 ? 1 : wn * ss(0.2, -0.2, nx) + (1 - wn) * ss(-0.012 - 0.03 * ss(1.18, 1.26, y), 0.012 + 0.01 * ss(1.18, 1.26, y), Math.abs(x) - xs);
    const k = 1 - ss(1.25, 1.3, y); /* trên đỉnh hõm nách: giữ trọng số cũ */
    let A0 = 0, T0 = 0; for (const j of armB) A0 += W[i * NB + j]; const cl = BONES.indexOf(s ? 'clavR' : 'clavL'); T0 = W[i * NB] + W[i * NB + cl];
    const tot = A0 + T0; if (tot <= 0) continue;
    const wantA = tot * (k * a + (1 - k) * A0 / tot), wantT = tot - wantA;
    if (A0 > 1e-6) for (const j of armB) W[i * NB + j] *= wantA / A0; else W[i * NB + BONES.indexOf(s ? 'uaR' : 'uaL')] = wantA;
    if (T0 > 1e-6) { W[i * NB] *= wantT / T0; W[i * NB + cl] *= wantT / T0; } else W[i * NB] = wantT;
  }
}
/* hõm nách: làm mượt mạnh trọng số trong vùng vòm nách để da giãn đều trên vùng rộng (không dồn vào một dải) */
{
  const mask = new Float32Array(nv), R = 0.14, IT = 120;
  for (let i = 0; i < nv; i++) {
    const [x, y, z] = v3(S.pos, i), s = sideOf(x), c = [J.sh[s][0] * 1.02, J.sh[s][1] - 0.13, J.sh[s][2] - 0.02];
    mask[i] = 1 - ss(R * 0.5, R, Math.hypot(x - c[0], (y - c[1]) * 0.7, z - c[2]));
  }
  smoothField(W, NB, A, IT, .5, mask);
  /* mặt sau đỉnh vai (vai sau – tay sau): giãn đều khi đưa tay ra trước rồi khép (nguc|d) */
  const m2 = new Float32Array(nv);
  for (let i = 0; i < nv; i++) { const [x, y, z] = v3(S.pos, i), s = sideOf(x), c = [J.sh[s][0], J.sh[s][1] - 0.04, J.sh[s][2] - 0.07]; m2[i] = 1 - ss(0.03, 0.065, Math.hypot(x - c[0], y - c[1], z - c[2])); }
  smoothField(W, NB, A, 60, .5, m2);
  /* cổ (nối đầu dựng lại với thân): trọng số đầu–cổ–thân chuyển đều trên cả dải cổ */
  smoothField(W, NB, A, 90, .5, Float32Array.from({ length: nv }, (_, i) => { const y = S.pos[i * 3 + 1], z = S.pos[i * 3 + 2]; return ss(1.42, 1.46, y) * (1 - ss(1.56 + 0.03 * ss(0, -0.06, z), 1.61, y)); }));
}
const SI = new Uint8Array(nv * 4), SWf = new Float32Array(nv * 4);
for (let i = 0; i < nv; i++) {
  const row = []; for (let b = 0; b < NB; b++) if (W[i * NB + b] > 1e-4) row.push([b, W[i * NB + b]]);
  row.sort((a, b) => b[1] - a[1]); const top = row.slice(0, 4); let s = top.reduce((a, e) => a + e[1], 0);
  if (!s) { top.push([0, 1]); s = 1; }
  top.forEach((e, k) => { SI[i * 4 + k] = e[0]; SWf[i * 4 + k] = e[1] / s; });
}
/* màu môi, lông mày (theo mô hình mặt) */
const FP = facePaint(S.pos, FM, LIPG), LIP = FP.lip;
smoothField(LIP, 1, A, 1, .5); smoothField(FP.brow, 1, A, 1, .5); smoothField(FP.lash, 1, A, 1, .5);
/* nhóm cơ trên da: lọc đa số theo lân cận (biên cơ gọn, không lốm đốm) */
function majority(G, Ad, n, its) {
  for (let it = 0; it < its; it++) {
    const H = G.slice();
    for (let i = 0; i < n; i++) {
      const c = new Map(); c.set(G[i], 1.5);
      for (let j = Ad.off[i]; j < Ad.off[i + 1]; j++) c.set(G[Ad.nb[j]], (c.get(G[Ad.nb[j]]) || 0) + 1);
      let best = G[i], bv = 0; for (const [g, v] of c) if (v > bv) { bv = v; best = g; } H[i] = best;
    }
    G.set(H);
  }
}
/* độ gần biên cơ (1 ở đường ranh giữa hai cơ, giảm dần trong ~1 cm): dùng vẽ rãnh + khối cơ */
function edgeField(G, Ad, n, pos) {
  const E = new Float32Array(n);
  for (let i = 0; i < n; i++) for (let j = Ad.off[i]; j < Ad.off[i + 1]; j++) if (G[Ad.nb[j]] !== G[i]) { E[i] = 1; break; }
  /* khoảng cách trắc địa xấp xỉ (Dijkstra đơn giản trên cạnh) tới biên */
  const D = new Float32Array(n).fill(1e9), q = []; for (let i = 0; i < n; i++) if (E[i]) { D[i] = 0; q.push(i); }
  for (let it = 0; it < 30 && q.length; it++) {
    const nq = [];
    for (const i of q) for (let j = Ad.off[i]; j < Ad.off[i + 1]; j++) { const k = Ad.nb[j], d = D[i] + Math.hypot(pos[i * 3] - pos[k * 3], pos[i * 3 + 1] - pos[k * 3 + 1], pos[i * 3 + 2] - pos[k * 3 + 2]); if (d < D[k] && d < 0.03) { D[k] = d; nq.push(k); } }
    q.length = 0; q.push(...new Set(nq));
  }
  return Float32Array.from(D, d => 1 - ss(0, 0.022, d));
}
majority(GID, A, nv, 3);
/* ---------- 3b. biên vùng cơ mượt (mục K5): đường biên trơn + khoảng cách tới biên, nhãn bên kia biên ---------- */
const DMAX = 0.0255;
const RG = smoothRegions(GID, A, S.pos, { its: 60, maxD: DMAX, bias: { [keys.indexOf('lats')]: i => 0.2 * ss(1.12, 1.2, S.pos[i * 3 + 1]) - 0.06 * (1 - ss(1.0, 1.08, S.pos[i * 3 + 1])) } }), GID2 = RG.O, RD = RG.D;
log('biên vùng cơ mượt');
/* cơ ngực lớn: bó đòn / bó ức (theo phần nguồn gần nhất), điểm hội tụ thớ = đầu gân ngoài cùng (nách – đầu xương cánh tay) */
const gChest = keys.indexOf('chest');
const PEC = { part: new Uint8Array(nv), mask: new Uint8Array(nv), ins: [], c: [] };
{
  for (const s of [1, -1]) {
    const pts = []; for (const m of srcs) if (m.key === 'chest' && m.side === s) for (let i = 0; i < m.pos.length; i += 3) pts.push([m.pos[i], m.pos[i + 1], m.pos[i + 2]]);
    pts.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]));
    const top = pts.slice(0, Math.max(10, Math.round(pts.length * 0.03))), c = [0, 0, 0];
    for (const q of top) for (let k = 0; k < 3; k++) c[k] += q[k] / top.length;
    PEC.ins.push(c);
  }
  const acc = [[0, 0, 0, 0], [0, 0, 0, 0]];
  for (let i = 0; i < nv; i++) {
    if (GID[i] !== gChest) continue;
    const p = v3(S.pos, i), h = grid.query(p[0], p[1], p[2], t => srcs[grid.mesh[t]].key === 'chest', 3);
    PEC.mask[i] = 1; PEC.part[i] = h && /clavicular/i.test(srcs[grid.mesh[h.t]].name) ? 0 : 1;
    const a = acc[sideOf(p[0])]; a[0] += p[0]; a[1] += p[1]; a[2] += p[2]; a[3]++;
  }
  PEC.c = acc.map(a => [a[0] / a[3], a[1] / a[3], a[2] / a[3]]);
  log('ngực: điểm hội tụ', JSON.stringify(PEC.ins.map(c => c.map(v => +v.toFixed(3)))), 'tâm', JSON.stringify(PEC.c.map(c => c.map(v => +v.toFixed(3)))));
}
/* đường ranh bó đòn / bó ức: khoảng cách có dấu (dương phía bó đòn) */
const PSPLIT = signedSplit(PEC.part, A, S.pos, PEC.mask);
/* toạ độ vân thớ theo nhóm cơ cuối cùng của đỉnh (sau khi ưu tiên/lọc); ngực lớn: quạt hội tụ về nách */
for (let i = 0; i < nv; i++) {
  const k = keys[GID[i]], p = v3(S.pos, i), f = FR.get(k + (p[0] >= 0 ? 'L' : 'R')) || (k === 'glute' && FR.get('gmed' + (p[0] >= 0 ? 'L' : 'R')));
  if (GID[i] === gChest) FIB[i] = fanFiber(p, PEC.ins, 0.11, PEC.part[i] === 0 ? 0.0042 : 0) || 1e-4;
  else if (f) FIB[i] = (p[0] - f.c[0]) * f.a2[0] + (p[1] - f.c[1]) * f.a2[1] + (p[2] - f.c[2]) * f.a2[2] || 1e-4;
}
const EDGE = Float32Array.from(RD, d => 1 - ss(0, 0.022, d));
/* khối ngực: căng đầy, gờ dưới ngực + nếp dưới, rãnh giữa ngực (dịch theo pháp tuyến, làm mượt) */
{
  const CH = Float32Array.from(GID, g => g === gChest ? 1 : 0); smoothField(CH, 1, A, 6, .5);
  const DP = new Float32Array(nv), CREASE = new Float32Array(nv);
  for (let i = 0; i < nv; i++) {
    const [x, y, z] = v3(S.pos, i), nz = SN[i * 3 + 2], s = sideOf(x), c = PEC.c[s];
    if (nz < 0 || y < 1.05 || y > 1.45) continue;
    const sc = GID[i] === gChest ? RD[i] : GID2[i] === gChest ? -RD[i] : -DMAX;
    const front = ss(0.15, 0.5, nz), wl = 1 - ss(c[1] - 0.035, c[1] + 0.015, y), wm = ss(0.012, 0.035, Math.abs(x));
    const wlat = 1 - ss(Math.abs(c[0]) + 0.05, Math.abs(c[0]) + 0.08, Math.abs(x));
    let d = 0.0042 * ss(0, 0.035, sc) * (0.55 + 0.45 * wl) * wlat;
    d += 0.0018 * Math.exp(-(((sc - 0.009) / 0.008) ** 2)) * wl * wm;
    const cr = Math.exp(-(((sc + 0.004) / 0.0065) ** 2)) * wl * wm * (sc < 0.004 ? 1 : 0);
    d -= 0.0024 * cr; CREASE[i] = cr * front;
    d -= 0.0026 * Math.exp(-((x / 0.0075) ** 2)) * ss(0.3, 0.8, CH[i]) * (1 - ss(1.39, 1.42, y));
    DP[i] = d * front;
  }
  smoothField(DP, 1, A, 4, .5);
  for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) S.pos[i * 3 + c] += SN[i * 3 + c] * DP[i];
  PEC.crease = CREASE;
  log('khối ngực, rãnh giữa, nếp dưới');
}
/* màu tóc vẽ lên da: dưới khối tóc + lông mày; bóng mềm vùng đầu */
const HAIRF = new Float32Array(nv);
for (let i = 0; i < nv; i++) HAIRF[i] = Math.max(FP.brow[i], 0.8 * FP.lash[i], HAIRPAINT(HL(v3(S.pos, i))));
/* bóng tối nướng sẵn ở khe (mục K7): đầu (hốc mắt, dưới mũi/môi/hàm) + thân 2 cỡ (rãnh cơ nhỏ; hõm lớn: nách, dưới ngực, cổ, khuỷu) */
SN = normals(S.pos, S.idx);
const HM = Float32Array.from({ length: nv }, (_, i) => ss(1.44, 1.48, S.pos[i * 3 + 1])), BM = Float32Array.from(HM, h => 1 - h);
const AOh = cavityAO(S, A, HM), AOs = cavityAO(S, A, BM, 0.0035, 25), AOl = cavityAO(S, A, BM, 0.012, 160);
const AO = new Float32Array(nv);
for (let i = 0; i < nv; i++) AO[i] = Math.min(1, Math.max(AOh[i], 0.3 * AOs[i] + 0.75 * AOl[i], 0.55 * PEC.crease[i]));
/* làm mượt (lưới da sau giảm chi tiết thưa hơn: tránh lốm đốm) */
smoothField(AO, 1, A, 8, .5, BM);
/* sắc độ da (mục K8): ửng hồng (má, mũi, khuỷu, gối, khớp ngón) + lòng bàn tay/bàn chân sáng hơn */
const BLUSH = new Float32Array(nv), PALM = new Float32Array(nv);
{
  const ey = (EYES[0].c[1] + EYES[1].c[1]) / 2, fz = (EYES[0].c[2] + EYES[1].c[2]) / 2 + EYES[0].r;
  const ball = (p, c, r0, r1) => 1 - ss(r0, r1, Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]));
  for (let i = 0; i < nv; i++) {
    const p = v3(S.pos, i), n = v3(SN, i), s = sideOf(p[0]), sx = s ? -1 : 1;
    let b = 0;
    if (p[1] > 1.45) {
      for (const e of EYES) b = Math.max(b, 0.85 * ball(p, [e.c[0] + Math.sign(e.c[0]) * 0.008, e.c[1] - 0.031, e.c[2] + 0.008], 0.006, 0.026));
      b = Math.max(b, 0.45 * ball(p, [0, ey - 0.036, fz + 0.026], 0.004, 0.016), 0.3 * ball(p, [0, ey - 0.098, fz + 0.004], 0.004, 0.02));
    }
    const el = J.el[s], kn = J.kn[s], mc = J.mcp[s], pl = J.palm[s], tp = J.tip[s];
    if (n[2] < -0.1) b = Math.max(b, 0.55 * ball(p, [el[0], el[1] - 0.01, el[2] - 0.02], 0.01, 0.045) * ss(-0.1, -0.5, n[2]));
    if (n[2] > 0.2) b = Math.max(b, 0.5 * ball(p, [kn[0], kn[1] + 0.005, kn[2] + 0.04], 0.012, 0.055) * ss(0.2, 0.6, n[2]));
    const dorsal = -(n[0] * pl[0] + n[1] * pl[1] + n[2] * pl[2]);
    b = Math.max(b, 0.6 * ball(p, mc, 0.006, 0.028) * ss(0.1, 0.5, dorsal), 0.45 * ball(p, tp, 0.004, 0.03));
    if (p[1] < 0.07 && p[2] > 0.08) b = Math.max(b, 0.35 * ss(0.08, 0.14, p[2]));
    BLUSH[i] = b;
    /* lòng bàn tay: qua cổ tay, mặt hướng theo pháp tuyến lòng bàn tay */
    const w = J.wr[s], fa = [mc[0] - w[0], mc[1] - w[1], mc[2] - w[2]], L2 = fa[0] ** 2 + fa[1] ** 2 + fa[2] ** 2;
    const t = ((p[0] - w[0]) * fa[0] + (p[1] - w[1]) * fa[1] + (p[2] - w[2]) * fa[2]) / L2, facing = n[0] * pl[0] + n[1] * pl[1] + n[2] * pl[2];
    PALM[i] = Math.max(ss(-0.2, 0.15, t) * ss(0.05, 0.45, facing) * (Math.abs(p[0]) > 0.17 ? 1 : 0), p[1] < 0.03 ? ss(-0.3, -0.7, n[1]) : 0);
  }
  smoothField(BLUSH, 1, A, 3, .5); smoothField(PALM, 1, A, 3, .5);
}
log('bụng, eo, trọng số, môi, biên cơ');

/* ---------- 4. quần short (K11): ống vải liền bọc ngoài da vùng hông–đùi ----------
   Bản sao da vùng quần (cạp → gấu vuông góc trục đùi), vải căng qua khe (làm mượt + đẩy ra ngoài da, không theo rãnh cơ),
   cắt lại mép gọn, viền gấu gập + cạp có độ dày, trọng số = trọng số da ngay dưới (vải đi cùng da, không tách khi ngồi/nằm). */
/* vùng đáy quần trên da (bị quần che): kéo phẳng thành màng căng → vải không ôm theo khối sinh dục, không gấp */
{
  const m = Float32Array.from({ length: nv }, (_, i) => { const x = S.pos[i * 3], y = S.pos[i * 3 + 1], z = S.pos[i * 3 + 2];
    return (1 - ss(0.04, 0.07, Math.abs(x))) * ss(0.75, 0.78, y) * (1 - ss(0.9, 0.95, y)) * ss(-0.08, -0.03, z); });
  smoothField(S.pos, 3, A, 160, .5, m);
}
const SHB = cutMesh(S.pos, S.idx, regF(S.pos, 0, 0));
const keepTri = [];
{ const f = regF(S.pos, 0.014, 0.022), f0 = regF(S.pos, 0, 0);
  /* da trong đáy quần sát đường giữa (vải ở đây trộn trọng số hai đùi): bỏ luôn tới mép gấu để da không trồi qua vải khi dạng chân */
  const crotch = t => { let x = 0, y = 0; for (let k = 0; k < 3; k++) { x += Math.abs(S.pos[S.idx[t + k] * 3]) / 3; y += S.pos[S.idx[t + k] * 3 + 1] / 3; } return x < 0.04 && y > 0.68 && y < 0.86 && f0[S.idx[t]] > 0 && f0[S.idx[t + 1]] > 0 && f0[S.idx[t + 2]] > 0; };
  for (let t = 0; t < S.idx.length; t += 3) if (!(f[S.idx[t]] > 0 && f[S.idx[t + 1]] > 0 && f[S.idx[t + 2]] > 0) && !crotch(t)) keepTri.push(S.idx[t], S.idx[t + 1], S.idx[t + 2]); }
let SH;
{
  const w0 = weld(SHB.pos, SHB.idx, MS.generatePositionRemap(SHB.pos, 3));
  { /* bỏ mảnh vụn (thành phần liên thông nhỏ) */
    const n0 = w0.pos.length / 3, par = Int32Array.from({ length: n0 }, (_, i) => i), f = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
    for (let t = 0; t < w0.idx.length; t += 3) { par[f(w0.idx[t])] = f(w0.idx[t + 1]); par[f(w0.idx[t + 1])] = f(w0.idx[t + 2]); }
    const cnt = new Map(); for (let t = 0; t < w0.idx.length; t += 3) { const r = f(w0.idx[t]); cnt.set(r, (cnt.get(r) || 0) + 1); }
    const o = []; for (let t = 0; t < w0.idx.length; t += 3) if (cnt.get(f(w0.idx[t])) > 500) o.push(w0.idx[t], w0.idx[t + 1], w0.idx[t + 2]);
    const c = compact(w0.pos, Uint32Array.from(o)); w0.pos = c.pos; w0.idx = c.idx;
  }
  { /* lỗ trong vùng quần (không nằm trên đường cắt cạp/gấu): lấp kín */
    const onCut = q => Math.abs(Math.min(waistY(q[0], q[2]) - q[1], -hemD(q))) < 0.003 || nearArm(q);
    const f = fillHoles(w0.pos, w0.idx, L => L.filter(onCut).length < L.length * 0.6);
    w0.pos = f.pos; w0.idx = f.idx; log('quần: lấp lỗ', f.filled);
  }
  SH = subdivide(w0.pos, w0.idx);
  let n = SH.pos.length / 3, A2 = adjacency(n, SH.idx), bd = boundary(n, SH.idx);
  let base = SH.pos.slice(), baseN = normals(SH.pos, SH.idx);
  const SNc = normals(S.pos, S.idx), col = new TriGrid([{ pos: S.pos, nrm: SNc, idx: S.idx }], 0.02);
  /* phía của tam giác da (đùi trái/phải; 0 = sát đường giữa): vải của đùi này không bị đùi kia đẩy */
  const TSX = new Int8Array(S.idx.length / 3); for (let t = 0; t < TSX.length; t++) { const x = (S.pos[S.idx[t * 3] * 3] + S.pos[S.idx[t * 3 + 1] * 3] + S.pos[S.idx[t * 3 + 2] * 3]) / 3; TSX[t] = Math.abs(x) < 0.006 ? 0 : Math.sign(x); }
  /* vải: làm mượt (căng) rồi đẩy ra ngoài da tối thiểu `off` (rộng dần về gấu, dưới cạp), lặp lại */
  {
    const offOf = p => 0.006 + 0.008 * ss(0, 0.2, waistY(p[0], p[2]) - p[1]) + 0.007 * (1 - ss(0, 0.06, -hemD(p)));
    const mask = Float32Array.from(bd, b => b ? 0 : 1);
    for (let it = 0; it < 48; it++) {
      smoothField(SH.pos, 3, A2, 2, .5, mask);
      for (let i = 0; i < n; i++) {
        const p = v3(SH.pos, i), sd = Math.abs(p[0]) < 0.012 ? 0 : Math.sign(p[0]);
        const h = col.query(p[0], p[1], p[2], t => !sd || TSX[t] === 0 || TSX[t] === sd, 3); if (!h) continue;
        const t = h.t, nm = [col.Nm[t * 3], col.Nm[t * 3 + 1], col.Nm[t * 3 + 2]];
        const d = (p[0] - h.p[0]) * nm[0] + (p[1] - h.p[1]) * nm[1] + (p[2] - h.p[2]) * nm[2], off = offOf(p);
        if (d < off) for (let c = 0; c < 3; c++) SH.pos[i * 3 + c] = h.p[c] + nm[c] * off;
      }
    }
    smoothField(SH.pos, 3, A2, 4, .5, mask);
    /* cắt lại cạp và gấu theo mặt phẳng (mép gọn, không răng cưa) */
    const fc = Float32Array.from({ length: n }, (_, i) => { const p = v3(SH.pos, i); return Math.min(waistY(p[0], p[2]) - 0.006 - p[1], -hemD(p) - 0.012); });
    const ct = cutMesh(SH.pos, SH.idx, fc);
    const nb3 = new Float32Array(ct.pos.length), nn3 = new Float32Array(ct.pos.length); nb3.set(base); nn3.set(baseN);
    ct.par.forEach(([a, b, t], k) => { const o = (ct.n0 + k) * 3; for (let c = 0; c < 3; c++) { nb3[o + c] = base[a * 3 + c] * (1 - t) + base[b * 3 + c] * t; nn3[o + c] = baseN[a * 3 + c] * (1 - t) + baseN[b * 3 + c] * t; } });
    const w1 = compact(ct.pos, ct.idx, null, { b: nb3, bn: nn3 });
    SH = { pos: w1.pos, idx: w1.idx }; base = w1.b; baseN = w1.bn; n = SH.pos.length / 3; A2 = adjacency(n, SH.idx); bd = boundary(n, SH.idx);
    smoothBoundary(SH.pos, SH.idx, 6, .35);
    let flips = 0; const FN = normals(SH.pos, SH.idx);
    for (let i = 0; i < n; i++) if (FN[i * 3] * baseN[i * 3] + FN[i * 3 + 1] * baseN[i * 3 + 1] + FN[i * 3 + 2] * baseN[i * 3 + 2] < -0.2) flips++;
    log('quần: đỉnh lật', flips);
  }
  /* khoảng cách trên mặt vải tới mép gần nhất (cạp/gấu): đường may, cạp chun */
  const SEAM = new Float32Array(n).fill(1);
  { const G = new Uint8Array(n); for (let i = 0; i < n; i++) if (bd[i]) G[i] = 1;
    /* nguồn = đỉnh mép (khoảng cách 0) */
    const D = new Float32Array(n).fill(Infinity), q = []; for (let i = 0; i < n; i++) if (bd[i]) { D[i] = 0; q.push(i); }
    let cur = q; while (cur.length) { const nq = []; for (const i of cur) for (let j = A2.off[i]; j < A2.off[i + 1]; j++) { const k = A2.nb[j], dd = D[i] + Math.hypot(SH.pos[i * 3] - SH.pos[k * 3], SH.pos[i * 3 + 1] - SH.pos[k * 3 + 1], SH.pos[i * 3 + 2] - SH.pos[k * 3 + 2]); if (dd < D[k] - 1e-6 && dd < 0.06) { D[k] = dd; nq.push(k); } } cur = nq; }
    for (let i = 0; i < n; i++) SEAM[i] = Math.min(0.05, D[i]);
  }
  /* cạp chun: dải 3 cm dưới mép cạp phồng nhẹ */
  { const SNs = normals(SH.pos, SH.idx);
    for (let i = 0; i < n; i++) { const y = SH.pos[i * 3 + 1]; if (y < 0.93) continue; const k = 0.0013 * (1 - ss(0.029, 0.034, SEAM[i])); for (let c = 0; c < 3; c++) SH.pos[i * 3 + c] += SNs[i * 3 + c] * k; } }
  /* nhóm cơ (màu cơ dưới quần) + trọng số = trọng số da tại điểm gốc (nội suy trên tam giác da gần nhất) */
  const Wd = new Float32Array(n * NB); SH.gid = new Uint8Array(n); SH.fib = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = v3(base, i), nn = v3(baseN, i);
    const agree = t => grid.Nm[t * 3] * nn[0] + grid.Nm[t * 3 + 1] * nn[1] + grid.Nm[t * 3 + 2] * nn[2] > -.2;
    const h = grid.query(p[0], p[1], p[2], t => srcs[grid.mesh[t]].tgt && agree(t), 4);
    if (h) { const m = srcs[grid.mesh[h.t]]; SH.gid[i] = m.mat === 'm' ? keys.indexOf(m.key) : gSkin; const f = FR.get(m.key + (m.side > 0 ? 'L' : 'R')); if (f) SH.fib[i] = (p[0] - f.c[0]) * f.a2[0] + (p[1] - f.c[1]) * f.a2[1] + (p[2] - f.c[2]) * f.a2[2]; } else SH.gid[i] = gSkin;
    const sd = Math.abs(p[0]) < 0.012 ? 0 : Math.sign(p[0]), okS = t => !sd || TSX[t] === 0 || TSX[t] === sd;
    const hs = col.query(p[0], p[1], p[2], okS, 4) || col.query(p[0], p[1], p[2], okS, 12);
    if (hs) for (let k = 0; k < 3; k++) { const v = col.vid[hs.t * 3 + k]; for (let q2 = 0; q2 < NB; q2++) Wd[i * NB + q2] += W[v * NB + q2] * hs.b[k]; }
    else Wd[i * NB] = 1;
  }
  /* đáy quần (sát đường giữa, giữa hai đùi): trộn với trọng số của điểm đối xứng bên kia → 50/50 ở đường giữa, liên tục, giãn đều khi dạng chân */
  {
    const swapB = BONES.map(b => { const m = b.match(/^(.*)([LR])$/); return m ? BONES.indexOf(m[1] + (m[2] === 'L' ? 'R' : 'L')) : BONES.indexOf(b); });
    const W2 = Wd.slice();
    for (let i = 0; i < n; i++) {
      const x = base[i * 3], y = base[i * 3 + 1], m = (1 - ss(0.0, 0.075, Math.abs(SH.pos[i * 3]))) * (1 - ss(0.86, 0.92, y)); if (m <= 0) continue;
      const q = [-x, y, base[i * 3 + 2]], sd = Math.abs(q[0]) < 0.012 ? 0 : Math.sign(q[0]), okS = t => !sd || TSX[t] === 0 || TSX[t] === sd;
      const hs = col.query(q[0], q[1], q[2], okS, 4); if (!hs) continue;
      const Wm = new Float32Array(NB); for (let k = 0; k < 3; k++) { const v = col.vid[hs.t * 3 + k]; for (let b = 0; b < NB; b++) Wm[b] += W[v * NB + b] * hs.b[k]; }
      const mm = Math.min(1, 1.15 * m); for (let b = 0; b < NB; b++) W2[i * NB + b] = Wd[i * NB + b] * (1 - mm / 2) + Wm[b] * mm / 2;
    }
    Wd.set(W2);
  }
  smoothField(Wd, NB, A2, 4, .5);
  majority(SH.gid, A2, n, 3);
  /* viền gấu gập + mép cạp: vòng mép lùi vào trong (độ dày vải), rồi gập lên 1,6 cm phía trong */
  {
    const NS = normals(SH.pos, SH.idx), cnt = new Map();
    for (let t = 0; t < SH.idx.length; t += 3) for (let q = 0; q < 3; q++) { const a = SH.idx[t + q], b = SH.idx[t + (q + 1) % 3], k = a < b ? a * 4194304 + b : b * 4194304 + a; cnt.set(k, (cnt.get(k) || 0) + 1); }
    const nxt = new Map(); for (let t = 0; t < SH.idx.length; t += 3) for (let q = 0; q < 3; q++) { const a = SH.idx[t + q], b = SH.idx[t + (q + 1) % 3], k = a < b ? a * 4194304 + b : b * 4194304 + a; if (cnt.get(k) === 1) nxt.set(a, b); }
    const P = Array.from(SH.pos), I = Array.from(SH.idx), Bx = Array.from(base), BNx = Array.from(baseN), Wx = Array.from(Wd), Gx = Array.from(SH.gid), Fx = Array.from(SH.fib), Sx = Array.from(SEAM);
    const add = (p, src) => { const j = P.length / 3; P.push(...p); Bx.push(...v3(base, src)); BNx.push(...v3(baseN, src)); for (let q = 0; q < NB; q++) Wx.push(Wd[src * NB + q]); Gx.push(SH.gid[src]); Fx.push(SH.fib[src]); Sx.push(0); return j; };
    const seen = new Set(); let loops = 0; const LK = [];
    for (const s0 of nxt.keys()) {
      if (seen.has(s0)) continue;
      const L = []; let v = s0, g = 0; while (!seen.has(v) && g++ < 20000) { seen.add(v); L.push(v); v = nxt.get(v); if (v === undefined) break; }
      if (L.length < 8) continue; loops++;
      const waist = L.reduce((a, i) => a + SH.pos[i * 3 + 1], 0) / L.length > 0.9;
      const T = 0.0032, H = waist ? 0.03 : 0.016, RA = [], RB = [];
      const cx = L.reduce((a, i) => a + SH.pos[i * 3], 0) / L.length, side = cx >= 0 ? 0 : 1;
      L.forEach((i, k) => {
        const p = v3(SH.pos, i);
        /* hướng vào trong mặt vải (xa mép): ngược pháp tuyến mặt gấu (lên đùi) hoặc xuống với cạp;
           hướng vào trong ống: về trục đùi / trục thân, vuông góc với hướng trên */
        let t, r;
        if (waist) { t = [0, -1, 0]; r = [p[0], 0, p[2] - J.pc[2]]; }
        else { const H0 = HEM[side], hp = J.hip[side]; t = H0.n.map(x => -x); const q = [p[0] - hp[0], p[1] - hp[1], p[2] - hp[2]], dt = q[0] * t[0] + q[1] * t[1] + q[2] * t[2]; r = q.map((x, c) => x - dt * t[c]); }
        const lr = Math.hypot(...r) || 1; r = r.map(x => x / lr);
        const pa = p.map((x, c) => x - r[c] * T + t[c] * 0.0006), pb = pa.map((x, c) => x + t[c] * H - r[c] * 0.0015);
        RA.push(add(pa, i)); RB.push(add(pb, i)); LK.push(i);
      });
      LK.push(...RA, ...RB);
      for (let k = 0; k < L.length; k++) {
        const k2 = (k + 1) % L.length, a = L[k], b = L[k2];
        /* tam giác da gốc có cạnh (a→b) theo chiều nxt → mặt ngoài; viền và mặt gập trong giữ cùng chiều quấn */
        I.push(b, a, RA[k], b, RA[k], RA[k2]);
        I.push(RA[k2], RA[k], RB[k], RA[k2], RB[k], RB[k2]);
      }
    }
    log('quần: viền gập', loops, 'vòng');
    SH.pos = Float32Array.from(P); SH.idx = Uint32Array.from(I); base = Float32Array.from(Bx); baseN = Float32Array.from(BNx);
    SH.gid = Uint8Array.from(Gx); SH.fib = Float32Array.from(Fx); SH.seamd = Float32Array.from(Sx); n = SH.pos.length / 3; A2 = adjacency(n, SH.idx);
    var WdF = Float32Array.from(Wx);
    SH.lock = new Uint8Array(n); for (const i of LK) SH.lock[i] = 1;
  }
  SH.si = new Uint8Array(n * 4); SH.sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const row = []; for (let b = 0; b < NB; b++) if (WdF[i * NB + b] > 1e-4) row.push([b, WdF[i * NB + b]]);
    row.sort((a, b) => b[1] - a[1]); const top = row.slice(0, 4), s = top.reduce((a, e) => a + e[1], 0) || 1;
    for (let k = 0; k < 4; k++) { SH.si[i * 4 + k] = top[k] ? top[k][0] : 0; SH.sw[i * 4 + k] = top[k] ? top[k][1] / s : 0; }
  }
  SH.nrm = normals(SH.pos, SH.idx);
  { /* vải: pháp tuyến mượt (không lốm đốm ở chỗ nếp gấp nhỏ), trừ viền gập giữ cạnh */
    smoothField(SH.nrm, 3, A2, 3, .5, Float32Array.from(SH.lock, l => l ? 0 : 1));
    for (let i = 0; i < n; i++) { const l = Math.hypot(SH.nrm[i * 3], SH.nrm[i * 3 + 1], SH.nrm[i * 3 + 2]) || 1; for (let c = 0; c < 3; c++) SH.nrm[i * 3 + c] /= l; } }
  SH.ao = cavityAO({ pos: SH.pos, idx: SH.idx }, A2, new Float32Array(n).fill(1), 0.006, 30);
  { const r = smoothRegions(SH.gid, A2, base, { its: 30, maxD: DMAX }); SH.rd = r.D; SH.gid2 = Uint8Array.from(r.O, g => g === 255 ? 0 : g + 1); }
}
log('quần', SH.idx.length / 3, 'tam giác');

/* ---------- 5. giảm chi tiết da + quần ---------- */
function simp(pos, idx, target, flags) {
  if (idx.length / 3 <= target) return idx;
  const [o] = MS.simplify(idx, pos, 3, target * 3, 0.02, flags); return o;
}
/* đầu (mặt) giữ nhiều chi tiết hơn thân: giảm riêng hai phần, khoá mép chung */
const HEADY = 1.47, isHead = t => S.pos[keepTri[t] * 3 + 1] + S.pos[keepTri[t + 1] * 3 + 1] + S.pos[keepTri[t + 2] * 3 + 1] > 3 * HEADY;
const hT = [], bT = []; for (let t = 0; t < keepTri.length; t += 3) (isHead(t) ? hT : bT).push(keepTri[t], keepTri[t + 1], keepTri[t + 2]);
const HEAD_TRIS = 19000;
/* pháp tuyến lấy từ lưới mịn trước khi giảm chi tiết (mặt và thân không gãy khúc); đầu (lưới dựng từ trường khoảng cách) làm mượt thêm */
SN = normals(S.pos, S.idx);
smoothField(SN, 3, A, 2, .5, HM);
for (let i = 0; i < nv; i++) { const l = Math.hypot(SN[i * 3], SN[i * 3 + 1], SN[i * 3 + 2]) || 1; SN[i * 3] /= l; SN[i * 3 + 1] /= l; SN[i * 3 + 2] /= l; }
/* đầu: giảm chi tiết giữ nét vẽ (môi, mày, viền mi, chân tóc) và pháp tuyến */
const headIdx = (() => {
  const at = new Float32Array(nv * 6);
  for (let i = 0; i < nv; i++) { at[i * 6] = SN[i * 3]; at[i * 6 + 1] = SN[i * 3 + 1]; at[i * 6 + 2] = SN[i * 3 + 2]; at[i * 6 + 3] = Math.min(1, LIP[i]); at[i * 6 + 4] = Math.min(1, HAIRF[i]); at[i * 6 + 5] = AO[i]; }
  const [o] = MS.simplifyWithAttributes(Uint32Array.from(hT), S.pos, 3, at, 6, [0.4, 0.4, 0.4, 1.2, 1.2, 0.5], null, HEAD_TRIS * 3, 0.05, ['LockBorder']);
  return o;
})();
/* thân: giữ đỉnh quanh biên vùng cơ (khoảng cách tới biên bão hoà ở 1,2 cm → bộ giảm chi tiết giữ tam giác nhỏ dọc biên, mép tô trơn) */
const bodyIdx = (() => {
  const at = new Float32Array(nv * 5);
  for (let i = 0; i < nv; i++) { at[i * 5] = SN[i * 3]; at[i * 5 + 1] = SN[i * 3 + 1]; at[i * 5 + 2] = SN[i * 3 + 2]; at[i * 5 + 3] = Math.min(1, RD[i] / 0.008); at[i * 5 + 4] = AO[i]; }
  const [o] = MS.simplifyWithAttributes(Uint32Array.from(bT), S.pos, 3, at, 5, [0.25, 0.25, 0.25, 2.5, 0.3], null, (SKIN_TRIS - HEAD_TRIS) * 3, 0.05, ['LockBorder']);
  return o;
})();
const skinIdx = Uint32Array.from([...headIdx, ...bodyIdx]);
/* aux: [môi, khoảng cách tới biên vùng cơ (0,1 mm), tóc vẽ trên da, bóng khe]; aux2: [ranh bó đòn/ức có dấu (128 ± 0,2 mm), ửng hồng, lòng bàn tay/chân, đường may quần] */
const qd = d => Math.round(Math.min(DMAX, Math.max(0, d)) / 0.0001), qs = d => Math.round(128 + Math.max(-127, Math.min(127, d / 0.0002)));
const AUX = new Uint8Array(nv * 4), AUX2 = new Uint8Array(nv * 4);
for (let i = 0; i < nv; i++) {
  AUX[i * 4] = Math.round(Math.min(1, LIP[i]) * 255); AUX[i * 4 + 1] = qd(RD[i]); AUX[i * 4 + 2] = Math.round(Math.min(1, HAIRF[i]) * 255); AUX[i * 4 + 3] = Math.round(AO[i] * 255);
  AUX2[i * 4] = PEC.mask[i] ? qs(PSPLIT[i]) : 255; AUX2[i * 4 + 1] = Math.round(Math.min(1, BLUSH[i]) * 255); AUX2[i * 4 + 2] = Math.round(Math.min(1, PALM[i]) * 255);
}
const GID2b = Uint8Array.from(GID2, g => g === 255 ? 0 : g + 1);
const SK = compact(S.pos, skinIdx, SN, { si: SI, sw: SWf, gid: GID, fib: FIB, aux: AUX, aux2: AUX2, gid2: GID2b });
if (process.env.DUMP2) { const sel = m => { const o = []; for (let t = 0; t < m.idx.length; t += 3) if (m.pos[m.idx[t] * 3 + 1] > 1.44) o.push(m.idx[t], m.idx[t + 1], m.idx[t + 2]); return { pos: Array.from(m.pos, v => +v.toFixed(5)), idx: o }; };
  fs.writeFileSync('/tmp/g/head.json', JSON.stringify({ base: sel({ pos: S.pos, idx: Uint32Array.from(hT) }), head: sel(SK) })); process.exit(0); }
/* quần: giữ nguyên vòng mép + viền gập (không giảm chi tiết, mép gấu trơn) */
const shIdx = (() => {
  const [o] = MS.simplifyWithAttributes(SH.idx, SH.pos, 3, new Float32Array(0), 0, [], SH.lock, SHORTS_TRIS * 3, 0.02, ['LockBorder']);
  /* lỗ nhỏ còn sót (không phải 3 mép viền gập): lấp bằng quạt từ đỉnh có sẵn */
  const cnt = new Map(), key = (a, b) => a < b ? a * 4194304 + b : b * 4194304 + a;
  for (let t = 0; t < o.length; t += 3) for (let q = 0; q < 3; q++) { const k = key(o[t + q], o[t + (q + 1) % 3]); cnt.set(k, (cnt.get(k) || 0) + 1); }
  /* cạnh biên có hướng (b→a), đi theo từng chu trình (đỉnh kẹp có nhiều cạnh ra: tách thành các vòng đơn) */
  const next = new Map(); for (let t = 0; t < o.length; t += 3) for (let q = 0; q < 3; q++) { const a = o[t + q], b = o[t + (q + 1) % 3]; if (cnt.get(key(a, b)) === 1) (next.get(b) || next.set(b, []).get(b)).push(a); }
  const out = Array.from(o); let filled = 0;
  for (const s0 of [...next.keys()]) {
    while ((next.get(s0) || []).length) {
      const path = [s0], pos = new Map([[s0, 0]]); let v = next.get(s0).pop(), g = 0;
      while (v !== undefined && g++ < 20000) {
        if (pos.has(v)) { /* khép một vòng đơn */
          const L = path.splice(pos.get(v)); L.forEach(x => pos.delete(x));
          if (L.length >= 3 && L.length <= 150) { for (let j = 1; j < L.length - 1; j++) out.push(L[0], L[j], L[j + 1]); filled++; }
          if (!path.length) break; path.push(v); pos.set(v, path.length - 1);
        } else { pos.set(v, path.length); path.push(v); }
        const nx = next.get(v); v = nx && nx.length ? nx.pop() : undefined;
      }
    }
  }
  log('quần: lấp lỗ sau giảm chi tiết', filled);
  return Uint32Array.from(out);
})();
const SHAUX = new Uint8Array(SH.pos.length / 3 * 4), SHAUX2 = new Uint8Array(SH.pos.length / 3 * 4);
for (let i = 0; i < SH.pos.length / 3; i++) { SHAUX[i * 4 + 1] = qd(SH.rd[i]); SHAUX[i * 4 + 3] = Math.round(Math.min(1, SH.ao[i]) * 255); SHAUX2[i * 4] = Math.round(Math.min(0.05, SH.seamd[i]) / 0.0002); }
const SQ = compact(SH.pos, shIdx, SH.nrm, { si: SH.si, sw: SH.sw, gid: SH.gid, fib: SH.fib, aux: SHAUX, aux2: SHAUX2, gid2: SH.gid2 });
/* đỉnh da gần nhất dưới mỗi đỉnh quần (để kiểm quần không xuyên da) */
const skG = new TriGrid([{ pos: SK.pos, nrm: SK.nrm, idx: SK.idx }], 0.02), SQB = new Uint16Array(SQ.pos.length / 3);
for (let i = 0; i < SQB.length; i++) { const p = v3(SQ.pos, i), h = skG.query(p[0], p[1], p[2], () => true, 4) || skG.query(p[0], p[1], p[2], () => true, 12); if (h) { let b = 0; for (let k = 1; k < 3; k++) if (h.b[k] > h.b[b]) b = k; SQB[i] = skG.vid[h.t * 3 + b]; } }
log('da', SK.idx.length / 3, 'quần', SQ.idx.length / 3);

/* ---------- 6. tóc, tai, mắt ---------- */
const HEAD = BONES.indexOf('head');
const headW = m => { const n = m.pos.length / 3; m.si = new Uint8Array(n * 4); m.sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { m.si[i * 4] = HEAD; m.sw[i * 4] = 1; } };
deco.forEach(headW);
/* tóc mới: giảm chi tiết */
const HAIR = (() => {
  const [o] = MS.simplify(RH.hair.idx, RH.hair.pos, 3, 11000 * 3, 0.004, ['LockBorder']); const c = compact(RH.hair.pos, o); c.nrm = normals(c.pos, c.idx); headW(c);
  /* hướng chải: fib = ngang dòng chải (vân sợi tóc), aux2[0] = độ dài cung từ xoáy (lớp tóc) */
  const fl = hairFlow(FM), n = c.pos.length / 3; c.fib = new Float32Array(n); c.aux2 = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const f = fl(v3(c.pos, i)); c.fib[i] = f.a || 1e-4; c.aux2[i * 4] = Math.round(Math.min(1, f.v / 0.13) * 255); }
  return c;
})();
/* lòng trắng mắt: cầu nhỏ ngay sau mống mắt */
for (const E of EYES) {
  const c = E.iris, nn = E.nn, r = E.r, o = E.c;
  const pos = [], nrm = [], idx = [], NA = 12, NBb = 16;
  for (let a = 0; a <= NA; a++) for (let b = 0; b <= NBb; b++) {
    const th = Math.PI * a / NA, ph = 2 * Math.PI * b / NBb, d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
    pos.push(...d.map((v, k) => o[k] + v * r)); nrm.push(...d);
  }
  for (let a = 0; a < NA; a++) for (let b = 0; b < NBb; b++) { const p0 = a * (NBb + 1) + b, p1 = p0 + NBb + 1; idx.push(p0, p0 + 1, p1, p0 + 1, p1 + 1, p1); }
  const sc = { name: 'sclera', full: 'eyeball (dựng thêm)', key: 'sclera', pos: new Float32Array(pos), nrm: new Float32Array(nrm), idx: new Uint32Array(idx) };
  headW(sc); deco.push(sc);
  /* đồng tử: đĩa tối lấp lỗ giữa mống mắt (khối cầu dẹt ngay sau mống mắt) */
  const pp = [], pn = [], pi = [], pr = 0.0034, po = c.map((v, k) => v - nn[k] * 0.0006);
  for (let a = 0; a <= 6; a++) for (let b = 0; b <= 10; b++) { const th = Math.PI * a / 6, ph = 2 * Math.PI * b / 10, d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)]; pp.push(...d.map((v, k) => po[k] + v * pr * (k === 2 ? 0.4 : 1))); pn.push(...d); }
  for (let a = 0; a < 6; a++) for (let b = 0; b < 10; b++) { const p0 = a * 11 + b, p1 = p0 + 11; pi.push(p0, p0 + 1, p1, p0 + 1, p1 + 1, p1); }
  const pu = { name: 'pupil', full: 'pupil (dựng thêm)', key: 'iris', pos: new Float32Array(pp), nrm: new Float32Array(pn), idx: new Uint32Array(pi) }; headW(pu); deco.push(pu);
}

/* ---------- 7. ghép lớp + lượng tử ---------- */
const layers = [
  { name: 'skin', ms: [{ ...SK, gidArr: SK.gid }, ...deco.filter(m => m.key === 'ear').map(m => ({ ...m, g: keys.indexOf('skin') }))] },
  { name: 'shorts', ms: [{ ...SQ, gidArr: SQ.gid, base: SQB }] },
  { name: 'hair', ms: [{ ...HAIR, g: keys.indexOf('hair') }] },
  { name: 'sclera', ms: deco.filter(m => m.key === 'sclera').map(m => ({ ...m, g: keys.indexOf('sclera') })) },
  { name: 'iris', ms: deco.filter(m => m.key === 'iris').map(m => ({ ...m, g: keys.indexOf('iris') })) },
];
let NV = 0, NI = 0;
for (const L of layers) for (const m of L.ms) { m.v0 = NV; NV += m.pos.length / 3; NI += m.idx.length; }
if (NV > 65535) throw new Error('quá nhiều đỉnh cho Uint16: ' + NV);
const POS = new Float32Array(NV * 3), NRM = new Float32Array(NV * 3), OSI = new Uint8Array(NV * 4), OSW = new Uint8Array(NV * 4), OG = new Uint8Array(NV), OG2 = new Uint8Array(NV), OF = new Int16Array(NV), OL = new Uint8Array(NV * 4), OL2 = new Uint8Array(NV * 4), IDX = new Uint16Array(NI);
const BASE = new Uint16Array(SQ.pos.length / 3);
const groupsOut = []; let io = 0;
for (const L of layers) {
  const start = io;
  for (const m of L.ms) {
    const n = m.pos.length / 3;
    POS.set(m.pos, m.v0 * 3); NRM.set(m.nrm, m.v0 * 3);
    for (let i = 0; i < n; i++) {
      const o = (m.v0 + i) * 4; let sum = 0, best = 0;
      for (let k = 0; k < 4; k++) { OSI[o + k] = m.si[i * 4 + k]; OSW[o + k] = Math.round(m.sw[i * 4 + k] * 255); sum += OSW[o + k]; if (OSW[o + k] > OSW[o + best]) best = k; }
      OSW[o + best] += 255 - sum;
      OG[m.v0 + i] = (m.gidArr ? m.gidArr[i] : m.g) + 1; /* 0 = không nhóm */
      if (m.fib) OF[m.v0 + i] = Math.round(Math.max(-1, Math.min(1, m.fib[i] / 0.4)) * 32767);
      if (m.aux) for (let c = 0; c < 4; c++) OL[(m.v0 + i) * 4 + c] = m.aux[i * 4 + c];
      else OL[(m.v0 + i) * 4 + 1] = 255; /* lớp không có vùng cơ: xa biên */
      if (m.aux2) for (let c = 0; c < 4; c++) OL2[(m.v0 + i) * 4 + c] = m.aux2[i * 4 + c];
      else { OL2[(m.v0 + i) * 4] = 255; if (m.key === 'ear') OL2[(m.v0 + i) * 4 + 1] = 120; }
      if (m.gid2) OG2[m.v0 + i] = m.gid2[i];
    }
    for (let i = 0; i < m.idx.length; i++) IDX[io++] = m.idx[i] + m.v0;
    if (m.base) for (let i = 0; i < n; i++) BASE[i] = m.base[i] + layers[0].ms[0].v0;
  }
  groupsOut.push({ name: L.name, start, count: io - start, v0: L.ms.length ? L.ms[0].v0 : 0, nv: L.ms.reduce((a, m) => a + m.pos.length / 3, 0) });
}
const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
for (let i = 0; i < NV; i++) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], POS[i * 3 + c]); mx[c] = Math.max(mx[c], POS[i * 3 + c]); }
const ext = mx.map((v, c) => (v - mn[c]) / 2), mid = mx.map((v, c) => (v + mn[c]) / 2);
const QP = new Int16Array(NV * 3), QN = new Int8Array(NV * 4);
for (let i = 0; i < NV; i++) for (let c = 0; c < 3; c++) {
  QP[i * 3 + c] = Math.round((POS[i * 3 + c] - mid[c]) / ext[c] * 32767);
  QN[i * 4 + c] = Math.round(Math.max(-1, Math.min(1, NRM[i * 3 + c])) * 127);
}
const chunks = [], off = {}; let at = 0;
const put = (name, arr) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); off[name] = at; chunks.push(b); at += b.length; const pad = (4 - at % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); at += pad; } };
put('pos', QP); put('nrm', QN); put('si', OSI); put('sw', OSW); put('gid', OG); put('gid2', OG2); put('fib', OF); put('aux', OL); put('aux2', OL2); put('base', BASE); put('idx', IDX);
const bin = Buffer.concat(chunks);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'body.bin'), bin);
let sole = 1; for (let i = 0; i < SK.pos.length / 3; i++) sole = Math.min(sole, SK.pos[i * 3 + 1]);
J.sole = +sole.toFixed(4);
const meta = {
  source: 'BodyParts3D 4.0 © Database Center for Life Science (DBCLS), CC BY 4.0 — https://dbarchive.biosciencedbc.jp/en/bodyparts3d/ ; da bọc theo lớp cơ, cơ xô, bụng 6 múi, quần short dựng thêm',
  units: 'm', nv: NV, ni: NI, tris: NI / 3, mid, ext, off, fibScale: 0.4, distScale: 0.0001, splitScale: 0.0002, layers: groupsOut,
  groups: keys.map(k => ({ k, name: GROUPS[k][0], role: GROUPS[k][1], mat: GROUPS[k][2] })),
  bones: BONES, joints: J, parts: ['Skin', 'hair (dựng thêm)', ...new Set(deco.filter(m => m.key !== 'hair' && m.key !== 'lip' && m.name !== 'pupil').map(m => m.full))].sort(),
};
fs.writeFileSync(path.join(OUT, 'body.json'), JSON.stringify(meta));
const gz = zlib.gzipSync(bin, { level: 9 }).length + zlib.gzipSync(JSON.stringify(meta), { level: 9 }).length;
log(`→ ${NI / 3} tam giác, ${NV} đỉnh; lớp ${groupsOut.map(g => g.name + ':' + g.count / 3).join(' ')}`);
log(`body.bin ${(bin.length / 1024).toFixed(0)} KB, gzip (bin+json) ${(gz / 1024).toFixed(0)} KB`);
