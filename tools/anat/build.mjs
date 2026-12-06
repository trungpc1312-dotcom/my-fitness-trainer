/* Tiền xử lý mô hình giải phẫu cho hình 3D (mục F).
   Nguồn: BodyParts3D 4.0 © DBCLS, CC BY 4.0 (dữ liệu thô không nằm trong repo).
   Chạy: node tools/anat/build.mjs [thư mục chứa atlas.json + body-*.bin]
   Ra:   vendor/anat/body.bin + vendor/anat/body.json
   Các bước: chọn lớp cơ nông + xương lộ → giảm chi tiết (meshoptimizer) → dựng cơ xô
   → ước lượng khớp từ xương → tính trọng số skin → lượng tử hoá. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { MeshoptSimplifier as MS } from 'meshoptimizer';
import { openAtlas, SRC } from './src.mjs';
import { GROUPS, PICK, norm } from './select.mjs';
import { buildLats } from './lats.mjs';
import { restJoints, BONES, skinWeights } from './rig.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'vendor/anat');
const SCALE = Number(process.env.ANAT_KEEP || 0.8); /* hệ số chung cho tỉ lệ giữ tam giác */

await MS.ready;
const { parts, get } = openAtlas(SRC);
const P = n => get(parts.find(p => p.name === n));

/* da toàn thân → chỉ giữ đầu + cổ trên; mép cắt nghiêng (trước thấp dưới cằm, sau cao dưới chân tóc)
   và lùi vào trong ~4 mm để nối liền với cơ cổ/cơ thang bên dưới */
const yCut = z => 1.486 - 0.15 * z;
function cropHead(m) {
  /* cắt tam giác đúng theo mặt cắt (tạo đỉnh mới trên mép) để mép da thẳng, không răng cưa */
  const P = Array.from(m.pos), Nn = Array.from(m.nrm, v => v / 32767), out = [];
  const f = i => P[i * 3 + 1] - yCut(P[i * 3 + 2]);
  const cache = new Map();
  const cut = (a, b) => {
    const key = a < b ? a + ':' + b : b + ':' + a; if (cache.has(key)) return cache.get(key);
    const fa = f(a), fb = f(b), t = fa / (fa - fb), i = P.length / 3;
    for (let c = 0; c < 3; c++) { P.push(P[a * 3 + c] + (P[b * 3 + c] - P[a * 3 + c]) * t); Nn.push(Nn[a * 3 + c] + (Nn[b * 3 + c] - Nn[a * 3 + c]) * t); }
    cache.set(key, i); return i;
  };
  for (let t = 0; t < m.idx.length; t += 3) {
    const v = [m.idx[t], m.idx[t + 1], m.idx[t + 2]], ins = v.map(i => f(i) >= 0), n = ins.filter(Boolean).length;
    if (n === 3) out.push(...v);
    else if (n === 1) { const k = ins.indexOf(true), a = v[k], b = v[(k + 1) % 3], c = v[(k + 2) % 3]; out.push(a, cut(a, b), cut(a, c)); }
    else if (n === 2) { const k = ins.indexOf(false), c = v[k], a = v[(k + 1) % 3], b = v[(k + 2) % 3]; const ac = cut(a, c), bc = cut(b, c); out.push(a, b, bc, a, bc, ac); }
  }
  const nv = P.length / 3;
  for (let i = 0; i < nv; i++) {
    const d = f(i); if (d < -1e-6 || d > 0.02) continue;
    const k = 0.004 * (1 - Math.max(0, d) / 0.02), l = Math.hypot(Nn[i * 3], Nn[i * 3 + 1], Nn[i * 3 + 2]) || 1;
    for (let c = 0; c < 3; c++) P[i * 3 + c] -= Nn[i * 3 + c] / l * k;
  }
  m.pos = Float32Array.from(P); m.nrm = Int16Array.from(Nn, v => Math.round(Math.max(-1, Math.min(1, v)) * 32767)); m.idx = Uint32Array.from(out);
}

/* ---------- 1. chọn + giảm chi tiết ---------- */
const meshes = []; /* {name,key,kind,pos:Float32Array,nrm:Float32Array,idx:Uint32Array} */
let srcTris = 0;
for (const p of parts) {
  if (!/muscular|skeletal|connective|integumentary|sensory/.test(p.system)) continue;
  const n = norm(p.name), rule = PICK.find(r => r.re.test(n));
  if (!rule) continue;
  const m = get(p);
  if (rule.kind === 'skinhead') cropHead(m);
  srcTris += m.idx.length / 3;
  const target = Math.max(30 * 3, Math.floor(m.idx.length * Math.min(1, rule.keep * SCALE) / 3) * 3);
  /* hàn đỉnh trùng vị trí (đường nối pháp tuyến) để giảm chi tiết được */
  const remap = MS.generatePositionRemap(m.pos, 3);
  let idx = m.idx.map(i => remap[i]);
  if (target < idx.length) {
    let [out] = MS.simplify(idx, m.pos, 3, target, 0.12, rule.kind === 'skinhead' ? ['LockBorder'] : []);
    if (out.length > target * 1.25) [out] = MS.simplify(idx, m.pos, 3, target, 0.2, ['Permissive']);
    if (out.length >= 36) idx = out;
  }
  /* gom đỉnh còn dùng */
  const map = new Int32Array(m.pos.length / 3).fill(-1); let nv = 0;
  for (const i of idx) if (map[i] < 0) map[i] = nv++;
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), ni = new Uint32Array(idx.length);
  for (let i = 0; i < map.length; i++) if (map[i] >= 0) {
    const j = map[i];
    for (let c = 0; c < 3; c++) { pos[j * 3 + c] = m.pos[i * 3 + c]; nrm[j * 3 + c] = m.nrm[i * 3 + c] / 32767; }
  }
  for (let i = 0; i < idx.length; i++) ni[i] = map[idx[i]];
  const side = p.bounds[0][0] + p.bounds[1][0] > 0 ? 1 : -1;
  meshes.push({ name: n, full: p.name, key: rule.key, kind: rule.kind, side, pos, nrm, idx: ni });
}

/* lòng trắng mắt: cầu nhỏ ngay sau mống mắt */
for (const ir of meshes.filter(m => m.key === 'iris')) {
  const n = ir.pos.length / 3, c = [0, 0, 0], nn = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { c[k] += ir.pos[i * 3 + k] / n; nn[k] += ir.nrm[i * 3 + k]; }
  const L = Math.hypot(...nn); for (let k = 0; k < 3; k++) nn[k] /= L;
  if (nn[2] < 0) for (let k = 0; k < 3; k++) nn[k] = -nn[k];
  const r = 0.0118, o = c.map((v, k) => v - nn[k] * (r + 0.0009));
  const pos = [], nrm = [], idx = [], NA = 14, NB = 18;
  for (let a = 0; a <= NA; a++) for (let b = 0; b <= NB; b++) {
    const th = Math.PI * a / NA, ph = 2 * Math.PI * b / NB, d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
    pos.push(...d.map((v, k) => o[k] + v * r)); nrm.push(...d);
  }
  for (let a = 0; a < NA; a++) for (let b = 0; b < NB; b++) { const p0 = a * (NB + 1) + b, p1 = p0 + NB + 1; idx.push(p0, p0 + 1, p1, p0 + 1, p1 + 1, p1); }
  meshes.push({ name: 'sclera', full: 'eyeball (dựng thêm)', key: 'sclera', kind: 'head', side: ir.side, pos: new Float32Array(pos), nrm: new Float32Array(nrm), idx: new Uint32Array(idx) });
}

/* ---------- 2. khớp tư thế nghỉ từ xương ---------- */
const J = restJoints(P);

/* ---------- 3. cơ xô tự dựng ---------- */
const under = meshes.filter(m => ['serr', 'abs', 'lowb', 'teres', 'infra'].includes(m.key) || /hip bone|vertebra|sacrum|scapula/i.test(m.name));
for (const s of [1, -1]) meshes.push({ name: 'latissimus dorsi', full: (s > 0 ? 'Left' : 'Right') + ' latissimus dorsi (dựng thêm)', key: 'lats', kind: 'lats', side: s, ...buildLats(under, J, s) });

/* ---------- 4. trọng số skin ---------- */
let nv = 0, ni = 0;
for (const m of meshes) { m.v0 = nv; nv += m.pos.length / 3; ni += m.idx.length; }
console.log("nv", nv, "ni", ni / 3);
{ const per = {}; for (const m of meshes) { const q = per[m.key] || (per[m.key] = [0, 0]); q[0] += m.idx.length / 3; q[1] += m.pos.length / 3; } console.log(JSON.stringify(per)); }
if (nv > 65535) throw new Error("quá nhiều đỉnh cho Uint16: " + nv);
const keys = Object.keys(GROUPS);
const POS = new Float32Array(nv * 3), NRM = new Float32Array(nv * 3), GID = new Uint8Array(nv), IDX = new Uint16Array(ni);
const SI = new Uint8Array(nv * 4), SW = new Uint8Array(nv * 4);
let io = 0;
for (const m of meshes) {
  POS.set(m.pos, m.v0 * 3); NRM.set(m.nrm, m.v0 * 3);
  GID.fill(keys.indexOf(m.key), m.v0, m.v0 + m.pos.length / 3);
  for (let i = 0; i < m.idx.length; i++) IDX[io++] = m.idx[i] + m.v0;
  skinWeights(m, J, (vi, ids, ws) => {
    const o = (m.v0 + vi) * 4;
    /* lượng tử 0..255, tổng đúng 255 */
    let sum = 0, best = 0;
    for (let k = 0; k < 4; k++) { SI[o + k] = ids[k] || 0; SW[o + k] = Math.round((ws[k] || 0) * 255); sum += SW[o + k]; if (SW[o + k] > SW[o + best]) best = k; }
    SW[o + best] += 255 - sum;
  });
}

/* ---------- 5. lượng tử + ghi ---------- */
const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], POS[i * 3 + c]); mx[c] = Math.max(mx[c], POS[i * 3 + c]); }
const ext = mx.map((v, c) => (v - mn[c]) / 2), mid = mx.map((v, c) => (v + mn[c]) / 2);
const QP = new Int16Array(nv * 3), QN = new Int8Array(nv * 4);
for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) {
  QP[i * 3 + c] = Math.round((POS[i * 3 + c] - mid[c]) / ext[c] * 32767);
  QN[i * 4 + c] = Math.round(Math.max(-1, Math.min(1, NRM[i * 3 + c])) * 127);
}
const chunks = [], off = {};
let at = 0;
const put = (name, arr) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); off[name] = at; chunks.push(b); at += b.length; const pad = (4 - at % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); at += pad; } };
put('pos', QP); put('nrm', QN); put('si', SI); put('sw', SW); put('gid', GID); put('idx', IDX);
const bin = Buffer.concat(chunks);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'body.bin'), bin);
const meta = {
  source: 'BodyParts3D 4.0 © Database Center for Life Science (DBCLS), CC BY 4.0 — https://dbarchive.biosciencedbc.jp/en/bodyparts3d/ ; cơ xô (latissimus dorsi) dựng thêm',
  units: 'm', nv, ni, tris: ni / 3, mid, ext, off,
  groups: keys.map(k => ({ k, name: GROUPS[k][0], role: GROUPS[k][1], mat: GROUPS[k][2] })),
  bones: BONES, joints: J, parts: [...new Set(meshes.map(m => m.full))].sort(),
};
fs.writeFileSync(path.join(OUT, 'body.json'), JSON.stringify(meta));
const gz = zlib.gzipSync(bin, { level: 9 }).length + zlib.gzipSync(JSON.stringify(meta), { level: 9 }).length;
console.log(`nguồn ${srcTris} tam giác → ${ni / 3} tam giác, ${nv} đỉnh, ${meshes.length} phần`);
console.log(`body.bin ${(bin.length / 1024).toFixed(0)} KB, gzip (bin+json) ${(gz / 1024).toFixed(0)} KB`);
const per = {}; for (const m of meshes) per[m.key] = (per[m.key] || 0) + m.idx.length / 3;
console.log(JSON.stringify(per));
