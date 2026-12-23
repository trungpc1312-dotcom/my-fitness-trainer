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
import { rebuildHead, facePaint, cavityAO, hairline, hairLocks, meshSDF, surfaceNets, keepBig } from './face.mjs';
import { smoothRegions, top4, sdRegion, OUTLINE } from './regions.mjs';
import { splitAxilla, dropBits, AX } from './axilla.mjs';
import { girths } from './girth.mjs';
import { armWeights } from './armw.mjs';
import { bulk } from './bulk.mjs';
import { weld, subdivide, normals, adjacency, boundary, smoothField, taubin, TriGrid, fiberFrames, outerShell, cutMesh, fillHoles, smoothBoundary } from './skin.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'vendor/anat');
const SKIN_TRIS = Number(process.env.ANAT_SKIN || 55000), SHORTS_TRIS = 9000;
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
S.idx = dropBits(S.pos, S.idx);
const WALLS = new Map(); let WKEY = null;
for (const sx of [1, -1]) { const r = splitAxilla(S.pos, S.idx, sx); S = { pos: r.pos, idx: r.idx }; WKEY = r.kp; for (const [k, v] of r.walls) WALLS.set(k, v); log('tách nách', r.n, 'đỉnh, đáy', r.y0.toFixed(3)); }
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
const HAIRPAINT = d => 0.62 * ss(-0.011, 0.001, d) + 0.38 * ss(-0.001, 0.005, d);
/* miệng: theo lưới môi gốc (khe miệng ở giữa viền môi, mặt trước môi) */
const MOUTH = (() => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const m of deco.filter(m => m.key === 'lip')) for (let i = 0; i < m.pos.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], m.pos[i + k]); hi[k] = Math.max(hi[k], m.pos[i + k]); }
  return { y: lo[1] + 0.0092, z: hi[2] - 0.004 }; })();
log('miệng', JSON.stringify(MOUTH));
const RH = rebuildHead(S, EYES, { mouth: MOUTH, log, dump: process.env.DUMP ? (o => { fs.writeFileSync('/tmp/g/head.json', JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, m]) => [k, { pos: Array.from(m.pos, v => +v.toFixed(5)), idx: Array.from(m.idx) }])))); process.exit(0); }) : null });
S = weld(RH.S.pos, RH.S.idx, MS.generatePositionRemap(RH.S.pos, 3));
if (process.env.HEADDUMP) { /* xem nhanh đầu (công cụ phát triển): da trên cổ + tóc + mắt */
  const sel = (m, y0) => { const o = []; for (let t = 0; t < m.idx.length; t += 3) if (m.pos[m.idx[t] * 3 + 1] > y0) o.push(m.idx[t], m.idx[t + 1], m.idx[t + 2]); const c = compact(m.pos, Uint32Array.from(o)); return { pos: Array.from(c.pos, v => +v.toFixed(5)), idx: Array.from(c.idx) }; };
  const FMd = RH.M, LK = hairLocks(RH.hair, FMd, hairline(FMd)), HLd = hairline(FMd), sk = sel(S, 1.38), fp = facePaint(Float32Array.from(sk.pos), FMd, LIPG);
  sk.paint = Array.from({ length: sk.pos.length / 3 }, (_, i) => [+fp.lip[i].toFixed(2), +Math.max(fp.brow[i], 0.8 * fp.lash[i], HAIRPAINT(HLd([sk.pos[i * 3], sk.pos[i * 3 + 1], sk.pos[i * 3 + 2]]))).toFixed(2)]);
  fs.writeFileSync(process.env.HEADDUMP, JSON.stringify({ skin: sk, hair: sel(RH.hair, 0), locks: { pos: Array.from(LK.pos), idx: Array.from(LK.idx), ln: LK.ln }, eyes: EYES, iris: deco.filter(m => m.key === 'iris').map(m => ({ pos: Array.from(m.pos), idx: Array.from(m.idx) })), ears: deco.filter(m => m.key === 'ear').map(m => ({ pos: Array.from(m.pos), idx: Array.from(m.idx) })) }));
  log('HEADDUMP xong'); process.exit(0);
}
const FM = RH.M, HL = hairline(FM), LOCKS = hairLocks(RH.hair, FM, HL);
/* đường nối cổ (đầu dựng lại ↔ da thân ở y = 1,476): làm trơn dải ±1,5 cm cho liền mạch */
{ const An = adjacency(S.pos.length / 3, S.idx); taubin(S.pos, An, 20, Float32Array.from({ length: S.pos.length / 3 }, (_, i) => Math.exp(-(((S.pos[i * 3 + 1] - 1.476) / 0.011) ** 2)))); }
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
/* M3: quanh hõm nách, đỉnh thuộc cánh tay (1) hay thân (0) theo mặt rạch, đo trước khi bọc co; −1 = ngoài vùng */
const WALL = Float32Array.from({ length: nv }, (_, i) => WALLS.get(WKEY(v3(S.pos, i))) ?? -1); /* đỉnh trên hai vách nách: 1 tay, 0 thân, −1 không phải vách */
const TAG = Float32Array.from({ length: nv }, (_, i) => { const [x, y, z] = v3(S.pos, i), ax = Math.abs(x); if (WALL[i] >= 0) return WALL[i]; return y > 1.165 && y < 1.4 && ax > .09 && ax < .27 ? ss(-.003, .003, ax - AX.x(y, z)) : -1; });
const WMASK = Float32Array.from(WALL, w => w >= 0 ? 1 : 0); { const a = adjacency(nv, S.idx); smoothField(WMASK, 1, a, 3, .5); } /* vách + viền: làm mượt vị trí */
log('vách nách', WALL.filter(w => w >= 0).length, 'đỉnh');
const ARMK = new Set(['tri', 'bi', 'brach', 'fore', 'fdelt', 'sdelt', 'rdelt']);
for (let i = 0; i < nv; i++) {
  const p = v3(S.pos, i), n = v3(SN, i);
  const agree = (t, lim) => grid.Nm[t * 3] * n[0] + grid.Nm[t * 3 + 1] * n[1] + grid.Nm[t * 3 + 2] * n[2] > lim;
  const side = p[1] < AX.top ? TAG[i] : -1, okS = t => { const a = ARMK.has(srcs[grid.mesh[t]].key); return side < 0 || (side > .9 ? a : side < .1 ? !a : true); }; /* vách nách: tay chỉ bám cơ tay, thân chỉ bám cơ thân */
  const ht = grid.query(p[0], p[1], p[2], t => srcs[grid.mesh[t]].tgt && okS(t) && agree(t, .25), 3);
  let w = handFade(p) * (1 - ss(1.44, 1.47, p[1])) * ss(0.07, 0.11, p[1]);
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
  const h = ht && ht.d < 0.05 ? ht : grid.query(p[0], p[1], p[2], t => okS(t) && agree(t, -.2), 5) || grid.query(p[0], p[1], p[2], () => true, 8);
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
smoothField(S.pos, 3, A, 40, .5, WMASK);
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
if (process.env.BULKDUMP) { /* xem nhanh bước đắp khối (công cụ phát triển) */
  fs.writeFileSync(process.env.BULKDUMP, JSON.stringify({ J, bones: BONES }));
  for (const [k, a] of [['pos', S.pos], ['idx', S.idx], ['w', W], ['wm', WMASK]]) fs.writeFileSync(process.env.BULKDUMP + '.' + k, Buffer.from(a.buffer, a.byteOffset, a.byteLength));
  log('BULKDUMP xong'); process.exit(0);
}

/* da trên cạp quần (eo, mông nhỡ trên) theo chậu, không theo đùi */
{
  const legB = BONES.map((b, j) => /^(th|sn|foot|hipH|knH)/.test(b) ? j : -1).filter(j => j >= 0);
  for (let i = 0; i < nv; i++) {
    const [x, y, z] = v3(S.pos, i); if (Math.abs(x) > 0.2 || y > 1.12) continue;
    const f = ss(0.93, 1.03, y); if (f <= 0) continue;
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
/* trọng số vai – nách – cổ, làm mượt, mức xoắn cánh tay */
const ISLAT = Uint8Array.from(GID, g => g === keys.indexOf('lats') ? 1 : 0);
if (process.env.WDUMP) for (const [k, a] of [['w0', W], ['p0', S.pos], ['i0', S.idx], ['tag', TAG], ['lat', ISLAT]]) fs.writeFileSync(process.env.WDUMP + '.' + k, Buffer.from(a.buffer, a.byteOffset, a.byteLength));
/* phần trọng số thuộc một nhóm xương */
const ARMRE = /^(ua|fa|hand|fing|elH|sh[ACH]|delt|idx|mid|rng|lit|pol)/;
const partOf = re => { const js = BONES.map((b, j) => re.test(b) ? j : -1).filter(j => j >= 0); return Float32Array.from({ length: nv }, (_, i) => { let a = 0, t = 0; for (let b = 0; b < NB; b++) t += W[i * NB + b]; for (const j of js) a += W[i * NB + j]; return a / (t || 1); }); };
/* cạp quần – mông trên: da dày hơn sau khi đắp khối nên chuyển đùi → chậu trên dải rộng hơn */
{ const ar = partOf(ARMRE);
  smoothField(W, NB, A, 40, .5, Float32Array.from({ length: nv }, (_, i) => { const y = S.pos[i * 3 + 1]; return Math.abs(S.pos[i * 3]) < .2 && ar[i] < .2 ? ss(.86, .92, y) * (1 - ss(1.04, 1.1, y)) : 0; })); }
armWeights({ W, pos: S.pos, A, TAG, ISLAT, J });
const SI = new Uint8Array(nv * 4), SWf = new Float32Array(nv * 4);
for (let i = 0; i < nv; i++) {
  const row = []; for (let b = 0; b < NB; b++) if (W[i * NB + b] > 1e-4) row.push([b, W[i * NB + b]]);
  row.sort((a, b) => b[1] - a[1]); const top = row.slice(0, 4); let s = top.reduce((a, e) => a + e[1], 0);
  if (!s) { top.push([0, 1]); s = 1; }
  top.forEach((e, k) => { SI[i * 4 + k] = e[0]; SWf[i * 4 + k] = e[1] / s; });
}
/* ---------- 3a. đắp khối cơ (mục M1): sau trọng số (trọng số theo dáng gốc, không đổi), trước nhóm/viền cơ, vân thớ, bóng khe, quần ---------- */
if (!process.env.NOBULK) { bulk({ pos: S.pos, nrm: SN, A, J, arm: partOf(ARMRE), leg: partOf(/^(th|sn|foot|hipH|knH)/) }); smoothField(S.pos, 3, A, 40, .5, WMASK);
  /* mép sau vách nách (cơ xô phình sát vách): là phẳng nếp gấp */
  smoothField(S.pos, 3, A, 80, .5, Float32Array.from({ length: nv }, (_, i) => TAG[i] >= 0 && TAG[i] < .5 ? 1 - ss(.025, .055, Math.hypot(Math.abs(S.pos[i * 3]) - .157, S.pos[i * 3 + 1] - 1.23, S.pos[i * 3 + 2] + .068)) : 0));
  /* hai góc đỉnh vách nách (trước, sau): chỗ tay – thân – vách gặp nhau hay xoăn thành nếp khi giơ tay → là phẳng */
  for (const [x, y, z] of [[.163, 1.287, -.09], [.169, 1.28, .012]]) smoothField(S.pos, 3, A, 60, .5, Float32Array.from({ length: nv }, (_, i) => 1 - ss(.012, .032, Math.hypot(Math.abs(S.pos[i * 3]) - x, S.pos[i * 3 + 1] - y, S.pos[i * 3 + 2] - z))));
  SN = normals(S.pos, S.idx); log('đắp khối cơ'); }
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
majority(GID, A, nv, 3);
/* ---------- 3b. biên vùng cơ mượt (mục K5): đường biên trơn + khoảng cách tới biên, nhãn bên kia biên ---------- */
const DMAX = 0.0255, gChest = keys.indexOf('chest'), gFd = keys.indexOf('fdelt');
/* da cánh tay dưới vòm nách: không thuộc cơ ngực dù trùng hình chiếu */
const ARM = new Float32Array(nv);
{ const armB = BONES.map((b, j) => /^(ua|elH|shC)/.test(b) ? j : -1).filter(j => j >= 0);
  for (let i = 0; i < nv; i++) { let a = 0; for (const j of armB) a += W[i * NB + j]; ARM[i] = Math.min(1, a) * (1 - ss(1.3, 1.325, S.pos[i * 3 + 1])); } }
const SDC = Float32Array.from({ length: nv }, (_, i) => sdRegion('chest', v3(S.pos, i), ARM[i])), SDF = Float32Array.from({ length: nv }, (_, i) => sdRegion('fdelt', v3(S.pos, i)));
/* ngực lớn + vai trước theo đường viền giải tích; đỉnh cũ nằm ngoài viền → nhóm gần nhất khác */
for (let i = 0; i < nv; i++) {
  if (SDC[i] < 0) GID[i] = gChest; else if (SDF[i] < 0) GID[i] = gFd;
  else if (GID[i] === gChest || GID[i] === gFd) {
    const p = v3(S.pos, i), h = grid.query(p[0], p[1], p[2], t => { const m = srcs[grid.mesh[t]]; return m.mat === 'm' && m.key !== 'chest' && m.key !== 'fdelt'; }, 4);
    GID[i] = p[1] > 1.4 || !h || h.d > 0.03 ? gSkin : keys.indexOf(srcs[grid.mesh[h.t]].key);
  }
}
/* cơ cánh tay chỉ tô trên da thuộc cánh tay (không lan sang nếp vòm nách của thân) */
{ const kA = new Set(['tri', 'bi', 'brach'].map(k => keys.indexOf(k))), armB = BONES.map((b, j) => /^(ua|elH|sh[HC]|fa|delt)/.test(b) ? j : -1).filter(j => j >= 0);
  for (let i = 0; i < nv; i++) if (kA.has(GID[i])) { let a = 0; for (const j of armB) a += W[i * NB + j]; if (a < .72) GID[i] = gSkin; } }
/* bờ ngoài cơ xô chạy chéo từ nách xuống mào chậu (chữ V); phần ngoài đường này là cơ chéo bụng (dưới) và sườn */
{ const gL = keys.indexOf('lats'); for (let i = 0; i < nv; i++) { const y = S.pos[i * 3 + 1]; if (GID[i] === gL && y < 1.2 && Math.abs(S.pos[i * 3]) > .085 + Math.max(0, y - 1.02) * .5) GID[i] = y < 1.09 ? gAbs : gSkin; } }
/* mép cơ xô gợn theo tam giác lưới cơ gốc: khuếch tán riêng vùng xô ~1 cm, lấy đường 0,5; đỉnh rời vùng nhận nhãn láng giềng */
{
  const gL = keys.indexOf('lats'), F = Float32Array.from(GID, g => g === gL ? 1 : 0), G0 = GID.slice(), free = new Set(['abs', 'serr', 'skin'].map(k => keys.indexOf(k)));
  smoothField(F, 1, A, 90, .5); const TL = .42, todo = [];
  for (let i = 0; i < nv; i++) { if (G0[i] !== gL && F[i] > TL && free.has(G0[i])) GID[i] = gL; else if (G0[i] === gL && F[i] <= TL) { GID[i] = 255; todo.push(i); } }
  for (let it = 0; it < 200 && todo.some(i => GID[i] === 255); it++) { const H = GID.slice(); for (const i of todo) { if (GID[i] !== 255) continue; const c = new Map(); for (let j = A.off[i]; j < A.off[i + 1]; j++) { const g = GID[A.nb[j]]; if (g !== 255 && g !== gL) c.set(g, (c.get(g) || 0) + 1); } let b = 255, bv = 0; for (const [g, v] of c) if (v > bv) { bv = v; b = g; } H[i] = b; } GID.set(H); }
  for (const i of todo) if (GID[i] === 255) GID[i] = gL;
}
const RG = smoothRegions(GID, A, S.pos, { its: 60, maxD: DMAX, bias: { [keys.indexOf('lats')]: i => 0.2 * ss(1.12, 1.2, S.pos[i * 3 + 1]) - 0.06 * (1 - ss(1.0, 1.08, S.pos[i * 3 + 1])) } }), RD = RG.D, T4 = top4(RG.Phi, nv);
for (let i = 0; i < nv; i++) { if (SDC[i] < 0) GID[i] = gChest; else if (SDF[i] < 0) GID[i] = gFd; else if (GID[i] === gChest || GID[i] === gFd) GID[i] = gSkin; }
log('biên vùng cơ mượt');
/* toạ độ vân thớ theo nhóm cơ (ngực lớn, vai trước: quạt tính trong shader) */
for (let i = 0; i < nv; i++) {
  const k = keys[GID[i]], p = v3(S.pos, i), f = FR.get(k + (p[0] >= 0 ? 'L' : 'R')) || (k === 'glute' && FR.get('gmed' + (p[0] >= 0 ? 'L' : 'R')));
  /* cơ chi: thớ chạy dọc trục chi (toạ độ = cung quanh trục, mốc ở giữa mặt cơ) */
  const LB = { tri: ['sh', 'el', -1, .045], bi: ['sh', 'el', 1, .045], quad: ['hip', 'kn', 1, .075], ham: ['hip', 'kn', -1, .075], calf: ['kn', 'an', -1, .05] }[k];
  if (LB) { const s = sideOf(p[0]), a = J[LB[0]][s], b = J[LB[1]][s], t = (p[1] - a[1]) / (b[1] - a[1]); FIB[i] = Math.atan2(p[0] - a[0] - (b[0] - a[0]) * t, (p[2] - a[2] - (b[2] - a[2]) * t) * LB[2]) * LB[3] || 1e-4; }
  else if (f) FIB[i] = (p[0] - f.c[0]) * f.a2[0] + (p[1] - f.c[1]) * f.a2[1] + (p[2] - f.c[2]) * f.a2[2] || 1e-4;
}
const PEC = {};
/* khối ngực: căng đầy, gờ dưới ngực + nếp dưới, rãnh giữa ngực (dịch theo pháp tuyến, làm mượt) */
{
  const DP = new Float32Array(nv), CREASE = new Float32Array(nv);
  for (let i = 0; i < nv; i++) {
    const [x, y] = v3(S.pos, i), ax = Math.abs(x), nz = SN[i * 3 + 2], sc = -SDC[i];
    if (nz < 0 || y < 1.05 || y > 1.45) continue;
    const front = ss(0.1, 0.45, nz), low = 1 - ss(1.255, 1.33, y), wm = ss(0.02, 0.04, ax);
    /* khối: vòm đầy nhất ở nửa dưới-giữa, thoải dần về nách và xương đòn */
    let d = 0.0065 * ss(0, 0.045, sc) * (0.35 + 0.65 * low) + 0.002 * ss(0, 0.012, sc);
    const cr = Math.exp(-(((sc + 0.005) / 0.007) ** 2)) * low * wm;
    d -= 0.0035 * cr; CREASE[i] = Math.exp(-(((sc + 0.004) / 0.008) ** 2)) * low * wm * front;
    const g = Math.exp(-((x / 0.009) ** 2)) * ss(1.235, 1.265, y) * (1 - ss(1.375, 1.4, y));
    d -= 0.003 * g; CREASE[i] = Math.max(CREASE[i], .8 * g * front);
    /* rãnh nông giữa bó đòn và bó ức, rãnh delta – ngực */
    const I = OUTLINE.chest.ins, th = Math.atan2(y - I[1], I[0] - ax), r = Math.hypot(y - I[1], I[0] - ax);
    if (sc > 0) d -= 0.0014 * Math.exp(-((((th - 0.29) * r) / 0.006) ** 2)) * ss(0.03, 0.07, r);
    d -= 0.0018 * Math.exp(-(((SDC[i] - SDF[i]) / 0.006) ** 2)) * (1 - ss(0.004, 0.01, Math.min(Math.abs(SDC[i]), Math.abs(SDF[i]))));
    DP[i] = d * front;
  }
  smoothField(DP, 1, A, 4, .5);
  for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) S.pos[i * 3 + c] += SN[i * 3 + c] * DP[i];
  PEC.crease = CREASE;
  log('khối ngực, rãnh giữa, nếp dưới');
}
/* số đo cơ thể (cm) trên da đầy đủ, trước khi bỏ phần da nằm trong quần (mục M1) */
const GIRTH = girths(S.pos, S.idx, J); log('số đo', JSON.stringify(GIRTH));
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
const keepTri = [];
{ const f = regF(S.pos, 0.014, 0.045), f0 = regF(S.pos, 0, 0);
  /* da trong đáy quần sát đường giữa (vải ở đây trộn trọng số hai đùi): bỏ luôn tới mép gấu để da không trồi qua vải khi dạng chân */
  const crotch = t => { let x = 0, y = 0; for (let k = 0; k < 3; k++) { x += Math.abs(S.pos[S.idx[t + k] * 3]) / 3; y += S.pos[S.idx[t + k] * 3 + 1] / 3; } const z = S.pos[S.idx[t] * 3 + 2]; const e = z > -.02 ? .014 : .03; return x < (z > 0 ? 0.115 : 0.05) && y > 0.66 && y < 0.88 && f0[S.idx[t]] > e && f0[S.idx[t + 1]] > e && f0[S.idx[t + 2]] > e; };
  for (let t = 0; t < S.idx.length; t += 3) if (!(f[S.idx[t]] > 0 && f[S.idx[t + 1]] > 0 && f[S.idx[t + 2]] > 0) && !crotch(t)) keepTri.push(S.idx[t], S.idx[t + 1], S.idx[t + 2]); }
let SH;
{
  /* dựng vải ở tư thế dang hai chân ±20° (hai đùi tách nhau → hai ống quần không dính), rồi đưa ngược về tư thế nghỉ
     bằng nghịch đảo ma trận trộn của từng đỉnh. Mặt vải = mặt đẳng trị của trường khoảng cách tới da (nới + làm mượt). */
  const ANG = 20 * Math.PI / 180, legB = BONES.map(b => { const m = b.match(/^(th|sn|foot|knH|hipH)([LR])$/); return m ? { s: m[2] === 'L' ? 0 : 1, a: (m[1] === 'hipH' ? .5 : 1) * ANG * (m[2] === 'L' ? 1 : -1) } : null; });
  const blend = w => { /* ma trận 2D (x, y) + tịnh tiến của trộn xương; z giữ nguyên */
    let A0 = 0, Bq = 0, tx = 0, ty = 0, sum = 0;
    for (let b = 0; b < NB; b++) { const v = w(b); if (!v) continue; sum += v; const L = legB[b]; if (!L) { A0 += v; continue; } const c = Math.cos(L.a), n = Math.sin(L.a), h = J.hip[L.s]; A0 += v * c; Bq += v * n; tx += v * (h[0] - c * h[0] + n * h[1]); ty += v * (h[1] - n * h[0] - c * h[1]); }
    return [A0 / sum, Bq / sum, tx / sum, ty / sum];
  };
  const fwd = (p, m) => [m[0] * p[0] - m[1] * p[1] + m[2], m[1] * p[0] + m[0] * p[1] + m[3], p[2]];
  const bwd = (p, m) => { const x = p[0] - m[2], y = p[1] - m[3], d = m[0] * m[0] + m[1] * m[1]; return [(m[0] * x + m[1] * y) / d, (-m[1] * x + m[0] * y) / d, p[2]]; };
  const armB = BONES.map((b, j) => /^(ua|fa|hand|fing|elH|shH|delt|idx|mid|rng|lit|pol)/.test(b) ? j : -1).filter(j => j >= 0);
  const PP = new Float32Array(nv * 3), isArm = new Uint8Array(nv);
  for (let i = 0; i < nv; i++) { let a = 0; for (const b of armB) a += W[i * NB + b]; isArm[i] = a > .4 ? 1 : 0; PP.set(fwd(v3(S.pos, i), blend(b => W[i * NB + b])), i * 3); }
  const pt = []; for (let t = 0; t < S.idx.length; t += 3) { const v = [S.idx[t], S.idx[t + 1], S.idx[t + 2]]; if (v.some(i => isArm[i]) || !v.some(i => S.pos[i * 3 + 1] > .5 && S.pos[i * 3 + 1] < 1.09)) continue; pt.push(...v); }
  const nrmP = normals(PP, S.idx), body = { pos: PP, nrm: nrmP, idx: Uint32Array.from(pt) }, col = new TriGrid([body], 0.02);
  const h = 0.004, hx = Math.ceil(.32 / h), nx = 2 * hx + 1, o = [-hx * h, .56, -.2], ny = Math.ceil(.5 / h), nz = Math.ceil(.38 / h);
  const HP = [0, 1].map(s => { const a = ANG * (s ? -1 : 1), c = Math.cos(a), q = Math.sin(a), H = HEM[s], hp = J.hip[s], r = [H.c[0] - hp[0], H.c[1] - hp[1]]; return { c: [hp[0] + c * r[0] - q * r[1], hp[1] + q * r[0] + c * r[1], H.c[2]], n: [c * H.n[0] - q * H.n[1], q * H.n[0] + c * H.n[1], H.n[2]] }; });
  const hemP = p => { const H = HP[p[0] >= 0 ? 0 : 1]; return (p[0] - H.c[0]) * H.n[0] + (p[1] - H.c[1]) * H.n[1] + (p[2] - H.c[2]) * H.n[2]; };
  const V = meshSDF(body, nx, ny, nz, o, h, 0.03, [], false);
  { const T = new Float32Array(V.length), R = 2; for (let ps = 0; ps < 3; ps++) for (const [st, nn] of [[1, nx], [nx, ny], [nx * ny, nz]]) { for (let q = 0; q < V.length; q++) { const c = Math.floor(q / st) % nn; let a = 0, k = 0; for (let d = -R; d <= R; d++) { const e = c + d; if (e < 0 || e >= nn) continue; a += V[q + d * st]; k++; } T[q] = a / k; } V.set(T); } }
  /* độ nới: ôm ở cạp, rộng dần xuống gấu (ống suông) */
  const offOf = p => 0.005 + 0.006 * ss(0.01, 0.16, waistY(p[0], p[2]) - p[1]) + 0.007 * ss(-0.12, 0, hemP(p));
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[(k * ny + j) * nx + i] -= offOf([o[0] + i * h, o[1] + j * h, o[2] + k * h]);
  const m0 = keepBig(surfaceNets(V, nx, ny, nz, o, h)), wm = weld(m0.pos, m0.idx, MS.generatePositionRemap(m0.pos, 3));
  { const A0 = adjacency(wm.pos.length / 3, wm.idx), bd0 = boundary(wm.pos.length / 3, wm.idx), mk = Float32Array.from(bd0, b => b ? 0 : 1);
    for (let it = 0; it < 6; it++) {
      smoothField(wm.pos, 3, A0, 5, .5, mk);
      for (let i = 0; i < wm.pos.length / 3; i++) { const p = v3(wm.pos, i), q = col.query(p[0], p[1], p[2], () => true, 3); if (!q) continue; const nm = [0, 0, 0]; for (let e = 0; e < 3; e++) { const v = col.vid[q.t * 3 + e]; for (let c = 0; c < 3; c++) nm[c] += nrmP[v * 3 + c] * q.b[e]; } const l = Math.hypot(...nm) || 1, d = p.reduce((a, x, c) => a + (x - q.p[c]) * nm[c] / l, 0), off = .75 * offOf(p); if (d < off) for (let c = 0; c < 3; c++) wm.pos[i * 3 + c] += nm[c] / l * (off - d); }
    }
    smoothField(wm.pos, 3, A0, 3, .5, mk);
    /* đáy quần: căng phẳng, không nhọn */
    smoothField(wm.pos, 3, A0, 90, .5, Float32Array.from(mk, (m, i) => m * (1 - ss(0.03, 0.075, Math.abs(wm.pos[i * 3]))) * (1 - ss(0.89, 0.95, wm.pos[i * 3 + 1])) * (1 - ss(-.045, -.012, hemP(v3(wm.pos, i))))));
    /* gấu trong đùi: đẩy vải ra ngoài da lần cuối để da không trồi qua mép */
    for (let it = 0; it < 3; it++) { for (let i = 0; i < wm.pos.length / 3; i++) { const p = v3(wm.pos, i); if (hemP(p) < -.07 || Math.abs(p[0]) > .2 || p[2] < -.04) continue; const q = col.query(p[0], p[1], p[2], () => true, 3); if (!q) continue; const nm = [0, 0, 0]; for (let e = 0; e < 3; e++) { const v = col.vid[q.t * 3 + e]; for (let c = 0; c < 3; c++) nm[c] += nrmP[v * 3 + c] * q.b[e]; } const l = Math.hypot(...nm) || 1, d = p.reduce((a, x, c) => a + (x - q.p[c]) * nm[c] / l, 0), off = .7 * offOf(p); if (d < off) for (let c = 0; c < 3; c++) wm.pos[i * 3 + c] += nm[c] / l * (off - d); } smoothField(wm.pos, 3, A0, 2, .5, Float32Array.from(mk, (m, i) => m * ss(-.09, -.06, hemP(v3(wm.pos, i))) * ss(-.05, -.03, wm.pos[i * 3 + 2]))); }
    /* hướng tam giác ra ngoài */
    const N0 = normals(wm.pos, wm.idx); let sg = 0; for (let i = 0; i < wm.pos.length / 3; i++) { const p = v3(wm.pos, i), q = col.query(p[0], p[1], p[2], () => true, 3); if (q) for (let c = 0; c < 3; c++) sg += N0[i * 3 + c] * (p[c] - q.p[c]); }
    if (sg < 0) for (let t = 0; t < wm.idx.length; t += 3) { const x = wm.idx[t + 1]; wm.idx[t + 1] = wm.idx[t + 2]; wm.idx[t + 2] = x; } }
  const ct = cutMesh(wm.pos, wm.idx, Float32Array.from({ length: wm.pos.length / 3 }, (_, i) => { const p = v3(wm.pos, i); return Math.min(waistY(p[0], p[2]) - 0.006 - p[1], -hemP(p) - 0.004); }));
  { const c = weld(ct.pos, ct.idx, MS.generatePositionRemap(ct.pos, 3)), k = keepBig(c), z = compact(k.pos, k.idx); SH = { pos: z.pos, idx: z.idx }; }
  let n = SH.pos.length / 3, A2 = adjacency(n, SH.idx), bd = boundary(n, SH.idx);
  smoothBoundary(SH.pos, SH.idx, 4, .4);
  /* điểm da ngay dưới mỗi đỉnh vải (vị trí nghỉ + trọng số nội suy) */
  let base = new Float32Array(n * 3), baseN = new Float32Array(n * 3); const Wd = new Float32Array(n * NB), SN0 = normals(S.pos, S.idx);
  for (let i = 0; i < n; i++) {
    const p = v3(SH.pos, i), q = col.query(p[0], p[1], p[2], () => true, 6); if (!q) { Wd[i * NB] = 1; base.set(p, i * 3); continue; }
    for (let e = 0; e < 3; e++) { const v = col.vid[q.t * 3 + e], w = q.b[e]; for (let c = 0; c < 3; c++) { base[i * 3 + c] += S.pos[v * 3 + c] * w; baseN[i * 3 + c] += SN0[v * 3 + c] * w; } for (let b = 0; b < NB; b++) Wd[i * NB + b] += W[v * NB + b] * w; }
  }
  smoothField(Wd, NB, A2, 8, .5);
  smoothField(Wd, NB, A2, 1200, .5, Float32Array.from({ length: n }, (_, i) => (1 - ss(0.07, 0.15, Math.abs(SH.pos[i * 3]))) * (1 - ss(0.9, 0.98, SH.pos[i * 3 + 1])) * (1 - .9 * ss(-.05, -.012, hemP(v3(SH.pos, i))) * ss(.012, .045, SH.pos[i * 3 + 2]))));
  log('quần: vải', n, 'đỉnh');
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
  SH.gid = new Uint8Array(n); SH.fib = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = v3(base, i), nn = v3(baseN, i);
    const agree = t => grid.Nm[t * 3] * nn[0] + grid.Nm[t * 3 + 1] * nn[1] + grid.Nm[t * 3 + 2] * nn[2] > -.2;
    const h = grid.query(p[0], p[1], p[2], t => srcs[grid.mesh[t]].tgt && agree(t), 4);
    if (h) { const m = srcs[grid.mesh[h.t]]; SH.gid[i] = m.mat === 'm' ? keys.indexOf(m.key) : gSkin; const f = FR.get(m.key + (m.side > 0 ? 'L' : 'R')); if (f) SH.fib[i] = (p[0] - f.c[0]) * f.a2[0] + (p[1] - f.c[1]) * f.a2[1] + (p[2] - f.c[2]) * f.a2[2]; } else SH.gid[i] = gSkin;
  }
  majority(SH.gid, A2, n, 3);
  /* viền gấu gập + mép cạp: vòng mép lùi vào trong (độ dày vải), rồi gập lên 1,6 cm phía trong */
  {
    const NS = normals(SH.pos, SH.idx), cnt = new Map();
    for (let t = 0; t < SH.idx.length; t += 3) for (let q = 0; q < 3; q++) { const a = SH.idx[t + q], b = SH.idx[t + (q + 1) % 3], k = a < b ? a * 4194304 + b : b * 4194304 + a; cnt.set(k, (cnt.get(k) || 0) + 1); }
    const nxt = new Map(); for (let t = 0; t < SH.idx.length; t += 3) for (let q = 0; q < 3; q++) { const a = SH.idx[t + q], b = SH.idx[t + (q + 1) % 3], k = a < b ? a * 4194304 + b : b * 4194304 + a; if (cnt.get(k) === 1) nxt.set(a, b); }
    const P = Array.from(SH.pos), I = Array.from(SH.idx), Bx = Array.from(base), BNx = Array.from(baseN), Wx = Array.from(Wd), Gx = Array.from(SH.gid), Fx = Array.from(SH.fib), Sx = Array.from(SEAM);
    const add = (p, src) => { const j = P.length / 3; P.push(...p); Bx.push(...v3(base, src)); BNx.push(...v3(baseN, src)); for (let q = 0; q < NB; q++) Wx.push(Wd[src * NB + q]); Gx.push(SH.gid[src]); Fx.push(SH.fib[src]); Sx.push(0); return j; };
    const seen = new Set(); let loops = 0; const LK = [], DARK = SH.dark = [];
    for (const s0 of nxt.keys()) {
      if (seen.has(s0)) continue;
      const L = []; let v = s0, g = 0; while (!seen.has(v) && g++ < 20000) { seen.add(v); L.push(v); v = nxt.get(v); if (v === undefined) break; }
      if (L.length < 8) continue; loops++;
      const waist = L.reduce((a, i) => a + SH.pos[i * 3 + 1], 0) / L.length > 0.9;
      const T = 0.0032, H = waist ? 0.009 : 0.007, RA = [], RB = [];
      const cx = L.reduce((a, i) => a + SH.pos[i * 3], 0) / L.length, side = cx >= 0 ? 0 : 1;
      L.forEach((i, k) => {
        const p = v3(SH.pos, i);
        /* hướng vào trong mặt vải (xa mép): ngược pháp tuyến mặt gấu (lên đùi) hoặc xuống với cạp;
           hướng vào trong ống: về trục đùi / trục thân, vuông góc với hướng trên */
        let t, r;
        if (waist) { t = [0, -1, 0]; r = [p[0], 0, p[2] - J.pc[2]]; }
        else { const H0 = HP[side], hp = J.hip[side]; t = H0.n.map(x => -x); const q = [p[0] - hp[0], p[1] - hp[1], p[2] - hp[2]], dt = q[0] * t[0] + q[1] * t[1] + q[2] * t[2]; r = q.map((x, c) => x - dt * t[c]); }
        const lr = Math.hypot(...r) || 1; r = r.map(x => x / lr);
        const pa = p.map((x, c) => x - r[c] * T + t[c] * 0.0006), pb0 = pa.map((x, c) => x + t[c] * H - r[c] * 0.0015);
        /* gấu: mép trong gập lên chạm sát da → không nhìn thấy khoảng hở giữa đùi và ống quần */
        let pb = pb0; if (!waist) { const g = p.map((x, c) => x + t[c] * 0.028 - r[c] * 0.004), q = col.query(g[0], g[1], g[2], () => true, 4); if (q) { const l = Math.hypot(g[0] - q.p[0], g[1] - q.p[1], g[2] - q.p[2]) || 1; pb = q.p.map((x, c) => x + (g[c] - x) / l * 0.0008); } }
        RA.push(add(pa, i)); RB.push(add(pb, i)); LK.push(i);
      });
      LK.push(...RA, ...RB); if (!waist) DARK.push(...RB);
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
  /* da đùi ngay dưới gấu đi theo vải (trọng số vải, nhạt dần trong 6 cm, để số đo giữa đùi không đổi): vải trong đùi mềm hơn da, nếu da giữ trọng số riêng thì trồi qua gấu */
  {
    const g = new TriGrid([{ pos: SH.pos, nrm: normals(SH.pos, SH.idx), idx: SH.idx }], 0.02); let c = 0;
    for (let i = 0; i < nv; i++) {
      const p = v3(PP, i); if (isArm[i] || p[1] < .5 || p[1] > .9) continue;
      const k = (1 - Math.max(0, Math.min(1, (hemP(p) - .008) / .056))) ** 2 * ss(-.06, -.03, p[2]); if (k <= 0) continue;
      const q = g.query(p[0], p[1], p[2], t => SH.pos[g.vid[t * 3] * 3] * p[0] >= 0, 9); if (!q || q.d > .17) continue;
      const row = []; for (let b = 0; b < NB; b++) { let w = W[i * NB + b] * (1 - k); for (let e = 0; e < 3; e++) w += k * q.b[e] * WdF[g.vid[q.t * 3 + e] * NB + b]; W[i * NB + b] = w; if (w > 1e-4) row.push([b, w]); }
      row.sort((x, y) => y[1] - x[1]); const top = row.slice(0, 4), t = top.reduce((x, e) => x + e[1], 0) || 1; for (let j = 0; j < 4; j++) { SI[i * 4 + j] = top[j] ? top[j][0] : 0; SWf[i * 4 + j] = top[j] ? top[j][1] / t : 0; }
      S.pos.set(bwd(p, blend(b => { const e = top.find(x => x[0] === b); return e ? e[1] : 0; })), i * 3); c++; /* giữ đúng chỗ dưới vải ở tư thế dang chân */
    }
    log('da theo gấu quần', c, 'đỉnh');
  }
  SH.posP = SH.pos.slice(); /* giảm chi tiết đo ở tư thế dang chân (đáy quần không bị nén) */
  /* đưa về tư thế nghỉ */
  for (let i = 0; i < n; i++) SH.pos.set(bwd(v3(SH.pos, i), blend(b => WdF[i * NB + b])), i * 3);
  SH.nrm = normals(SH.pos, SH.idx);
  /* vòng mép: pháp tuyến theo mặt vải ngoài (không trộn với viền gập → không vệt tối ở gấu) */
  { const N1 = SH.nrm.slice(); for (let i = 0; i < n; i++) { if (!SH.lock[i]) continue; const a = [0, 0, 0]; let k = 0; for (let j = A2.off[i]; j < A2.off[i + 1]; j++) { const q = A2.nb[j]; if (SH.lock[q]) continue; k++; for (let c = 0; c < 3; c++) a[c] += SH.nrm[q * 3 + c]; } if (k) N1.set(a.map(v => v / k), i * 3); } SH.nrm = N1; }
  { /* vải: pháp tuyến mượt (không lốm đốm ở chỗ nếp gấp nhỏ), trừ viền gập giữ cạnh */
    smoothField(SH.nrm, 3, A2, 3, .5, Float32Array.from(SH.lock, l => l ? 0 : 1));
    for (let i = 0; i < n; i++) { const l = Math.hypot(SH.nrm[i * 3], SH.nrm[i * 3 + 1], SH.nrm[i * 3 + 2]) || 1; for (let c = 0; c < 3; c++) SH.nrm[i * 3 + c] /= l; } }
  SH.ao = cavityAO({ pos: SH.pos, idx: SH.idx }, A2, new Float32Array(n).fill(1), 0.006, 30);
  for (const i of SH.dark) SH.ao[i] = 1;
  { const r = smoothRegions(SH.gid, A2, base, { its: 30, maxD: DMAX }); SH.rd = r.D; const t = top4(r.Phi, n); SH.lab4 = t.lab; SH.phi4 = t.val; }
}
log('quần', SH.idx.length / 3, 'tam giác');

/* ---------- 5. giảm chi tiết da + quần ---------- */
function simp(pos, idx, target, flags) {
  if (idx.length / 3 <= target) return idx;
  const [o] = MS.simplify(idx, pos, 3, target * 3, 0.02, flags); return o;
}
/* đầu (mặt) giữ nhiều chi tiết hơn thân: giảm riêng hai phần, khoá mép chung */
const HEADY = 1.486, isHead = t => S.pos[keepTri[t] * 3 + 1] + S.pos[keepTri[t + 1] * 3 + 1] + S.pos[keepTri[t + 2] * 3 + 1] > 3 * HEADY;
const hT = [], bT = []; for (let t = 0; t < keepTri.length; t += 3) (isHead(t) ? hT : bT).push(keepTri[t], keepTri[t + 1], keepTri[t + 2]);
const HEAD_TRIS = 17000;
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
/* thân: giữ pháp tuyến + đỉnh quanh biên nhóm cơ (da giãn đều, biên màu trơn) */
const AW = [0.06, 0.6, 0.05];
const bodyIdx = (() => {
  const at = new Float32Array(nv * 5);
  for (let i = 0; i < nv; i++) { for (let c = 0; c < 3; c++) at[i * 5 + c] = SN[i * 3 + c]; const wm = 1 - Math.min(1, WMASK[i]); at[i * 5 + 3] = Math.min(1, RD[i] / 0.008) * wm; at[i * 5 + 4] = AO[i] * wm; } /* vách nách (khuất): không giữ chi tiết màu */
  return MS.simplifyWithAttributes(Uint32Array.from(bT), S.pos, 3, at, 5, [AW[0], AW[0], AW[0], AW[1], AW[2]], null, (SKIN_TRIS - HEAD_TRIS) * 3, 0.05, ['LockBorder'])[0];
})();
const skinIdx = Uint32Array.from([...headIdx, ...bodyIdx]);
if (process.env.WDUMP) { fs.writeFileSync(process.env.WDUMP + '.si', Buffer.from(skinIdx.buffer)); fs.writeFileSync(process.env.WDUMP + '.p1', Buffer.from(S.pos.buffer, S.pos.byteOffset, S.pos.byteLength)); }
/* aux: [môi, khoảng cách tới biên vùng cơ (0,1 mm), tóc vẽ trên da, bóng khe]; aux2: [ranh bó đòn/ức có dấu (128 ± 0,2 mm), ửng hồng, lòng bàn tay/chân, đường may quần] */
const qd = d => Math.round(Math.min(DMAX, Math.max(0, d)) / 0.0001);
const AUX = new Uint8Array(nv * 4), AUX2 = new Uint8Array(nv * 4);
for (let i = 0; i < nv; i++) {
  AUX[i * 4] = Math.round(Math.min(1, LIP[i]) * 255); AUX[i * 4 + 1] = qd(RD[i]); AUX[i * 4 + 2] = Math.round(Math.min(1, HAIRF[i]) * 255); AUX[i * 4 + 3] = Math.round(AO[i] * 255);
  AUX2[i * 4] = 255; AUX2[i * 4 + 3] = Math.round(ARM[i] * 255); AUX2[i * 4 + 1] = Math.round(Math.min(1, BLUSH[i]) * 255); AUX2[i * 4 + 2] = Math.round(Math.min(1, PALM[i]) * 255);
}
const SK = compact(S.pos, skinIdx, SN, { si: SI, sw: SWf, gid: GID, fib: FIB, aux: AUX, aux2: AUX2, lab4: T4.lab, phi4: T4.val });

/* quần: giữ nguyên vòng mép + viền gập (không giảm chi tiết, mép gấu trơn) */
const shIdx = (() => {
  const [o] = MS.simplifyWithAttributes(SH.idx, SH.posP, 3, Float32Array.from(SH.seamd, d => Math.exp(-(((d - .014) / .003) ** 2))) /* giữ đỉnh dọc đường may */, 1, [.05], SH.lock, SHORTS_TRIS * 3, 0.02, ['LockBorder']);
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
const SQ = compact(SH.pos, shIdx, SH.nrm, { si: SH.si, sw: SH.sw, gid: SH.gid, fib: SH.fib, aux: SHAUX, aux2: SHAUX2, lab4: SH.lab4, phi4: SH.phi4 });
/* đỉnh da gần nhất dưới mỗi đỉnh quần (để kiểm quần không xuyên da) */
const skG = new TriGrid([{ pos: SK.pos, nrm: SK.nrm, idx: SK.idx }], 0.02), SQB = new Uint16Array(SQ.pos.length / 3);
for (let i = 0; i < SQB.length; i++) { const p = v3(SQ.pos, i), same = t => SK.pos[skG.vid[t * 3] * 3] * p[0] >= 0 || p[1] > .9, h = skG.query(p[0], p[1], p[2], same, 4) || skG.query(p[0], p[1], p[2], same, 12); /* cùng một đùi: ống quần không so với da đùi bên kia */ if (h) { let b = 0; for (let k = 1; k < 3; k++) if (h.b[k] > h.b[b]) b = k; SQB[i] = skG.vid[h.t * 3 + b]; } }
log('da', SK.idx.length / 3, 'quần', SQ.idx.length / 3);

/* ---------- 6. tóc, tai, mắt ---------- */
const HEAD = BONES.indexOf('head');
const headW = m => { const n = m.pos.length / 3; m.si = new Uint8Array(n * 4); m.sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { m.si[i * 4] = HEAD; m.sw[i * 4] = 1; } };
deco.forEach(headW);
/* tóc mới: giảm chi tiết */
const HAIR = (() => {
  const [o] = MS.simplify(RH.hair.idx, RH.hair.pos, 3, 2600 * 3, 0.004, ['LockBorder']), c = compact(RH.hair.pos, o); c.nrm = normals(c.pos, c.idx); headW(c);
  const n = c.pos.length / 3, hc = [0, FM.ey + 0.02, FM.ez - 0.085]; c.fib = new Float32Array(n); c.aux2 = new Uint8Array(n * 4);
  /* tóc nền: vân dọc theo góc phương vị, tông tối hơn lọn */
  for (let i = 0; i < n; i++) { const p = v3(c.pos, i); c.fib[i] = Math.atan2(p[0], -(p[2] - hc[2])) * 0.06 || 1e-4; c.aux2[i * 4] = Math.round(255 * (.25 + .35 * (1 - ss(FM.ey + .03, FM.ey + .08, p[1])))); }
  return c;
})();
const LOCK = (() => { const n = LOCKS.pos.length / 3, m = { pos: LOCKS.pos, idx: LOCKS.idx, nrm: LOCKS.nrm, fib: Float32Array.from(LOCKS.fib), aux2: new Uint8Array(n * 4) }; for (let i = 0; i < n; i++) m.aux2[i * 4] = Math.round(255 * Math.min(.98, LOCKS.ln[i])); headW(m); return m; })();
log('tóc', HAIR.idx.length / 3, '+ lọn', LOCK.idx.length / 3);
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
  { name: 'hair', ms: [{ ...HAIR, g: keys.indexOf('hair') }, { ...LOCK, g: keys.indexOf('hair') }] },
  { name: 'sclera', ms: deco.filter(m => m.key === 'sclera').map(m => ({ ...m, g: keys.indexOf('sclera') })) },
  { name: 'iris', ms: deco.filter(m => m.key === 'iris').map(m => ({ ...m, g: keys.indexOf('iris') })) },
];
let NV = 0, NI = 0;
for (const L of layers) for (const m of L.ms) { m.v0 = NV; NV += m.pos.length / 3; NI += m.idx.length; }
if (NV > 65535) throw new Error('quá nhiều đỉnh cho Uint16: ' + NV);
const POS = new Float32Array(NV * 3), NRM = new Float32Array(NV * 3), OSI = new Uint8Array(NV * 4), OSW = new Uint8Array(NV * 4), OG = new Uint8Array(NV), OLB = new Uint8Array(NV * 4), OPH = new Uint8Array(NV * 4), OF = new Int16Array(NV), OL = new Uint8Array(NV * 4), OL2 = new Uint8Array(NV * 4), IDX = new Uint16Array(NI);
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
      if (m.lab4) for (let c = 0; c < 4; c++) { OLB[(m.v0 + i) * 4 + c] = m.lab4[i * 4 + c]; OPH[(m.v0 + i) * 4 + c] = m.phi4[i * 4 + c]; }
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
put('pos', QP); put('nrm', QN); put('si', OSI); put('sw', OSW); put('gid', OG); put('lab4', OLB); put('phi4', OPH); put('fib', OF); put('aux', OL); put('aux2', OL2); put('base', BASE); put('idx', IDX);
const bin = Buffer.concat(chunks);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'body.bin'), bin);
let sole = 1; for (let i = 0; i < SK.pos.length / 3; i++) sole = Math.min(sole, SK.pos[i * 3 + 1]);
J.sole = +sole.toFixed(4);
const meta = {
  source: 'BodyParts3D 4.0 © Database Center for Life Science (DBCLS), CC BY 4.0 — https://dbarchive.biosciencedbc.jp/en/bodyparts3d/ ; da bọc theo lớp cơ, cơ xô, bụng 6 múi, quần short dựng thêm',
  units: 'm', nv: NV, ni: NI, tris: NI / 3, mid, ext, off, fibScale: 0.4, distScale: 0.0001, outline: OUTLINE, girth: GIRTH, layers: groupsOut,
  groups: keys.map(k => ({ k, name: GROUPS[k][0], role: GROUPS[k][1], mat: GROUPS[k][2] })),
  bones: BONES, joints: J, parts: ['Skin', 'hair (dựng thêm)', ...new Set(deco.filter(m => m.key !== 'hair' && m.key !== 'lip' && m.name !== 'pupil').map(m => m.full))].sort(),
};
fs.writeFileSync(path.join(OUT, 'body.json'), JSON.stringify(meta));
const gz = zlib.gzipSync(bin, { level: 9 }).length + zlib.gzipSync(JSON.stringify(meta), { level: 9 }).length;
log(`→ ${NI / 3} tam giác, ${NV} đỉnh; lớp ${groupsOut.map(g => g.name + ':' + g.count / 3).join(' ')}`);
log(`body.bin ${(bin.length / 1024).toFixed(0)} KB, gzip (bin+json) ${(gz / 1024).toFixed(0)} KB`);
