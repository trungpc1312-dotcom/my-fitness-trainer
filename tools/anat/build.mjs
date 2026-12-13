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
import { rebuildHead, facePaint, cavityAO, hairline } from './face.mjs';
import { weld, subdivide, normals, adjacency, boundary, smoothField, taubin, TriGrid, fiberFrames, outerShell, cutMesh, fillHoles, smoothBoundary } from './skin.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'vendor/anat');
const SKIN_TRIS = Number(process.env.ANAT_SKIN || 56000), SHORTS_TRIS = 6000;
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
const hemY = (x, z) => 0.695 + 0.045 * ss(0.05, 0.15, Math.abs(x)); /* gấu quần cao (đùi trước lộ ~2/3), phía ngoài cao hơn đùi trong */
const nearArm = p => { const s = p[0] >= 0 ? 0 : 1, a = J.el[s], b = J.tip[s], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / L2)); return Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t, p[2] - a[2] - d[2] * t) < 0.045 || (Math.abs(p[0]) > 0.205 && p[1] > 0.7); };
const regF = (pos, m1, m2) => { const n = pos.length / 3, f = new Float32Array(n); for (let i = 0; i < n; i++) { const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; f[i] = nearArm(p) ? -1 : Math.min(waistY(p[0], p[2]) - m1 - p[1], p[1] - hemY(p[0], p[2]) - m2); } return f; };
S = subdivide(S.pos, S.idx);
/* ---------- đầu dựng mới (G3): mặt điêu khắc bằng SDF + tóc khối, nối liền da cổ ---------- */
const EYES = deco.filter(m => m.key === 'iris').map(ir => {
  const n = ir.pos.length / 3, c = [0, 0, 0], nn = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { c[k] += ir.pos[i * 3 + k] / n; nn[k] += ir.nrm[i * 3 + k]; }
  const L = Math.hypot(...nn); for (let k = 0; k < 3; k++) nn[k] /= L; if (nn[2] < 0) for (let k = 0; k < 3; k++) nn[k] = -nn[k];
  const r = 0.0118; return { c: c.map((v, k) => v - nn[k] * (r + 0.0009)), r, iris: c };
}).sort((a, b) => b.c[0] - a.c[0]);
const RH = rebuildHead(S, EYES, { log, dump: process.env.DUMP ? (o => { fs.writeFileSync('/tmp/g/head.json', JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, m]) => [k, { pos: Array.from(m.pos, v => +v.toFixed(5)), idx: Array.from(m.idx) }])))); process.exit(0); }) : null });
S = weld(RH.S.pos, RH.S.idx, MS.generatePositionRemap(RH.S.pos, 3));
const FM = RH.M, HL = hairline(FM);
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
    const [x, y, z] = v3(S.pos, i), yh = 1.47 + 0.03 * ss(0.02, -0.06, z), f = ss(yh, yh + 0.035, y);
    if (f <= 0) continue;
    for (let b = 0; b < NB; b++) W[i * NB + b] *= 1 - f;
    let s2 = 0; for (let b = 0; b < NB; b++) s2 += W[i * NB + b];
    W[i * NB + HB] += f * Math.max(s2 / Math.max(1e-6, 1 - f), 1);
  }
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
}
const SI = new Uint8Array(nv * 4), SWf = new Float32Array(nv * 4);
for (let i = 0; i < nv; i++) {
  const row = []; for (let b = 0; b < NB; b++) if (W[i * NB + b] > 1e-4) row.push([b, W[i * NB + b]]);
  row.sort((a, b) => b[1] - a[1]); const top = row.slice(0, 4); let s = top.reduce((a, e) => a + e[1], 0);
  if (!s) { top.push([0, 1]); s = 1; }
  top.forEach((e, k) => { SI[i * 4 + k] = e[0]; SWf[i * 4 + k] = e[1] / s; });
}
/* màu môi, lông mày (theo mô hình mặt) */
const FP = facePaint(S.pos, FM), LIP = FP.lip;
smoothField(LIP, 1, A, 1, .5); smoothField(FP.brow, 1, A, 2, .5);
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
/* toạ độ vân thớ theo nhóm cơ cuối cùng của đỉnh (sau khi ưu tiên/lọc) */
for (let i = 0; i < nv; i++) {
  const k = keys[GID[i]], p = v3(S.pos, i), f = FR.get(k + (p[0] >= 0 ? 'L' : 'R')) || (k === 'glute' && FR.get('gmed' + (p[0] >= 0 ? 'L' : 'R')));
  if (f) FIB[i] = (p[0] - f.c[0]) * f.a2[0] + (p[1] - f.c[1]) * f.a2[1] + (p[2] - f.c[2]) * f.a2[2] || 1e-4;
}
const EDGE = edgeField(GID, A, nv, S.pos);
/* màu tóc vẽ lên da: dưới khối tóc + lông mày; bóng mềm vùng đầu */
const HAIRF = new Float32Array(nv);
for (let i = 0; i < nv; i++) HAIRF[i] = Math.max(FP.brow[i], ss(-0.0015, 0.003, HL(v3(S.pos, i))));
const AO = cavityAO(S, A, Float32Array.from({ length: nv }, (_, i) => ss(1.44, 1.48, S.pos[i * 3 + 1])));
log('bụng, eo, trọng số, môi, biên cơ');

/* ---------- 4. quần short: bản sao da vùng hông-đùi, làm mượt, nới ra ---------- */
/* quần cắt từ da đã bọc co (đúng mặt da hiện tại); da bên trong quần (lùi khỏi mép) bỏ đi */
/* vùng đáy quần trên da (bị quần che): kéo phẳng thành màng căng → vải không ôm theo khối sinh dục, không gấp */
{
  const m = Float32Array.from({ length: nv }, (_, i) => { const x = S.pos[i * 3], y = S.pos[i * 3 + 1], z = S.pos[i * 3 + 2];
    return (1 - ss(0.055, 0.095, Math.abs(x))) * ss(0.65, 0.7, y) * (1 - ss(0.9, 0.95, y)) * ss(-0.08, -0.03, z); });
  smoothField(S.pos, 3, A, 400, .5, m);
}
const SHB = cutMesh(S.pos, S.idx, regF(S.pos, 0, 0));
const keepTri = [];
{ const f = regF(S.pos, 0.014, 0.02); for (let t = 0; t < S.idx.length; t += 3) if (!(f[S.idx[t]] > 0 && f[S.idx[t + 1]] > 0 && f[S.idx[t + 2]] > 0)) keepTri.push(S.idx[t], S.idx[t + 1], S.idx[t + 2]); }
let SH;
{
  /* trọng số từng đỉnh của mảnh cắt = trọng số da bên dưới (đỉnh mới nội suy) */
  const WB = new Float32Array(SHB.pos.length / 3 * NB);
  WB.set(W.subarray(0, SHB.n0 * NB));
  SHB.par.forEach(([a, b, t], k) => { const o = (SHB.n0 + k) * NB; for (let q = 0; q < NB; q++) WB[o + q] = W[a * NB + q] * (1 - t) + W[b * NB + q] * t; });
  const rm = MS.generatePositionRemap(SHB.pos, 3);
  const w0 = weld(SHB.pos, SHB.idx, rm);
  { const map = new Int32Array(SHB.pos.length / 3).fill(-1); let c = 0; const rmp = []; for (let t = 0; t < SHB.idx.length; t++) { const r = rm[SHB.idx[t]]; if (map[r] < 0) { map[r] = c++; rmp.push(r); } }
    w0.W = new Float32Array(c * NB); rmp.forEach((r, j) => w0.W.set(WB.subarray(r * NB, r * NB + NB), j * NB)); }
  { /* bỏ mảnh vụn (thành phần liên thông nhỏ) */
    const n0 = w0.pos.length / 3, par = Int32Array.from({ length: n0 }, (_, i) => i), f = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
    for (let t = 0; t < w0.idx.length; t += 3) { par[f(w0.idx[t])] = f(w0.idx[t + 1]); par[f(w0.idx[t + 1])] = f(w0.idx[t + 2]); }
    const cnt = new Map(); for (let t = 0; t < w0.idx.length; t += 3) { const r = f(w0.idx[t]); cnt.set(r, (cnt.get(r) || 0) + 1); }
    const o = []; for (let t = 0; t < w0.idx.length; t += 3) if (cnt.get(f(w0.idx[t])) > 500) o.push(w0.idx[t], w0.idx[t + 1], w0.idx[t + 2]);
    const c = compact(w0.pos, Uint32Array.from(o), null, { W: w0.W }); w0.pos = c.pos; w0.idx = c.idx; w0.W = c.W;
  }
  const sub = subdivide(w0.pos, w0.idx);
  { /* đỉnh giữa cạnh khi chia nhỏ: trọng số trung bình hai đầu (subdivide thêm đỉnh theo thứ tự cạnh) */
    const n1 = w0.pos.length / 3, n2 = sub.pos.length / 3, W2 = new Float32Array(n2 * NB); W2.set(w0.W);
    const E = new Map(); for (let t = 0; t < w0.idx.length; t += 3) for (const [a, b] of [[w0.idx[t], w0.idx[t + 1]], [w0.idx[t + 1], w0.idx[t + 2]], [w0.idx[t + 2], w0.idx[t]]]) { const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (!E.has(k)) E.set(k, [a, b]); }
    let j = n1; for (const [a, b] of E.values()) { for (let q = 0; q < NB; q++) W2[j * NB + q] = (w0.W[a * NB + q] + w0.W[b * NB + q]) / 2; j++; }
    sub.W = j === n2 ? W2 : null;
  }
  SH = { pos: sub.pos, idx: sub.idx };
  let n = SH.pos.length / 3, A2 = adjacency(n, SH.idx), bd = boundary(n, SH.idx); const n0orig = n;
  let base = SH.pos.slice(), baseN = normals(SH.pos, SH.idx);
  /* vải: bọc co từ ngoài — làm mượt (vải căng) rồi đẩy ra ngoài da tối thiểu `off`, lặp lại.
     Không theo rãnh cơ, không gấp, không chui vào da */
  {
    const SNc = normals(S.pos, S.idx), col = new TriGrid([{ pos: S.pos, nrm: SNc, idx: S.idx }], 0.02);
    const offOf = (x, y, z) => 0.006 + 0.008 * ss(0, 0.2, waistY(x, z) - y) + 0.007 * (1 - ss(0, 0.06, y - hemY(x, z)));
    const mask = Float32Array.from(bd, b => b ? 0 : 1);
    for (let it = 0; it < 40; it++) {
      smoothField(SH.pos, 3, A2, 2, .5, mask);
      for (let i = 0; i < n; i++) {
        const p = v3(SH.pos, i), h = col.query(p[0], p[1], p[2], () => true, 3); if (!h) continue;
        const t = h.t, nm = [col.Nm[t * 3], col.Nm[t * 3 + 1], col.Nm[t * 3 + 2]];
        const d = (p[0] - h.p[0]) * nm[0] + (p[1] - h.p[1]) * nm[1] + (p[2] - h.p[2]) * nm[2], off = offOf(p[0], p[1], p[2]);
        if (d < off) for (let c = 0; c < 3; c++) SH.pos[i * 3 + c] = h.p[c] + nm[c] * off;
      }
    }
    /* bỏ tam giác quay mặt vào trong (lớp thừa / gấp) */
    const keep = [], FN = (t) => { const a = SH.idx[t] * 3, b = SH.idx[t + 1] * 3, c = SH.idx[t + 2] * 3, P = SH.pos;
      const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
      return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
    let drop = 0;
    for (let t = 0; t < SH.idx.length; t += 3) {
      const g = FN(t), cx = [0, 1, 2].map(k => (SH.pos[SH.idx[t] * 3 + k] + SH.pos[SH.idx[t + 1] * 3 + k] + SH.pos[SH.idx[t + 2] * 3 + k]) / 3);
      const h = col.query(cx[0], cx[1], cx[2], () => true, 3);
      if (h && g[0] * col.Nm[h.t * 3] + g[1] * col.Nm[h.t * 3 + 1] + g[2] * col.Nm[h.t * 3 + 2] < 0) { drop++; continue; }
      keep.push(SH.idx[t], SH.idx[t + 1], SH.idx[t + 2]);
    }
    SH.idx = Uint32Array.from(keep);
    /* lấp lỗ nhỏ do bỏ tam giác lật (giữ cạp + 2 gấu) */
    const fh = fillHoles(SH.pos, SH.idx, L => L.length < 300);
    const n1 = fh.pos.length / 3, nb2 = new Float32Array(n1 * 3), nn2 = new Float32Array(n1 * 3);
    nb2.set(base); nn2.set(baseN); for (let i = n; i < n1; i++) for (let c = 0; c < 3; c++) { nb2[i * 3 + c] = fh.pos[i * 3 + c]; }
    SH.pos = fh.pos; SH.idx = fh.idx; base = nb2; baseN = nn2; n = n1; A2 = adjacency(n, SH.idx); bd = boundary(n, SH.idx);
    smoothField(SH.pos, 3, A2, 6, .5, Float32Array.from(bd, b => b ? 0 : 1));
    log('quần: bỏ tam giác lật', drop, 'lấp', fh.filled);
    /* cắt lại cạp và gấu theo đường thẳng (mép gọn, không răng cưa) */
    const fc = Float32Array.from({ length: n }, (_, i) => { const x = SH.pos[i * 3], y = SH.pos[i * 3 + 1], z = SH.pos[i * 3 + 2]; return Math.min(waistY(x, z) - 0.006 - y, y - hemY(x, z) - 0.01); });
    const ct = cutMesh(SH.pos, SH.idx, fc);
    const nb3 = new Float32Array(ct.pos.length), nn3 = new Float32Array(ct.pos.length); nb3.set(base); nn3.set(baseN);
    ct.par.forEach(([a, b, t], k) => { const o = (ct.n0 + k) * 3; for (let c = 0; c < 3; c++) { nb3[o + c] = base[a * 3 + c] * (1 - t) + base[b * 3 + c] * t; nn3[o + c] = baseN[a * 3 + c] * (1 - t) + baseN[b * 3 + c] * t; } });
    SH.pos = ct.pos; SH.idx = ct.idx; base = nb3; baseN = nn3; n = SH.pos.length / 3; A2 = adjacency(n, SH.idx); bd = boundary(n, SH.idx);
    smoothBoundary(SH.pos, SH.idx, 4, .3);
  }
  /* nhóm cơ: lấy từ lớp cơ dưới; trọng số vải: chậu → đùi theo toạ độ dọc trục đùi (mượt, không theo từng cơ),
     qua xương nửa góc ở hông; đáy quần sát đường giữa theo chậu */
  const Wd = new Float32Array(n * NB); SH.gid = new Uint8Array(n); SH.fib = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = v3(base, i), nn = v3(baseN, i);
    const agree = t => grid.Nm[t * 3] * nn[0] + grid.Nm[t * 3 + 1] * nn[1] + grid.Nm[t * 3 + 2] * nn[2] > -.2;
    const h = grid.query(p[0], p[1], p[2], t => srcs[grid.mesh[t]].tgt && agree(t), 4);
    if (h) { const m = srcs[grid.mesh[h.t]]; SH.gid[i] = m.mat === 'm' ? keys.indexOf(m.key) : gSkin; const f = FR.get(m.key + (m.side > 0 ? 'L' : 'R')); if (f) SH.fib[i] = (p[0] - f.c[0]) * f.a2[0] + (p[1] - f.c[1]) * f.a2[1] + (p[2] - f.c[2]) * f.a2[2]; } else SH.gid[i] = gSkin;
    /* sát đường giữa: chia đều hai bên (đáy quần theo trung bình hai đùi) */
    const mixw = 0.5 * (1 - ss(0.0, 0.06, Math.abs(p[0])));
    for (const [s, f] of [[sideOf(p[0]), 1 - mixw], [1 - sideOf(p[0]), mixw]]) {
      const hp = J.hip[s], kn = J.kn[s], d = [kn[0] - hp[0], kn[1] - hp[1], kn[2] - hp[2]], L = Math.hypot(...d);
      const q = [Math.abs(p[0]) * (s ? -1 : 1), p[1], p[2]];
      const tm = ((q[0] - hp[0]) * d[0] + (q[1] - hp[1]) * d[1] + (q[2] - hp[2]) * d[2]) / L;
      const a = ss(-0.06, 0.2, tm), S2 = s ? 'R' : 'L';
      Wd[i * NB] += f * Math.max(0, 1 - 2 * a); Wd[i * NB + BONES.indexOf('th' + S2)] += f * Math.max(0, 2 * a - 1); Wd[i * NB + BONES.indexOf('hipH' + S2)] += f * (1 - Math.abs(2 * a - 1));
    }
  }
  if (sub.W) { /* vải đi cùng da bên dưới; sát đường giữa (đáy quần) dùng trọng số giải tích */
    /* đỉnh thêm sau (lấp lỗ, cắt mép): lấy trọng số của đỉnh gốc gần nhất (theo vị trí trước khi bọc) */
    if (n > n0orig) {
      const W3 = new Float32Array(n * NB); W3.set(sub.W.subarray(0, n0orig * NB));
      for (let i = n0orig; i < n; i++) { let bj = 0, bd2 = 1e9; for (let j = 0; j < n0orig; j++) { const d = (base[i * 3] - base[j * 3]) ** 2 + (base[i * 3 + 1] - base[j * 3 + 1]) ** 2 + (base[i * 3 + 2] - base[j * 3 + 2]) ** 2; if (d < bd2) { bd2 = d; bj = j; } } W3.set(sub.W.subarray(bj * NB, bj * NB + NB), i * NB); }
      sub.W = W3;
    }
    for (let i = 0; i < n; i++) { const mid = (1 - ss(0.025, 0.07, Math.abs(SH.pos[i * 3]))) * ss(0.66, 0.74, SH.pos[i * 3 + 1]); for (let b = 0; b < NB; b++) Wd[i * NB + b] = sub.W[i * NB + b] * (1 - mid) + Wd[i * NB + b] * mid; }
  }
  smoothField(Wd, NB, A2, 20, .5);
  /* dải gấu: làm mượt thêm (mép vải chuyển động đều, không răng cưa) */
  smoothField(Wd, NB, A2, 30, .5, Float32Array.from({ length: n }, (_, i) => 1 - ss(0.02, 0.07, base[i * 3 + 1] - hemY(base[i * 3], base[i * 3 + 2]))));
  /* cạp quần (4 cm trên) theo chậu như da eo bên dưới */
  for (let i = 0; i < n; i++) {
    const [x, y, z] = v3(base, i), f = ss(-0.1, -0.012, y - waistY(x, z)); if (f <= 0) continue;
    let mv = 0; for (let b = 1; b < NB; b++) { mv += Wd[i * NB + b] * f; Wd[i * NB + b] *= 1 - f; } Wd[i * NB] += mv;
  }
  SH.si = new Uint8Array(n * 4); SH.sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const row = []; for (let b = 0; b < NB; b++) if (Wd[i * NB + b] > 1e-4) row.push([b, Wd[i * NB + b]]);
    row.sort((a, b) => b[1] - a[1]); const top = row.slice(0, 4), s = top.reduce((a, e) => a + e[1], 0) || 1;
    for (let k = 0; k < 4; k++) { SH.si[i * 4 + k] = top[k] ? top[k][0] : 0; SH.sw[i * 4 + k] = top[k] ? top[k][1] / s : 0; }
  }
  SH.nrm = normals(SH.pos, SH.idx);
  majority(SH.gid, A2, n, 3);
  SH.edge = edgeField(SH.gid, A2, n, base);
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
const HEAD_TRIS = 15000;
const skinIdx = Uint32Array.from([...(() => { const [o] = MS.simplify(Uint32Array.from(hT), S.pos, 3, HEAD_TRIS * 3, 0.0015, ['LockBorder']); return o; })(), ...simp(S.pos, Uint32Array.from(bT), SKIN_TRIS - HEAD_TRIS, ['LockBorder'])]);
/* pháp tuyến lấy từ lưới mịn trước khi giảm chi tiết (mặt và thân không gãy khúc) */
SN = normals(S.pos, S.idx);
const AUX = new Uint8Array(nv * 4); for (let i = 0; i < nv; i++) { AUX[i * 4] = Math.round(Math.min(1, LIP[i]) * 255); AUX[i * 4 + 1] = Math.round(EDGE[i] * 255); AUX[i * 4 + 2] = Math.round(Math.min(1, HAIRF[i]) * 255); AUX[i * 4 + 3] = Math.round(AO[i] * 255); }
const SK = compact(S.pos, skinIdx, SN, { si: SI, sw: SWf, gid: GID, fib: FIB, aux: AUX });
/* đầu dựng từ trường khoảng cách có răng cưa nhỏ ở lưới mịn: pháp tuyến tính lại trên lưới đã giảm + làm mượt */
{
  const n = SK.pos.length / 3, NS = normals(SK.pos, SK.idx), AS = adjacency(n, SK.idx);
  smoothField(NS, 3, AS, 2, .5);
  for (let i = 0; i < n; i++) {
    const f = ss(1.455, 1.48, SK.pos[i * 3 + 1]); if (f <= 0) continue;
    let x = 0, y = 0, z = 0; x = SK.nrm[i * 3] * (1 - f) + NS[i * 3] * f; y = SK.nrm[i * 3 + 1] * (1 - f) + NS[i * 3 + 1] * f; z = SK.nrm[i * 3 + 2] * (1 - f) + NS[i * 3 + 2] * f;
    const l = Math.hypot(x, y, z) || 1; SK.nrm[i * 3] = x / l; SK.nrm[i * 3 + 1] = y / l; SK.nrm[i * 3 + 2] = z / l;
  }
}
if (process.env.DUMP2) { const sel = m => { const o = []; for (let t = 0; t < m.idx.length; t += 3) if (m.pos[m.idx[t] * 3 + 1] > 1.44) o.push(m.idx[t], m.idx[t + 1], m.idx[t + 2]); return { pos: Array.from(m.pos, v => +v.toFixed(5)), idx: o }; };
  fs.writeFileSync('/tmp/g/head.json', JSON.stringify({ base: sel({ pos: S.pos, idx: Uint32Array.from(hT) }), head: sel(SK) })); process.exit(0); }
const shIdx = simp(SH.pos, SH.idx, SHORTS_TRIS, ['LockBorder']);
const SHAUX = new Uint8Array(SH.pos.length / 3 * 4); for (let i = 0; i < SH.pos.length / 3; i++) SHAUX[i * 4 + 1] = Math.round(SH.edge[i] * 255);
const SQ = compact(SH.pos, shIdx, SH.nrm, { si: SH.si, sw: SH.sw, gid: SH.gid, fib: SH.fib, aux: SHAUX });
/* đỉnh da gần nhất dưới mỗi đỉnh quần (để kiểm quần không xuyên da) */
const skG = new TriGrid([{ pos: SK.pos, nrm: SK.nrm, idx: SK.idx }], 0.02), SQB = new Uint16Array(SQ.pos.length / 3);
for (let i = 0; i < SQB.length; i++) { const p = v3(SQ.pos, i), h = skG.query(p[0], p[1], p[2], () => true, 4) || skG.query(p[0], p[1], p[2], () => true, 12); if (h) { let b = 0; for (let k = 1; k < 3; k++) if (h.b[k] > h.b[b]) b = k; SQB[i] = skG.vid[h.t * 3 + b]; } }
log('da', SK.idx.length / 3, 'quần', SQ.idx.length / 3);

/* ---------- 6. tóc, tai, mắt ---------- */
const HEAD = BONES.indexOf('head');
const headW = m => { const n = m.pos.length / 3; m.si = new Uint8Array(n * 4); m.sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { m.si[i * 4] = HEAD; m.sw[i * 4] = 1; } };
deco.forEach(headW);
/* tóc mới: giảm chi tiết */
const HAIR = (() => { const [o] = MS.simplify(RH.hair.idx, RH.hair.pos, 3, 6000 * 3, 0.01, ['LockBorder']); const c = compact(RH.hair.pos, o); c.nrm = normals(c.pos, c.idx); headW(c); return c; })();
/* lòng trắng mắt: cầu nhỏ ngay sau mống mắt */
for (const ir of deco.filter(m => m.key === 'iris')) {
  const n = ir.pos.length / 3, c = [0, 0, 0], nn = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { c[k] += ir.pos[i * 3 + k] / n; nn[k] += ir.nrm[i * 3 + k]; }
  const L = Math.hypot(...nn); for (let k = 0; k < 3; k++) nn[k] /= L;
  if (nn[2] < 0) for (let k = 0; k < 3; k++) nn[k] = -nn[k];
  const r = 0.0118, o = c.map((v, k) => v - nn[k] * (r + 0.0009));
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
const POS = new Float32Array(NV * 3), NRM = new Float32Array(NV * 3), OSI = new Uint8Array(NV * 4), OSW = new Uint8Array(NV * 4), OG = new Uint8Array(NV), OF = new Int16Array(NV), OL = new Uint8Array(NV * 4), IDX = new Uint16Array(NI);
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
put('pos', QP); put('nrm', QN); put('si', OSI); put('sw', OSW); put('gid', OG); put('fib', OF); put('aux', OL); put('base', BASE); put('idx', IDX);
const bin = Buffer.concat(chunks);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'body.bin'), bin);
let sole = 1; for (let i = 0; i < SK.pos.length / 3; i++) sole = Math.min(sole, SK.pos[i * 3 + 1]);
J.sole = +sole.toFixed(4);
const meta = {
  source: 'BodyParts3D 4.0 © Database Center for Life Science (DBCLS), CC BY 4.0 — https://dbarchive.biosciencedbc.jp/en/bodyparts3d/ ; da bọc theo lớp cơ, cơ xô, bụng 6 múi, quần short dựng thêm',
  units: 'm', nv: NV, ni: NI, tris: NI / 3, mid, ext, off, fibScale: 0.4, layers: groupsOut,
  groups: keys.map(k => ({ k, name: GROUPS[k][0], role: GROUPS[k][1], mat: GROUPS[k][2] })),
  bones: BONES, joints: J, parts: ['Skin', 'hair (dựng thêm)', ...new Set(deco.filter(m => m.key !== 'hair' && m.key !== 'lip' && m.name !== 'pupil').map(m => m.full))].sort(),
};
fs.writeFileSync(path.join(OUT, 'body.json'), JSON.stringify(meta));
const gz = zlib.gzipSync(bin, { level: 9 }).length + zlib.gzipSync(JSON.stringify(meta), { level: 9 }).length;
log(`→ ${NI / 3} tam giác, ${NV} đỉnh; lớp ${groupsOut.map(g => g.name + ':' + g.count / 3).join(' ')}`);
log(`body.bin ${(bin.length / 1024).toFixed(0)} KB, gzip (bin+json) ${(gz / 1024).toFixed(0)} KB`);
