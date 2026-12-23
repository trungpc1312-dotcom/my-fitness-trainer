/* C: Hình 3D mẫu cho 3 bài (Ngực B, Vai B, Chân A).
   Đồng bộ với engine 2D qua phần tử ANS (el, speed, playing); không sửa app.js.
   Toạ độ: Y lên, Z là hướng mặt người khi đứng, X là bên trái người tập. Đơn vị = đơn vị khung xương 2D. */
import * as THREE from '../vendor/three/three.module.min.js';

/* Tỉ lệ cơ thể lấy theo mô hình giải phẫu BodyParts3D (đo khớp từ xương, 1 m = S3 đơn vị),
   để người khối dự phòng và cơ thể giải phẫu dùng chung một khung xương. */
const S3 = 82;
const LEN = { ua: 20.75, fa: 19.27, th: 34.77, sn: 31.53 };
const BODY = { sh: { u: 40.9, lf: 13.1 }, hip: 6.67, head: { u: 61.2, fw: 0.14 }, chest: 11.9, back: 10.5 };
const HAND = { len: 7.4, palm: 1.5 }; /* cổ tay → tâm nắm tay, và độ lệch về phía lòng bàn tay */
/* J.hold[i] = { c: tâm tay cầm, ax: trục tay cầm, r: bán kính }: bàn tay ôm tay cầm. Mặt da lòng bàn tay cách điểm nắm cũ HOLD.palm (đo trên mô hình). */
const HOLD = { palm: 1.6 };
const MUS = { chest: 'Ngực lớn', fdelt: 'Vai trước', tri: 'Tay sau', sdelt: 'Vai giữa', traps: 'Cơ thang', quad: 'Đùi trước', glute: 'Mông', ham: 'Đùi sau', lowb: 'Cơ dựng sống', lats: 'Cơ xô', rdelt: 'Vai sau', bi: 'Tay trước', calf: 'Bắp chân', abs: 'Cơ bụng', infra: 'Cơ dưới gai', teres: 'Cơ tròn lớn', fore: 'Cẳng tay', serr: 'Cơ răng cưa trước', add: 'Cơ khép đùi', brach: 'Cơ cánh tay', gmed: 'Mông nhỡ' };
const VW = { b: 'Nhìn từ sau', f: 'Nhìn chính diện', s: 'Nhìn ngang', t: 'Nhìn từ trên xuống', x: 'Xoay tự do' };
const ANK = 5.54; /* độ cao khớp cổ chân khi lòng bàn chân (da) đặt trên sàn */
const BENCH = { top: 29, w: 10, z0: -58, z1: 54 };

/* ---------- vector nhỏ ---------- */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const P = (b, ...t) => { const r = b.clone(); for (let i = 0; i < t.length; i += 2) r.addScaledVector(t[i], t[i + 1]); return r; };
const N = v => v.clone().normalize();
const lerpV = (a, b, k) => a.clone().lerp(b, k);
const rad = d => d * Math.PI / 180;
const ease = x => .5 - .5 * Math.cos(Math.PI * x);
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);

/* IK hai đoạn trong 3D: khớp giữa hướng về phía `pole`. */
function ik2(root, target, l1, l2, pole) {
  const d = target.clone().sub(root); let dist = d.length() || 1e-6; const dir = d.divideScalar(dist);
  const want = dist; dist = Math.min(Math.max(dist, Math.abs(l1 - l2) + .2), l1 + l2 - .05);
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let p = pole.clone().addScaledVector(dir, -pole.dot(dir));
  if (p.lengthSq() < 1e-6) p = Math.abs(dir.y) < .9 ? V(0, 1, 0).cross(dir) : V(1, 0, 0).cross(dir);
  p.normalize();
  const end = P(root, dir, dist);
  return { mid: P(root, dir, a, p, h), end, err: Math.abs(want - dist) };
}
function torso(lean, lying) {
  if (lying) return { u: V(0, 0, -1), fw: V(0, 1, 0) };
  const r = rad(lean); return { u: V(0, Math.cos(r), Math.sin(r)), fw: V(0, -Math.sin(r), Math.cos(r)) };
}
/* ---- cột sống gập (tuỳ chọn) ----
   J.spine = góc gập (rad, > 0: cuộn trước). J.pc/u/fw khi đó là khung XƯƠNG CHẬU; phần thân trên cuộn dần qua SPN.n đốt
   giữa cạp quần và chân ngực (cao độ lúc nghỉ y0–y1, mét). J.ch = { pc, u, fw } = khung lồng ngực (pc: chỗ tâm hông sẽ nằm
   nếu thân cứng theo ngực) — dùng cho vai, đầu, tay. Không khai báo J.spine thì J.ch là chính khung thân, mọi thứ như cũ. */
const SPN = { n: 5, y0: .985, y1: 1.29, z: -.03, pc: [.876, -.022] };
const spnY = j => SPN.y0 + (SPN.y1 - SPN.y0) * (j - .5) / SPN.n; /* khớp giữa đốt j-1 và j (j = 1..n) */
function chestFrame(J) {
  const { pc, u, fw, spine } = J; if (!spine) return { pc, u, fw };
  const a = spine / SPN.n, c = Math.cos(a), s = Math.sin(a), cz = (SPN.z - SPN.pc[1]) * S3; let x = 0, y = 0;
  for (let j = SPN.n; j; j--) { const cy = (spnY(j) - SPN.pc[0]) * S3, p = x - cy, q = y - cz; x = cy + p * c - q * s; y = cz + p * s + q * c; }
  return { pc: P(pc, u, x, fw, y), u: P(V(), u, Math.cos(spine), fw, Math.sin(spine)), fw: P(V(), fw, Math.cos(spine), u, -Math.sin(spine)) };
}
/* Thân + chân chung cho mọi bài. pc = tâm hai khớp hông. */
function body(J, legs) {
  const { pc, u, fw } = J; J.lf = N(u.clone().cross(fw));
  const C = J.ch = chestFrame(J);
  J.sh = [1, -1].map(s => P(C.pc, C.u, BODY.sh.u, J.lf, BODY.sh.lf * s));
  J.hp = [1, -1].map(s => P(pc, J.lf, BODY.hip * s));
  J.head = P(C.pc, C.u, BODY.head.u, C.fw, J.hfw == null ? BODY.head.fw : J.hfw);
  J.kn = []; J.an = []; J.ferr = 0;
  legs.an.forEach((t, i) => { const r = ik2(J.hp[i], t, LEN.th, LEN.sn, legs.pole[i]); J.kn[i] = r.mid; J.an[i] = r.end; J.ferr = Math.max(J.ferr, r.err, Math.abs(r.end.y - ANK)); });
  J.foot = legs.foot;
  return J;
}
function armsIK(J, wt, poles) {
  J.el = []; J.wr = []; J.herr = 0;
  wt.forEach((t, i) => { const r = ik2(J.sh[i], t, LEN.ua, LEN.fa, poles[i]); J.el[i] = r.mid; J.wr[i] = r.end; J.herr = Math.max(J.herr, r.err); });
}

/* tay cầm thanh đòn: tâm nắm tay (cổ tay + dọc cẳng tay + lệch về lòng bàn tay) trùng chỗ cầm; lặp vài lần vì hướng cẳng tay phụ thuộc IK */
function gripIK(J, grips, up, poles, off = HAND.palm) {
  let wt = grips.map((g, i) => P(g, up, -HAND.len, J.palm[i], -off));
  for (let it = 0; it < 4; it++) {
    armsIK(J, wt, poles);
    wt = grips.map((g, i) => {
      const fa = N(J.wr[i].clone().sub(J.el[i])), pp = J.palm[i].clone().addScaledVector(fa, -J.palm[i].dot(fa)).normalize();
      return P(g, fa, -HAND.len, pp, -off);
    });
  }
  armsIK(J, wt, poles);
}

/* ---------- tư thế từng bài, k: 0 = A, 1 = B ----------
   J.palm[i]: hướng lòng bàn tay mong muốn (để xoay cẳng tay khi cầm tạ). */
const POSE = {
  /* Đẩy ngực tạ đòn ghế phẳng: nằm, đầu về -Z, thanh đòn dọc trục X */
  bench(k) {
    const { u, fw } = torso(0, true);
    const J = body({ pc: V(0, BENCH.top + BODY.back + .4, 20), u, fw, hfw: 1.6 }, {
      an: [V(27, ANK, 46), V(-27, ANK, 46)],
      pole: [N(V(.5, .8, .6)), N(V(-.5, .8, .6))],
      foot: [N(V(.25, 0, 1)), N(V(-.25, 0, 1))],
    });
    /* đáy: thanh chạm ngực dưới; nắm rộng 45 ≈ 1,65 lần bề rộng mỏm vai (27); khuỷu ~57° so với thân → cẳng tay gần thẳng đứng */
    const bar = lerpV(V(0, 84.6, -20.5), V(0, 53.3, -9), k);
    J.grip = [P(bar, X, 22.5), P(bar, X, -22.5)];
    J.palm = [Z, Z];
    J.hold = J.grip.map(c => ({ c, ax: X, r: 1.25 }));
    /* tâm thanh cách mặt lòng bàn tay một bán kính thanh (gripIK đặt tâm ở HAND.palm) */
    gripIK(J, J.grip.map(g => P(g, Z, -(HOLD.palm + 1.25 - HAND.palm))), Y, [N(V(.35, -1, .35)), N(V(-.35, -1, .35))]);
    J.bar = bar;
    return J;
  },
  /* Nâng tạ đơn sang ngang: đứng, người nghiêng trước 12°, tay theo góc (FK) */
  raise(k) {
    const { u, fw } = torso(12);
    const J = body({ pc: V(0, 70.2, -2.5), u, fw }, {
      an: [V(10, ANK, 0), V(-10, ANK, 0)], pole: [Z, Z], foot: [N(V(.12, 0, 1)), N(V(-.12, 0, 1))],
    });
    J.el = []; J.wr = []; J.herr = 0; J.db = []; J.palm = [];
    [1, -1].forEach((s, i) => {
      const ua = N(lerpV(N(V(.22 * s, -1, .18)), N(V(s, .02, .3)), k));
      const fa = N(lerpV(N(V(.12 * s, -1, .32)), N(V(s, -.02, .42)), k));
      J.el[i] = P(J.sh[i], ua, LEN.ua); J.wr[i] = P(J.el[i], fa, LEN.fa);
      /* lòng bàn tay: úp vào đùi lúc thả, úp xuống sàn lúc nâng ngang */
      const pd = N(P(V(), J.lf, -s * (1 - k), Y, -k - .05)); J.palm[i] = pd;
      const pp = pd.clone().addScaledVector(fa, -pd.dot(fa)).normalize();
      const ax = Z.clone().addScaledVector(fa, -Z.dot(fa)).normalize();
      /* cán tạ (bán kính 1,3) nằm trước mặt da lòng bàn tay, ngón ôm quanh cán */
      J.db[i] = { c: P(J.wr[i], fa, HAND.len, pp, HOLD.palm + 1.3), ax };
    });
    J.grip = J.db.map(d => d.c); J.hold = J.db.map(d => ({ c: d.c, ax: d.ax, r: 1.3 }));
    return J;
  },
  /* Squat tạ đòn: thanh trên cơ thang, hông lùi, gối theo mũi chân */
  squat(k) {
    const lean = 26 * k, { u, fw } = torso(lean);
    const pc = lerpV(V(0, 70.2, 0), V(0, 32, -14), k);
    const J = body({ pc, u, fw }, {
      an: [V(13, ANK, 0), V(-13, ANK, 0)],
      pole: [N(V(.35, 0, 1)), N(V(-.35, 0, 1))],
      foot: [N(V(.34, 0, 1)), N(V(-.34, 0, 1))],
    });
    const bar = P(pc, u, 45.2, fw, -7.4);
    J.grip = [P(bar, X, 21), P(bar, X, -21)];
    J.palm = [fw, fw];
    J.hold = J.grip.map(c => ({ c, ax: X, r: 1.25 }));
    gripIK(J, J.grip, u, [1, -1].map(s => N(P(V(.6 * s, 0, 0), u, -1, fw, -.7))), HOLD.palm + 1.25);
    J.bar = bar;
    return J;
  },
};

/* ---------- cấu hình 3 bài ---------- */
const CFG = {
  'nguc|b': { pose: 'bench', start: 's', side: -90, front: [14, 35, 1.32], tgt: V(0, 46, 0), R: 70, eq: ['bench', 'bar'],
    roles: { chest: 1, fdelt: 2, tri: 2 }, shadow: [0, 0, 44, 72] },
  'vai|b': { pose: 'raise', start: 'f', side: 90, front: [14, 12, 1.1], tgt: V(0, 70, 0), R: 76, eq: ['db'],
    roles: { sdelt: 1, traps: 2, fdelt: 2 }, shadow: [0, 2, 34, 22] },
  'chan|a': { pose: 'squat', start: 's', side: 90, front: [14, 12, 1.08], tgt: V(0, 70, -4), R: 80, eq: ['rack', 'bar'],
    roles: { quad: 1, glute: 1, ham: 2, lowb: 2 }, shadow: [0, -4, 36, 30] },
};

/* ---------- mở rộng: bài 3D khai báo ở file riêng js/pose3d/*.js ----------
   Mỗi file (script thường, nạp TRƯỚC js/fig3d.js) đẩy vào window.MFT3D_Q một hàm H => ({ pose, cfg, eq }):
   - pose: { tên: k => J }   (k 0 = A, 1 = B; J giống POSE có sẵn)
   - cfg:  { 'view|id': {...} } (giống CFG; cfg.eq có thể gồm tên dụng cụ mới)
   - eq:   { tên: (ctx) => ({ update(J) {} } | void) }  ctx = { scene, G, eqm, cfg, THREE, H }
   H = trợ giúp dùng chung (V, P, N, lerpV, rad, torso, body, armsIK, gripIK, LEN, BODY, HAND, HOLD, ANK, BENCH).
   body({ pc, u, fw, spine }) (tuỳ chọn): spine = góc cuộn cột sống (rad) → J.ch là khung lồng ngực; J.chin = góc thu cằm (rad).
   J.hold[i] = { c, ax, r } (tuỳ chọn): bàn tay ôm tay cầm tâm c, trục ax, bán kính r — tư thế đặt cổ tay sao cho c cách mặt lòng bàn tay r. */
const EQX = {};
const H3 = { THREE, V, P, N, lerpV, rad, torso, body, armsIK, gripIK, LEN, BODY, HAND, HOLD, ANK, BENCH, POSE, CFG };
(window.MFT3D_Q || []).forEach(f => { try { const x = f(H3) || {}; Object.assign(POSE, x.pose || {}); Object.assign(CFG, x.cfg || {}); Object.assign(EQX, x.eq || {}); } catch (err) { console.warn('pose3d', err); } });

/* ---------- màu từ biến CSS (light-dark được trình duyệt giải) ---------- */
let probe;
function cssColor(v) {
  if (!probe) { probe = document.createElement('i'); probe.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none'; document.body.appendChild(probe); }
  probe.style.color = `var(${v})`;
  return getComputedStyle(probe).color || '#888';
}
const PAL = {};
function readPalette() {
  PAL.hot = new THREE.Color(cssColor('--hot'));
  PAL.body = new THREE.Color(cssColor('--fig2'));
  PAL.dark = new THREE.Color(cssColor('--fig'));
  PAL.eq = new THREE.Color(cssColor('--eq'));
  PAL.card = new THREE.Color(cssColor('--card'));
  PAL.sec = PAL.hot.clone().lerp(PAL.body, .55);
  PAL.floor = PAL.card.clone().lerp(PAL.dark, .07);
  PAL.mus = PAL.body.clone();
  PAL.tissue = PAL.body.clone().lerp(PAL.card, .2);
  PAL.bone = new THREE.Color(0xe9e2cf).lerp(PAL.body, .18);
  /* đầu có da: da trung tính ấm, tóc tối, lòng trắng mắt, mống mắt nâu sẫm, môi hồng nâu */
  const dark = PAL.card.r + PAL.card.g + PAL.card.b < 1;
  /* nhân vật (mục G): da ấm, cơ chính đỏ cố định (không theo màu nhấn), cơ phụ đỏ nhạt, quần xanh than */
  PAL.g = {
    skin: new THREE.Color(dark ? 0xc28d6e : 0xd49c7a), lip: new THREE.Color(dark ? 0xa8675c : 0xb8706a),
    blush: new THREE.Color(dark ? 0xc07866 : 0xd4866f), palm: new THREE.Color(dark ? 0xd2a690 : 0xe6b9a0),
    red: new THREE.Color(0xd8392b), sec: new THREE.Color(0xec8a76), shorts: new THREE.Color(dark ? 0x2a3142 : 0x222a3a), shortsHot: new THREE.Color(0x7a2a2a),
    hair: new THREE.Color(0x35291f), sclera: new THREE.Color(0xe6e2da), iris: new THREE.Color(0x3b2a20),
  };
  PAL.head = {
    s: new THREE.Color(dark ? 0xb98a70 : 0xcf9f84), h: new THREE.Color(0x2b2420), w: new THREE.Color(0xe8e4dc),
    i: new THREE.Color(0x3b2a20),
  };
  PAL.head.l = PAL.head.s.clone().lerp(new THREE.Color(0xb06a62), .5); /* môi gần màu da cho nhẹ nhàng */
}

/* ---------- hình học dùng chung ---------- */
const G = {};
function geoms() {
  if (G.sph) return;
  G.sph = new THREE.SphereGeometry(1, 18, 12);
  G.box = new THREE.BoxGeometry(1, 1, 1);
  G.cyl = new THREE.CylinderGeometry(1, 1, 1, 18);
  G.cap = {};
  G.nose = new THREE.ConeGeometry(1.7, 4, 10);
  G.disc = new THREE.CircleGeometry(1, 40);
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(.6, 'rgba(0,0,0,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); G.shadowTex = new THREE.CanvasTexture(c);
}
/* độ cao trên thân của người khối: số cũ đo từ điểm cách hông 2 đv, vai ở 35 → đổi theo tỉ lệ mới */
const U = x => (x + 2) * BODY.sh.u / 37;
const cap = (r, l) => G.cap[r + ':' + l] || (G.cap[r + ':' + l] = new THREE.CapsuleGeometry(r, l, 4, 12));

const _m = new THREE.Matrix4();
function placeE(m, c, x, y, z, r) { _m.makeBasis(x, y, z); m.quaternion.setFromRotationMatrix(_m); m.position.copy(c); m.scale.set(r[0], r[1], r[2]); }
function placeSeg(m, a, b) { m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize()); }
function limbFrame(a, b, ref) { /* trục: side, along, front (phải tay) */
  const along = N(b.clone().sub(a)); let front = ref.clone().addScaledVector(along, -ref.dot(along));
  if (front.lengthSq() < 1e-6) front = Math.abs(along.y) < .9 ? V(0, 1, 0) : V(0, 0, 1);
  front.normalize(); return [N(along.clone().cross(front)), along, front];
}
/* hướng khớp giữa nhô ra (gối/khuỷu) so với đường gốc-ngọn */
/* mặt duỗi của chi (đùi trước / tay sau): ngược phía đoạn ngọn gập vào; chi thẳng thì dùng fb */
function extSide(a, m, c, fb) {
  const d = N(m.clone().sub(a)), q = c.clone().sub(m), p = q.addScaledVector(d, -q.dot(d));
  const L = p.length(); if (L < 1.5) return fb.clone();
  return p.normalize().negate().lerp(fb, Math.max(0, 1 - L / 6)).normalize();
}

/* ---------- dựng người + dụng cụ ---------- */
function build(cfg) {
  geoms();
  const scene = new THREE.Scene(), mats = {}, muscles = [], parts = [];
  const mat = (key) => mats[key] || (mats[key] = new THREE.MeshLambertMaterial());
  const grp = new THREE.Group(); scene.add(grp); /* người khối (dự phòng khi chưa/không tải được mô hình giải phẫu) */
  const add = (geo, key, mk) => { const m = new THREE.Mesh(geo, mat(key)); grp.add(m); if (mk) { m.userData.m = mk; muscles.push(m); } parts.push(m); return m; };
  const role = k => cfg.roles[k] || 0;
  const mkey = k => role(k) === 1 ? 'hot' : role(k) === 2 ? 'sec' : 'body';

  /* sàn + bóng giả */
  mats.floor = new THREE.MeshBasicMaterial();
  const floor = new THREE.Mesh(G.disc, mats.floor); floor.rotation.x = -Math.PI / 2; floor.scale.setScalar(96); floor.position.y = -.05; scene.add(floor);
  const shm = new THREE.MeshBasicMaterial({ map: G.shadowTex, transparent: true, depthWrite: false });
  const shadow = new THREE.Mesh(G.disc, shm); shadow.rotation.x = -Math.PI / 2; shadow.position.y = .05; scene.add(shadow);

  const B = {
    grp,
    pelvis: add(G.sph, 'body'), abd: add(G.sph, 'body'), chest: add(G.sph, 'body'), neck: add(cap(4, 9), 'body'),
    head: add(G.sph, 'body'), nose: add(G.nose, 'dark'),
    ua: [0, 1].map(() => add(cap(4.4, LEN.ua), 'body')), fa: [0, 1].map(() => add(cap(3.5, LEN.fa), 'body')),
    hand: [0, 1].map(() => add(G.sph, 'body')),
    th: [0, 1].map(() => add(cap(6.6, LEN.th), 'body')), sn: [0, 1].map(() => add(cap(4.8, LEN.sn), 'body')),
    foot: [0, 1].map(() => add(G.box, 'dark')),
    pec: [0, 1].map(() => add(G.sph, mkey('chest'), 'chest')),
    fdelt: [0, 1].map(() => add(G.sph, mkey('fdelt'), 'fdelt')),
    sdelt: [0, 1].map(() => add(G.sph, mkey('sdelt'), 'sdelt')),
    /* cơ thang: 2 bó trên (cổ → mỏm vai) + phần giữa/dưới hình thoi dọc cột sống */
    traps: [0, 1].map(() => add(G.sph, mkey('traps'), 'traps')), traps2: add(G.sph, mkey('traps'), 'traps'),
    lats: [0, 1].map(() => add(G.sph, mkey('lats'), 'lats')),
    rdelt: [0, 1].map(() => add(G.sph, mkey('rdelt'), 'rdelt')),
    scap: [0, 1].map(() => add(G.sph, 'body')), /* cơ dưới gai + tròn lớn trên xương bả vai */
    gmed: [0, 1].map(() => add(G.sph, mkey('glute'), 'glute')),
    bi: [0, 1].map(() => add(G.sph, mkey('bi'), 'bi')),
    calf: [0, 1].map(() => add(G.sph, mkey('calf'), 'calf')),
    tri: [0, 1].map(() => add(G.sph, mkey('tri'), 'tri')),
    quad: [0, 1].map(() => add(G.sph, mkey('quad'), 'quad')),
    ham: [0, 1].map(() => add(G.sph, mkey('ham'), 'ham')),
    glute: [0, 1].map(() => add(G.sph, mkey('glute'), 'glute')),
    lowb: [0, 1].map(() => add(G.sph, mkey('lowb'), 'lowb')),
  };
  if (cfg.one != null) ['quad', 'ham', 'calf', 'glute', 'gmed'].forEach(k => { const m = B[k][1 - cfg.one]; m.material = mat('body'); m.userData.m = ''; });
  const eqm = (geo, key) => { const m = new THREE.Mesh(geo, mat(key)); m.castShadow = key !== 'rack'; return m; };
  const E = {};
  if (cfg.eq.includes('bench')) {
    const g = new THREE.Group(), L = BENCH.z1 - BENCH.z0, zc = (BENCH.z0 + BENCH.z1) / 2;
    const pad = eqm(G.box, 'pad'); pad.scale.set(BENCH.w * 2, 6, L); pad.position.set(0, BENCH.top - 3, zc); g.add(pad);
    const rail = eqm(G.box, 'eq'); rail.scale.set(6, 4, L - 16); rail.position.set(0, BENCH.top - 8, zc); g.add(rail);
    [BENCH.z0 + 12, BENCH.z1 - 14].forEach(z => {
      const p = eqm(G.box, 'eq'); p.scale.set(5, BENCH.top - 8, 5); p.position.set(0, (BENCH.top - 8) / 2, z); g.add(p);
      const f = eqm(G.box, 'eq'); f.scale.set(26, 3, 6); f.position.set(0, 1.5, z); g.add(f);
    });
    scene.add(g); E.bench = g;
  }
  if (cfg.eq.includes('bar')) {
    const g = new THREE.Group();
    const bar = eqm(G.cyl, 'metal'); bar.scale.set(1.25, 150, 1.25); bar.rotation.z = Math.PI / 2; g.add(bar);
    [1, -1].forEach(s => {
      const sl = eqm(G.cyl, 'metal'); sl.scale.set(2.2, 26, 2.2); sl.rotation.z = Math.PI / 2; sl.position.x = s * 60; g.add(sl);
      const pl = eqm(G.cyl, 'plate'); pl.scale.set(15, 4.5, 15); pl.rotation.z = Math.PI / 2; pl.position.x = s * 52; g.add(pl);
      const p2 = eqm(G.cyl, 'plate'); p2.scale.set(11, 3, 11); p2.rotation.z = Math.PI / 2; p2.position.x = s * 56; g.add(p2);
      const co = eqm(G.cyl, 'metal'); co.scale.set(3.2, 2.5, 3.2); co.rotation.z = Math.PI / 2; co.position.x = s * 49; g.add(co);
    });
    scene.add(g); E.bar = g;
  }
  if (cfg.eq.includes('db')) {
    E.db = [0, 1].map(() => {
      const g = new THREE.Group();
      const h = eqm(G.cyl, 'metal'); h.scale.set(1.3, 13, 1.3); h.rotation.z = Math.PI / 2; g.add(h);
      [1, -1].forEach(s => { const w = eqm(G.cyl, 'plate'); w.scale.set(4.6, 5, 4.6); w.rotation.z = Math.PI / 2; w.position.x = s * 8.5; g.add(w); });
      scene.add(g); return g;
    });
  }
  E.x = cfg.eq.filter(n => EQX[n]).map(n => EQX[n]({ scene, G, eqm, cfg, THREE, H: H3 })).filter(Boolean);
  if (cfg.eq.includes('rack')) {
    const g = new THREE.Group(), H = 132, zs = [24, -34];
    [44, -44].forEach(x => zs.forEach(z => { const p = eqm(G.box, 'rack'); p.scale.set(4, H, 4); p.position.set(x, H / 2, z); g.add(p); }));
    [44, -44].forEach(x => {
      const base = eqm(G.box, 'rack'); base.scale.set(5, 3, 66); base.position.set(x, 1.5, -5); g.add(base);
      const saf = eqm(G.box, 'rack'); saf.scale.set(3, 2.4, 62); saf.position.set(x, 59, -5); g.add(saf); /* thanh chặn an toàn ngang đáy */
      const hk = eqm(G.box, 'rack'); hk.scale.set(3, 3, 7); hk.position.set(x, 103, 20); g.add(hk);
    });
    const cross = eqm(G.box, 'rack'); cross.scale.set(92, 4, 4); cross.position.set(0, H, 24); g.add(cross);
    scene.add(g); E.rack = g;
  }

  /* ánh sáng: bán cầu + đèn gắn theo camera để mặt nhìn luôn sáng */
  const cam = new THREE.PerspectiveCamera(30, 1.25, 10, 1200);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8f99, 1.9); scene.add(hemi);
  const dl = new THREE.DirectionalLight(0xffffff, 1.9); dl.position.set(-.6, .9, .4); cam.add(dl); scene.add(cam);
  /* nhân vật có da (mục K7): đèn chính thật sự chiếu chéo từ trên-trái-trước của khung nhìn (đích đèn gắn theo camera),
     có bóng đổ mềm (shadow map 1 đèn, chỉ hình đang chạy chính cập nhật); người khối giữ đèn cũ */
  const dt0 = dl.target, dtc = new THREE.Object3D(); cam.add(dtc);
  const KEY = new THREE.Vector3(-.52, .62, .58).normalize();
  let keyOn = false;
  const R0 = cfg.R;
  const lights = on => {
    keyOn = on; hemi.intensity = on ? 1.4 : 1.9; dl.intensity = on ? 2.6 : 1.9;
    if (on) { dl.target = dtc; hemi.color.set(0xfff6ee); hemi.groundColor.set(0x8d8f96); }
    else { dl.target = dt0; dl.position.set(-.6, .9, .4); }
    dl.castShadow = on;
  };
  /* đặt đèn chính theo khoảng cách camera → đích, khung bóng bao trọn bán kính R quanh đích */
  const keyLight = d => {
    if (!keyOn) return;
    const R = R0; dtc.position.set(0, 0, -d); dl.position.copy(dtc.position).addScaledVector(KEY, 2.2 * R);
    const sc = dl.shadow.camera, r = 1.08 * R;
    if (sc.right !== r) { sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = .7 * R; sc.far = 3.6 * R; sc.updateProjectionMatrix(); }
  };
  dl.shadow.mapSize.set(512, 512); dl.shadow.bias = -.0006; dl.shadow.normalBias = 1; dl.shadow.intensity = .62; dl.shadow.radius = 2.5;

  function setPalette() {
    mat('body').color.copy(PAL.body); mat('dark').color.copy(PAL.dark);
    mat('hot').color.copy(PAL.hot); mat('sec').color.copy(PAL.sec);
    mat('eq').color.copy(PAL.eq); mat('pad').color.copy(PAL.dark).lerp(PAL.body, .25);
    mat('metal').color.copy(PAL.eq).lerp(PAL.dark, .35); mat('plate').color.copy(PAL.dark);
    mat('floor').color.copy(PAL.floor);
    const rk = mat('rack'); rk.color.copy(PAL.eq).lerp(PAL.dark, .2); rk.transparent = true; rk.opacity = .38; rk.depthWrite = false;
  }

  function update(J) {
    if (!grp.visible) return eqUpdate(J);
    const { lf } = J;
    placeE(B.pelvis, P(J.pc, J.u, U(-1)), lf, J.u, J.fw, [12.6, 9, 9.5]);
    const { pc, u, fw } = J.ch || J, um = N(P(V(), u, 1, J.u, 1)), mid = lerpV(P(J.pc, J.u, U(12.5)), P(pc, u, U(12.5)), .5);
    placeE(B.abd, mid, lf, um, N(lf.clone().cross(um)), [12.4, 11, 8.3]);
    placeE(B.chest, P(pc, u, U(25.5)), lf, u, fw, [17.5, 12.5, 10]);
    placeSeg(B.neck, P(pc, u, U(35)), J.head);
    placeE(B.head, J.head, lf, u, fw, [7.8, 9, 8.6]);
    placeE(B.nose, P(J.head, fw, 8.6, u, -1), lf, fw, u.clone().negate(), [1, 1, 1]);
    /* thang giữa + dưới: hình thoi từ gáy xuống ngang đốt ngực 12 */
    placeE(B.traps2, P(pc, u, U(24.5), fw, -7.9), lf, u, fw, [7.2, 11.5, 2.5]);
    [1, -1].forEach((s, i) => {
      placeE(B.pec[i], P(pc, u, U(28.5), fw, 7.7, lf, 7.4 * s), N(P(lf, fw, -.3 * s)), u, N(P(fw, lf, .3 * s)), [8.6, 5.4, 2.3]);
      /* cơ vai bám theo cánh tay: vai giữa ở mặt ngoài/trên, vai trước ở mặt trước */
      const ud = N(J.el[i].clone().sub(J.sh[i]));
      const ob = P(V(), lf, s, u, .5), out = ob.addScaledVector(ud, -ob.dot(ud)).normalize();
      const fwp = fw.clone().addScaledVector(ud, -fw.dot(ud)).normalize(), bkp = fwp.clone().negate();
      placeE(B.sdelt[i], P(J.sh[i], ud, 3.4, out, 3.3, u, .6), ...limbFrame(J.sh[i], J.el[i], out), [5, 7.6, 4.6]);
      placeE(B.fdelt[i], P(J.sh[i], ud, 4, fwp, 2.3, out, -1.2), ...limbFrame(J.sh[i], J.el[i], fwp), [3.6, 6.2, 3.3]);
      placeE(B.rdelt[i], P(J.sh[i], ud, 4, bkp, 2.3, out, -1.2), ...limbFrame(J.sh[i], J.el[i], bkp), [3.6, 6.2, 3.3]);
      /* mặt phẳng nghiêng ra sau-ngoài: dùng cho cơ ôm quanh lưng */
      const tilt = (k, yv) => { const z = N(P(fw, lf, -k * s)), y = N(yv.clone().addScaledVector(z, -yv.dot(z))); return [N(y.clone().cross(z)), y, z]; };
      /* thang trên: dải dốc từ chân cổ ra mỏm vai, nằm sau cổ */
      const nb = P(pc, u, U(35.5), fw, -2.2, lf, 1.5 * s), td = J.sh[i].clone().sub(nb);
      placeE(B.traps[i], P(lerpV(nb, J.sh[i], .48), u, 1.2, fw, -1.2), ...tilt(.15, N(td)), [2.6, td.length() * .55, 3.2]);
      /* cơ xô: từ nách chéo xuống thắt lưng, tạo chữ V */
      placeE(B.lats[i], P(pc, u, U(18.5), fw, -5.6, lf, 10 * s), ...tilt(.55, N(P(u, lf, .38 * s))), [4.6, 13.5, 3.2]);
      placeE(B.scap[i], P(pc, u, U(26), fw, -7.6, lf, 8.2 * s), ...tilt(.35, u), [5, 5.5, 2.4]);
      /* mông lớn thấp, rộng; mông nhỡ ở hông trên-ngoài */
      placeE(B.glute[i], P(J.pc, J.u, U(-4), J.fw, -5.2, lf, 5.4 * s), ...tilt(.25, N(P(u, lf, -.12 * s))), [7.4, 8.4, 4.6]);
      placeE(B.gmed[i], P(J.pc, J.u, U(1.5), J.fw, -3, lf, 9.3 * s), ...tilt(.7, u), [4.4, 4.4, 3.2]);
      /* cơ dựng sống: 2 cột sát cột sống từ xương cùng lên lưng giữa, có rãnh ở giữa */
      placeE(B.lowb[i], P(J.pc, J.u, U(6.5), J.fw, -7, lf, 2.9 * s), lf, u, fw, [2.8, 12.5, 2.7]);
      placeSeg(B.ua[i], J.sh[i], J.el[i]); placeSeg(B.fa[i], J.el[i], J.wr[i]);
      const fa = N(J.wr[i].clone().sub(J.el[i]));
      placeE(B.hand[i], P(J.wr[i], fa, 3), ...limbFrame(J.wr[i], P(J.wr[i], fa, 1), fw), [3.3, 3.6, 2.6]);
      const tb = extSide(J.sh[i], J.el[i], J.wr[i], fw.clone().negate());
      placeE(B.tri[i], P(lerpV(J.sh[i], J.el[i], .55), tb, 2.6), ...limbFrame(J.sh[i], J.el[i], tb), [3.4, 9, 3.2]);
      const bb = tb.clone().negate();
      placeE(B.bi[i], P(lerpV(J.sh[i], J.el[i], .6), bb, 2.2), ...limbFrame(J.sh[i], J.el[i], bb), [3, 7.5, 2.8]);
      placeSeg(B.th[i], J.hp[i], J.kn[i]); placeSeg(B.sn[i], J.kn[i], J.an[i]);
      const kb = extSide(J.hp[i], J.kn[i], J.an[i], fw);
      placeE(B.quad[i], P(lerpV(J.hp[i], J.kn[i], .5), kb, 3.3), ...limbFrame(J.hp[i], J.kn[i], kb), [6, 13, 4.8]);
      placeE(B.ham[i], P(lerpV(J.hp[i], J.kn[i], .5), kb, -3), ...limbFrame(J.hp[i], J.kn[i], kb), [5, 11, 4.2]);
      /* bắp chân: nửa trên mặt sau cẳng chân */
      const sd = N(J.an[i].clone().sub(J.kn[i])), sf = J.foot[i].clone().addScaledVector(sd, -J.foot[i].dot(sd)), cb = (sf.lengthSq() > 1e-4 ? sf.normalize() : fw.clone()).negate();
      placeE(B.calf[i], P(lerpV(J.kn[i], J.an[i], .3), cb, 2.4), ...limbFrame(J.kn[i], J.an[i], cb), [4.2, 8, 3.6]);
      const fd = J.foot[i], heel = P(J.an[i], fd, -3); const toe = P(J.an[i], fd, 11);
      const fm = P(lerpV(heel, toe, .5)); fm.y = ANK / 2;
      placeE(B.foot[i], fm, N(Y.clone().cross(fd)), Y, fd, [6, ANK, 14]);
    });
    eqUpdate(J);
  }
  function eqUpdate(J) {
    if (E.bar && J.bar) E.bar.position.copy(J.bar);
    if (E.x) E.x.forEach(x => x.update && x.update(J));
    if (E.db && J.db) J.db.forEach((d, i) => { E.db[i].position.copy(d.c); E.db[i].quaternion.setFromUnitVectors(X, d.ax); });
    const sh = cfg.shadow; shadow.position.set(J.pc.x + sh[0], .05, (cfg.pose === 'bench' ? 0 : J.pc.z) + sh[1]); shadow.scale.set(sh[2], sh[3], 1);
  }
  return { scene, cam, update, setPalette, muscles, parts, E, mat, grp, floor, shadow, cfg, lights, keyLight };
}

/* ---------- kiểm tra hình học (dùng trong test) ---------- */
function check(cfg) {
  let hand = 0, foot = 0, pen = 0;
  for (let i = 0; i <= 20; i++) {
    const J = POSE[cfg.pose](i / 20);
    hand = Math.max(hand, J.herr); foot = Math.max(foot, J.ferr);
    if (cfg.pose === 'bench') {
      /* chân/tay không chui vào khối ghế; thân không xuyên mặt ghế */
      const segs = [];
      [0, 1].forEach(s => segs.push([J.hp[s], J.kn[s], 6.6], [J.kn[s], J.an[s], 4.8], [J.sh[s], J.el[s], 4.4], [J.el[s], J.wr[s], 3.5]));
      segs.forEach(([a, b, r]) => {
        for (let t = .15; t <= 1; t += .05) {
          const p = lerpV(a, b, t);
          if (p.z < BENCH.z0 || p.z > BENCH.z1) continue;
          const dx = Math.abs(p.x) - BENCH.w, dy = BENCH.top - p.y; /* dy>0: thấp hơn mặt ghế */
          if (dx < r && dy > -r && p.y > 0) pen = Math.max(pen, Math.min(r - dx, r + dy)); /* trong hộp ghế mở rộng bán kính */
        }
      });
      pen = Math.max(pen, BENCH.top - (J.pc.y - BODY.back), BENCH.top - (J.head.y - 9.2));
      /* thanh đòn không chìm vào ngực */
      const pecTop = J.pc.y + BODY.chest; pen = Math.max(pen, pecTop + 1.25 - J.bar.y - 0.6);
    }
    if (cfg.pose === 'raise') J.db.forEach(d => { pen = Math.max(pen, 13 + 4.6 - Math.abs(d.c.x) - (d.c.y > 30 && d.c.y < 72 ? 0 : 99)); });
  }
  return { hand: +hand.toFixed(3), foot: +foot.toFixed(3), pen: +Math.max(0, pen).toFixed(3) };
}

/* ---------- cơ thể giải phẫu (BodyParts3D 4.0 © DBCLS, CC BY 4.0) ----------
   vendor/anat/body.json + body.bin do tools/anat/build.mjs tạo: lưới cơ nông + xương lộ + cơ xô dựng thêm,
   đã có trọng số skin theo 20 xương. Tải bất đồng bộ; trong lúc tải / tải lỗi thì dùng người khối. */
const AN = { st: 'idle', d: null, p: null };
const CURL = rad(88);
const DELT = { k: .3, ax: .6, f: .7 }; /* độ phình tối đa quanh trục, tỉ lệ co dọc trục, phần góc cánh tay mà khối vai giữa theo */
const TWA = .25, TWB = .625; /* phần góc xoắn cánh tay ở gốc và giữa bắp tay */
const _ex = [0, 0]; /* các ngón gập quanh thanh/tay cầm */
function loadAnat() {
  if (AN.p) return AN.p;
  AN.st = 'loading';
  const base = new URL('../vendor/anat/', import.meta.url);
  const get = (f, t) => fetch(new URL(f, base)).then(r => { if (!r.ok) throw new Error(r.status); return r[t](); });
  AN.p = Promise.all([get('body.json', 'json'), get('body.bin', 'arrayBuffer')])
    .then(([m, b]) => { AN.d = parseAnat(m, b); /* nhóm cơ chưa có vai trò nhưng có tên → tự làm vai trò để tô màu/chạm */ AN.d.groups.forEach(q => { if (!q.role && MUS[q.k]) q.role = q.k; }); AN.st = 'ok'; return AN.d; })
    .catch(() => { AN.st = 'fail'; AN.d = null; return null; });
  return AN.p;
}
const basis = (o, x, y, z) => new THREE.Matrix4().makeBasis(x, y, z).setPosition(o);
function armFrame(o, along, h) { const x = h.clone().addScaledVector(along, -h.dot(along)).normalize(); return basis(o, x, along, x.clone().cross(along)); }
const BI = name => ANAT_BONES.indexOf(name);
/* đốt ngón (K2): idx/mid/rng/lit 1–3 (gốc/giữa/ngọn), pol 1–3 (ngón cái: xương bàn 1, đốt gần, đốt xa); mặc định đi cứng theo 'fing' / 'hand' */
const FINGB = ['idx', 'mid', 'rng', 'lit', 'pol'];
const ANAT_BONES = ['torso', 'head', ...['L', 'R'].flatMap(s => ['ua', 'fa', 'faA', 'faB', 'hand', 'fing', 'th', 'sn', 'foot'].map(b => b + s)),
  ...['shH', 'hipH', 'knH', 'elH'].flatMap(h => [h + 'L', h + 'R']), 'clavL', 'clavR', 'deltL', 'deltR',
  ...FINGB.flatMap(f => [1, 2, 3].flatMap(k => [f + k + 'L', f + k + 'R'])), 'uaAL', 'uaAR', 'uaBL', 'uaBR', 'shAL', 'shAR', 'shCL', 'shCR',
  ...Array.from({ length: SPN.n }, (_, k) => 'spn' + (k + 1))]; /* đốt sống (thêm lúc chạy, không có trong tệp dữ liệu): spnN = lồng ngực */
const SP1 = ANAT_BONES.length - SPN.n, CHEST = ANAT_BONES.length - 1;
/* xương nửa góc: [tên, xương gần, xương xa, khớp (khoá trong joints / J)] */
const HELPERS = [['shH', 'clav', 'uaA', 'sh', 'sh'], ['hipH', 'torso', 'th', 'hip', 'hp'], ['knH', 'th', 'sn', 'kn', 'kn'], ['elH', 'ua', 'fa', 'el', 'el']];
const LB = (b, i) => BI(b + (i ? 'R' : 'L'));

function parseAnat(m, buf) {
  const nv = m.nv, q = new Int16Array(buf, m.off.pos, nv * 3), pos = new Float32Array(nv * 3);
  for (let i = 0; i < nv * 3; i++) pos[i] = q[i] / 32767 * m.ext[i % 3] + m.mid[i % 3];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(buf, m.off.nrm, nv * 4), 4), 3, 0, true));
  const si = new Uint8Array(buf, m.off.si, nv * 4), sw = new Uint8Array(buf, m.off.sw, nv * 4);
  /* chia trọng số 'torso' theo cao độ lúc nghỉ: chậu → spn1…spnN, mỗi đỉnh hai đốt kề nhau. Tổng trọng số giữ nguyên, các đốt trùng
     ma trận với chậu khi J.spine không khai báo nên hình không đổi. Đỉnh đã đủ 4 xương thì theo đốt gần nhất. */
  for (let i = 0; i < nv; i++) {
    const t = Math.max(0, Math.min(1, (pos[i * 3 + 1] - SPN.y0) / (SPN.y1 - SPN.y0))) * SPN.n; if (!t) continue;
    for (let k = 0; k < 4; k++) {
      if (si[i * 4 + k] !== 0 || !sw[i * 4 + k]) continue;
      const a = Math.min(SPN.n - 1, Math.floor(t)), b = Math.round((t - a) * sw[i * 4 + k]), at = q => q ? SP1 + q - 1 : 0;
      let e = -1; for (let q = 0; q < 4; q++) if (!sw[i * 4 + q]) e = q;
      if (e >= 0 && b && b < sw[i * 4 + k]) { si[i * 4 + e] = at(a + 1); sw[i * 4 + e] = b; si[i * 4 + k] = at(a); sw[i * 4 + k] -= b; }
      else si[i * 4 + k] = at(t - a < .5 ? a : a + 1);
      break;
    }
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
  const idx = new Uint16Array(buf, m.off.idx, m.ni);
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  /* nhóm cơ của đỉnh (lưu 1-based, 0 = không nhóm) → 0-based, 255 = không nhóm */
  const gid1 = new Uint8Array(buf, m.off.gid, nv), gid = Uint8Array.from(gid1, x => x ? x - 1 : 255);
  const fib = new Int16Array(buf, m.off.fib, nv), aux = new Uint8Array(buf, m.off.aux, nv * 4); /* [môi, khoảng cách tới biên vùng cơ, tóc vẽ trên da, bóng khe] */
  geo.setAttribute('fib', new THREE.BufferAttribute(fib, 1, true));
  /* aux2: [quần: khoảng cách tới mép | tóc: cung từ xoáy, ửng hồng, lòng bàn tay/chân, da: thuộc cánh tay]; lab4/phi4: 4 nhãn cơ mạnh nhất + hàm chỉ thị trơn */
  const aux2 = new Uint8Array(buf, m.off.aux2, nv * 4);
  const lab4 = new Uint8Array(buf, m.off.lab4, nv * 4), phi4 = new Uint8Array(buf, m.off.phi4, nv * 4);
  { const ib = new THREE.InterleavedBuffer(aux2, 4); geo.setAttribute('ln', new THREE.InterleavedBufferAttribute(ib, 1, 0, true)); geo.setAttribute('arm', new THREE.InterleavedBufferAttribute(ib, 1, 3, true)); }
  const layers = {}; (m.layers || []).forEach((L, j) => { layers[L.name] = L; geo.addGroup(L.start, L.count, j); });
  const base = new Uint16Array(buf, m.off.base, layers.shorts ? layers.shorts.nv : 0);
  if (m.bones.join() !== ANAT_BONES.slice(0, SP1).join()) throw new Error('bones');
  /* khung nghỉ của từng xương (mét) */
  const J = m.joints, v = a => V(a[0], a[1], a[2]);
  const R = { ua0: [], fa0: [], h0: [], th0: [], k0: X.clone(), mcp: [], palm: [], grip: [] };
  const rest = new Array(ANAT_BONES.length);
  rest[0] = basis(v(J.pc), X, Y, Z); rest[1] = basis(v(J.head), X, Y, Z);
  for (let i = 0; i < 2; i++) {
    const sh = v(J.sh[i]), el = v(J.el[i]), wr = v(J.wr[i]), mcp = v(J.mcp[i]);
    const ua0 = N(el.clone().sub(sh)), fa0 = N(wr.clone().sub(el)), h0 = N(ua0.clone().cross(fa0));
    R.ua0[i] = ua0; R.fa0[i] = fa0; R.h0[i] = h0; R.mcp[i] = mcp; R.palm[i] = v(J.palm[i]);
    R.grip[i] = lerpV(wr, mcp, .92).addScaledVector(R.palm[i], HAND.palm / S3);
    ['ua', 'uaA', 'uaB'].forEach(b => { rest[LB(b, i)] = armFrame(sh, ua0, h0); });
    ['fa', 'faA', 'faB'].forEach(b => { rest[LB(b, i)] = armFrame(el, fa0, h0); });
    rest[LB('hand', i)] = armFrame(wr, fa0, h0); rest[LB('fing', i)] = armFrame(mcp, fa0, h0);
    /* khung nghỉ đốt ngón: gốc ở khớp, trục y dọc đốt (dùng khi muốn gập từng đốt; mặc định không dùng) */
    if (J.fj) FINGB.forEach(f => { const ch = J.fj[f][i]; for (let k = 0; k < 3; k++) { const a = v(ch[k]), b = v(ch[k + 1]); rest[BI(f + (k + 1) + (i ? 'R' : 'L'))] = armFrame(a, N(b.clone().sub(a)), h0); } });
    const hp = v(J.hip[i]), kn = v(J.kn[i]), an = v(J.an[i]);
    const th0 = N(kn.clone().sub(hp)), sn0 = N(an.clone().sub(kn)); R.th0[i] = th0;
    rest[LB('th', i)] = armFrame(hp, th0, X); rest[LB('sn', i)] = armFrame(kn, sn0, X);
    const f0 = v(J.toe[i]).sub(v(J.heel[i])); f0.y = 0; f0.normalize();
    rest[LB('foot', i)] = basis(an, Y.clone().cross(f0), Y, f0);
  }
  const SC = new THREE.Matrix4().makeScale(S3, S3, S3);
  R.inv = rest.map(r => r && SC.clone().multiply(r.clone().invert())); /* S · rest⁻¹ */
  R.hj = [0, 1].map(i => HELPERS.map(h => v(J[h[3]][i])));
  R.scj = [0, 1].map(i => v(J.scj[i])); R.sh = [0, 1].map(i => v(J.sh[i]));
  /* ma trận co/phình delta trong không gian nghỉ: trục y = trục cánh tay, gốc ở khớp vai */
  R.deltS = [0, 1].map(i => {
    const F = rest[LB('ua', i)], Fi = F.clone().invert(), m = new THREE.Matrix4(), S = new THREE.Matrix4();
    return e => { S.makeScale(1 + e, 1 - e * DELT.ax, 1 + e); return m.multiplyMatrices(F, S).multiply(Fi); };
  });
  R.faRestT = [0, 1].map(i => new THREE.Matrix3().setFromMatrix4(rest[LB('fa', i)]).transpose());
  /* đỉnh theo vùng (để kiểm tra độ giãn) + cạnh tam giác trong vùng */
  const P3 = i => V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  const regs = { shoulder: [[J.sh[0], .11], [J.sh[1], .11]], hip: [[J.hip[0], .2], [J.hip[1], .2]], knee: [[J.kn[0], .09], [J.kn[1], .09]], neck: [[[0, (J.neck[1] + J.neck2[1]) / 2, J.neck2[2]], .08]] };
  const skEnd = layers.skin ? layers.skin.v0 + layers.skin.nv : nv, shL = layers.shorts;
  const inReg = {}; for (const k in regs) { const a = new Uint8Array(nv); regs[k].forEach(([c, r]) => { const cv = v(c); for (let i = 0; i < skEnd; i++) if (P3(i).distanceTo(cv) < r && !(shL && pos[i * 3 + 1] > .56 && pos[i * 3 + 1] < .985 && Math.abs(pos[i * 3]) < .2)) a[i] = 1; }); /* da bị quần che: không tính */ inReg[k] = a; }
  /* quần: đo riêng toàn bộ lưới quần */
  if (shL) { regs.shorts = 1; const a = new Uint8Array(nv); for (let i = shL.v0; i < shL.v0 + shL.nv; i++) a[i] = 1; inReg.shorts = a; }
  const edges = {};
  for (const k in regs) {
    const e = [], a = inReg[k];
    for (let t = 0; t < idx.length; t += 3) { const p = idx[t], q2 = idx[t + 1], r = idx[t + 2]; if (a[p] && a[q2] && a[r]) e.push(p, q2, q2, r, r, p); }
    /* cạnh ngắn (< 1 cm) đo theo mốc 1 cm: lưới da dày hơn lưới cơ, tránh nhiễu của tam giác vụn ở hõm nách */
    const L = new Float32Array(e.length / 2); for (let j = 0; j < e.length; j += 2) L[j / 2] = Math.max(.01, P3(e[j]).distanceTo(P3(e[j + 1]))) * S3;
    edges[k] = { e: Uint32Array.from(e), L };
  }
  /* đỉnh bàn chân (để đo khoảng cách lòng bàn chân – sàn), đỉnh thân (ghế) */
  const footV = [], torsoV = [];
  const fo = [LB('foot', 0), LB('foot', 1)];
  for (let i = 0; i < nv; i++) {
    for (let k = 0; k < 4; k++) { if (fo.includes(si[i * 4 + k]) && sw[i * 4 + k] > 128) footV.push(i); if (((si[i * 4 + k] === 0 || si[i * 4 + k] >= SP1) && pos[i * 3 + 1] < 1.32 || si[i * 4 + k] === 1) && sw[i * 4 + k] > 200) torsoV.push(i); }
  }
  const groups = m.groups;
  const present = [...new Set(gid)].filter(g => g < 255).map(g => groups[g].k);
  /* lân cận của da + quần (làm mượt biên màu cơ) */
  const lim = layers.hair ? layers.hair.start : idx.length;
  const adj = new Array(nv);
  for (let t = 0; t < lim; t += 3) for (let k = 0; k < 3; k++) { const a = idx[t + k], b = idx[t + (k + 1) % 3]; (adj[a] || (adj[a] = [])).push(b); (adj[b] || (adj[b] = [])).push(a); }
  return { m, geo, pos, si, sw, gid, gid1, lab4, phi4, aux, aux2, base, layers, adj, idx, R, edges, footV: Uint32Array.from(new Set(footV)), torsoV: Uint32Array.from(new Set(torsoV)), groups, present, nv };
}

/* ma trận xương từ tư thế J của engine (đơn vị engine) */
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m3 = new THREE.Matrix3();
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _hp = new THREE.Vector3(), _hs = new THREE.Vector3(), _ht = new THREE.Matrix4(), _hm = new THREE.Matrix4();
const _jsh = [], _jel = [];
function hingeOf(a, b, h0, a0, qt) {
  const h0t = h0.clone().applyQuaternion(qt), a0t = a0.clone().applyQuaternion(qt);
  const hf = h0t.applyQuaternion(_q2.setFromUnitVectors(a0t, a));
  const hr = a.clone().cross(b), s = hr.length();
  if (s < 1e-6) return hf;
  hr.divideScalar(s);
  const w = sstep(.05, .25, s) * (hr.dot(hf) > 0 ? 1 : 0);
  return hf.lerp(hr, w).normalize();
}
function rotAbout(F, axis, ang, o) { /* xoay hệ trục khung F quanh `axis` một góc, đặt gốc `o` */
  const q = _q.setFromAxisAngle(axis, ang), x = V(), y = V(), z = V();
  F.extractBasis(x, y, z); x.applyQuaternion(q); y.applyQuaternion(q); z.applyQuaternion(q);
  return basis(o || V().setFromMatrixPosition(F), x, y, z);
}
const FING_T = .9; /* nửa bề dày ngón tay */
/* ---- bàn tay ôm tay cầm (J.hold) ----
   HD: khung bàn tay sau khi xoay sấp/ngửa. Lệch cổ tay (quanh pháp tuyến lòng bàn tay) để đốt ngón nằm dọc trục tay cầm,
   gập/duỗi cổ tay (quanh trục đốt ngón) để tâm tay cầm nằm ngay trước mặt lòng bàn tay; giới hạn góc như khớp thật. */
const _hv = [V(), V(), V()];
function holdLocal(i, r) { /* điểm tâm tay cầm (lúc nghỉ, mét): trước mặt da lòng bàn tay một bán kính */
  const R = AN.d.R; return R.grip[i].clone().addScaledVector(R.palm[i], (HOLD.palm - HAND.palm + r) / S3);
}
function holdHand(HD, hold, i, wr) {
  const R = AN.d.R, inv = R.inv[LB('hand', i)];
  const M = new THREE.Matrix4().multiplyMatrices(HD, inv);
  const pn = N(R.palm[i].clone().transformDirection(M)), hx = _hv[0]; HD.extractBasis(hx, _hv[1], _hv[2]);
  /* 1) lệch quay quanh pháp tuyến lòng bàn tay: trục đốt ngón → trục tay cầm */
  const t = hold.ax.clone().addScaledVector(pn, -hold.ax.dot(pn));
  if (t.lengthSq() > 1e-6) {
    t.normalize(); if (t.dot(hx) < 0) t.negate();
    const dev = Math.max(-.45, Math.min(.45, Math.atan2(pn.dot(hx.clone().cross(t)), hx.dot(t))));
    HD = rotAbout(HD, pn, dev, wr);
  }
  /* 2) gập/duỗi cổ tay quanh trục đốt ngón để điểm nắm hướng về tâm tay cầm */
  HD.extractBasis(hx, _hv[1], _hv[2]);
  const M2 = new THREE.Matrix4().multiplyMatrices(HD, inv), q = holdLocal(i, hold.r).applyMatrix4(M2).sub(wr), c = hold.c.clone().sub(wr);
  q.addScaledVector(hx, -q.dot(hx)); c.addScaledVector(hx, -c.dot(hx));
  if (q.lengthSq() > 1e-6 && c.lengthSq() > 1e-6) {
    const fl = Math.max(-.5, Math.min(.5, Math.atan2(hx.dot(q.clone().cross(c)), q.dot(c))));
    HD = rotAbout(HD, hx, fl, wr);
  }
  return HD;
}
/* góc gập ngón: mô hình chỉ có MỘT xương ngón (gập ở khớp bàn–ngón). Gập ~100° (tay cầm nhỏ thì nắm chặt hơn) để nắm tay
   bọc quanh tay cầm; nếu đầu ngón còn chạm tay cầm thì gập thêm tới khi đầu ngón ra ngoài. */
function holdCurl(hold, i, Mh, hx, mcp) {
  const t0 = AN.d.m.joints.tip[i], tip = V(t0[0], t0[1], t0[2]).applyMatrix4(Mh).sub(mcp), ax = N(hold.ax), q = new THREE.Quaternion(), w = V();
  const inside = a => { w.copy(tip).applyQuaternion(q.setFromAxisAngle(hx, a)).add(mcp).sub(hold.c); return w.addScaledVector(ax, -w.dot(ax)).length() < hold.r + FING_T; };
  let a = rad(100 - 12 * (hold.r - 1.25));
  while (a < rad(130) && inside(a)) a += rad(4);
  return a;
}
/* Nắm từng đốt (K1 + K2): tính trong hệ nghỉ của bàn tay (mét). Mỗi đốt ngón gập quanh trục tay cầm tới khi vừa chạm mặt tay cầm;
   ngón cái dò 4 góc để vòng phía đối diện và khoá gần ngón trỏ. Kết quả là ma trận cục bộ, dùng: out[xương] = out[hand] × L.
   Tay cầm gần như đứng yên so với bàn tay nên lưu đệm theo vị trí làm tròn (~1 mm). */
const GRIPC = new Map();
function gripLocal(i, hold, Mh) {
  const fj = AN.d.m.joints.fj; if (!fj) return null;
  const inv = _hm.copy(Mh).invert(), c = hold.c.clone().applyMatrix4(inv), a = N(hold.ax.clone().transformDirection(inv)), r = hold.r / S3, T = FING_T / S3;
  const key = i + '|' + [c.x, c.y, c.z].map(v => Math.round(v * 1000)).join() + '|' + [a.x, a.y, a.z].map(v => Math.round(v * 40)).join() + '|' + r.toFixed(4);
  let L = GRIPC.get(key); if (L) return L;
  const R = AN.d.R, n = N(R.palm[i].clone()), P3 = q => V(q[0], q[1], q[2]), pt = V();
  /* trục gập: dọc tay cầm, chiều sao cho ngón (hướng xuống −y) gập về phía lòng bàn tay (n) */
  const ax = a.clone(); if (V().crossVectors(ax, V(0, -1, 0)).dot(n) < 0) ax.negate();
  const dist = p => { pt.copy(p).sub(c); return pt.addScaledVector(ax, -pt.dot(ax)).length(); };
  const about = (o, u, ang) => new THREE.Matrix4().makeTranslation(o.x, o.y, o.z).multiply(new THREE.Matrix4().makeRotationAxis(u, ang)).multiply(new THREE.Matrix4().makeTranslation(-o.x, -o.y, -o.z));
  L = {}; const taken = [];
  FINGB.slice(0, 4).forEach(f => {
    const q = fj[f][i].map(P3); let M = new THREE.Matrix4();
    [[-25, 95], [0, 105], [0, 70]].forEach(([lo, hi], k) => {
      const o = q[k].clone().applyMatrix4(M), e = q[k + 1].clone().applyMatrix4(M), w = V(); let best = lo, prev = false;
      for (let d = lo; d <= hi; d += 2.5) {
        w.copy(e).sub(o).applyAxisAngle(ax, rad(d));
        const free = [.5, 1].every(t => dist(V().copy(o).addScaledVector(w, t)) >= r + T);
        if (free) { best = d; prev = true; } else if (prev) break;
      }
      M = about(o, ax, rad(best)).multiply(M); L[f + (k + 1)] = M.clone();
      const e2 = q[k + 1].clone().applyMatrix4(M); taken.push(e2, o.clone().lerp(e2, .5));
    });
  });
  const q = fj.pol[i].map(P3), uln = V(i ? 1 : -1, 0, 0), sg = N(q[2].clone().sub(q[1])), pad = n.clone().multiplyScalar(.6).add(uln.clone().multiplyScalar(.8));
  pad.addScaledVector(sg, -pad.dot(sg)).normalize(); const fl = N(V().crossVectors(sg, pad)), op = V(0, i ? 1 : -1, 0);
  const chain = g => { const m1 = about(q[0], op, rad(g[0])).multiply(about(q[0], fl, rad(g[1]))), m2 = m1.clone().multiply(about(q[1], fl, rad(g[2]))), m3 = m2.clone().multiply(about(q[2], fl, rad(g[3]))); return [m1, m2, m3]; };
  const cost = g => {
    const [m1, m2, m3] = chain(g), p1 = q[1].clone().applyMatrix4(m1), p2 = q[2].clone().applyMatrix4(m2), p3 = q[3].clone().applyMatrix4(m3); let v = 0;
    [p1, p1.clone().lerp(p2, .5), p2, p2.clone().lerp(p3, .5), p3].forEach(p => {
      const e = r + T - dist(p); if (e > 0) v += e * 400;
      taken.forEach(t => { const e2 = 1.7 * T - p.distanceTo(t); if (e2 > 0) v += e2 * 200; });
    });
    v += Math.abs(dist(p3) - r - T) * 60 + Math.max(0, dist(p2) - r - T) * 30;
    const out = p3.clone().sub(c); out.addScaledVector(ax, -out.dot(ax)).normalize(); v += (1 - out.dot(n)) * .35;
    return v + (g[0] * g[0] + g[1] * g[1]) * 2e-5 + (g[2] * g[2] + g[3] * g[3]) * 1e-5;
  };
  const LIM = [[-20, 60], [-25, 45], [-5, 55], [-10, 75]]; let g = [0, 0, 0, 0], gc = cost(g);
  for (let x = -20; x <= 60; x += 16) for (let y = -25; y <= 45; y += 14) for (let z = 0; z <= 50; z += 25) for (let w = 0; w <= 70; w += 35) { const t = [x, y, z, w], v = cost(t); if (v < gc) { gc = v; g = t; } }
  for (let st = 8; st > .8; st /= 2) for (let it = 0; it < 6; it++) for (let k = 0; k < 4; k++) for (const s of [-st, st]) { const t = g.slice(); t[k] = Math.max(LIM[k][0], Math.min(LIM[k][1], t[k] + s)); const v = cost(t); if (v < gc) { gc = v; g = t; } }
  chain(g).forEach((m, k) => { L['pol' + (k + 1)] = m; });
  L.g = g; if (GRIPC.size > 400) GRIPC.clear(); GRIPC.set(key, L); return L;
}
function poseBones(J, out) {
  const R = AN.d.R, set = (i, F) => out[i].multiplyMatrices(F, R.inv[i]);
  const tor = basis(J.pc, J.lf, J.u, J.fw), qt = new THREE.Quaternion().setFromRotationMatrix(tor), C = J.ch || J;
  set(0, tor);
  /* đốt sống: mỗi đốt = đốt dưới × quay spine/n quanh khớp giữa hai đốt (không gian nghỉ, trục X) */
  for (let j = 1; j <= SPN.n; j++) {
    const M = out[SP1 + j - 1].copy(j > 1 ? out[SP1 + j - 2] : out[0]);
    if (J.spine) M.multiply(_ht.makeTranslation(0, spnY(j), SPN.z)).multiply(_hm.makeRotationX(J.spine / SPN.n)).multiply(_ht.makeTranslation(0, -spnY(j), -SPN.z));
  }
  const qc = J.spine ? new THREE.Quaternion().setFromRotationMatrix(basis(C.pc, J.lf, C.u, C.fw)) : qt;
  /* đầu giữ hướng nhìn gần thẳng khi thân nghiêng trước (đứng); nằm thì đầu theo thân */
  /* chuyển mượt theo độ dựng thân (tránh đầu giật khi thân đi qua ngưỡng); J.headFollow: đầu luôn theo thân */
  const wy = J.headFollow ? 0 : Math.max(0, Math.min(1, (C.u.y - .1) / .4)), lean = wy * wy * (3 - 2 * wy) * Math.atan2(C.u.z, Math.max(1e-3, C.u.y)), qh = _q.setFromAxisAngle(J.lf, -.65 * lean + (J.chin || 0));
  /* thu cằm: đầu xoay quanh giữa cổ */
  let hc = J.head; if (J.chin) { const nk = P(C.pc, C.u, 52, C.fw, -1); hc = J.head.clone().sub(nk).applyAxisAngle(J.lf, J.chin).add(nk); }
  set(1, basis(hc, J.lf.clone().applyQuaternion(qh), C.u.clone().applyQuaternion(qh), C.fw.clone().applyQuaternion(qh)));
  for (let i = 0; i < 2; i++) {
    /* đai vai nâng theo độ dang/gập của cánh tay (nhịp vai–cánh tay ~1/4 góc vượt 30°), xoay quanh khớp ức-đòn */
    const ua0 = N(J.el[i].clone().sub(J.sh[i])), elev = Math.acos(Math.max(-1, Math.min(1, -ua0.dot(C.u))));
    const e = Math.max(0, elev - rad(30)) * .25 * (i ? -1 : 1);
    const scp = R.scj[i].clone().applyMatrix4(out[CHEST]);
    const CL = out[LB('clav', i)];
    CL.makeTranslation(scp.x, scp.y, scp.z).multiply(_ht.makeRotationAxis(C.fw, e)).multiply(_hm.makeTranslation(-scp.x, -scp.y, -scp.z)).multiply(out[CHEST]);
    const sh = R.sh[i].clone().applyMatrix4(CL);
    /* khớp vai dời theo đai vai → giải lại IK tay để cổ tay vẫn ở chỗ cầm */
    const dir = N(J.wr[i].clone().sub(J.sh[i])), pole = J.el[i].clone().sub(J.sh[i]); pole.addScaledVector(dir, -pole.dot(dir));
    const ik = ik2(sh, J.wr[i], LEN.ua, LEN.fa, pole), el = ik.mid, wr = ik.end;
    const ua = N(el.clone().sub(sh)), fa = N(wr.clone().sub(el));
    const h = hingeOf(ua, fa, R.h0[i], R.ua0[i], qc);
    set(LB('ua', i), armFrame(sh, ua, h));
    /* xoay cánh tay = nghiêng (đưa trục xương từ lúc nghỉ tới hướng mới theo cung ngắn nhất) + xoắn quanh trục xương.
       Gốc delta bám đai vai nên chỉ nghiêng, gần như không xoắn; xoắn dồn dần xuống giữa cánh tay (uaA → uaB → ua) */
    CL.decompose(_hp, _qa, _hs); const h00 = R.h0[i].clone().applyQuaternion(_qa).applyQuaternion(_q2.setFromUnitVectors(R.ua0[i].clone().applyQuaternion(_qa), ua));
    h00.addScaledVector(ua, -h00.dot(ua)).normalize(); const tw = Math.atan2(ua.dot(h00.clone().cross(h)), h00.dot(h));
    const FU0 = armFrame(sh, ua, h00);
    set(LB('uaA', i), rotAbout(FU0, ua, tw * TWA)); set(LB('uaB', i), rotAbout(FU0, ua, tw * TWB));
    _ex[i] = DELT.k * sstep(rad(20), rad(90), elev);
    const FA = armFrame(el, fa, h);
    /* xoay cẳng tay (sấp/ngửa) để lòng bàn tay hướng đúng chỗ cầm */
    let phi = 0;
    const hold = J.hold && J.hold[i];
    if (hold || (J.palm && J.palm[i])) {
      const c = R.palm[i].clone().applyMatrix3(R.faRestT[i]).applyMatrix3(_m3.setFromMatrix4(FA));
      /* có tay cầm: lòng bàn tay hướng về tâm tay cầm */
      const d = hold ? hold.c.clone().sub(wr) : J.palm[i].clone();
      c.addScaledVector(fa, -c.dot(fa)); d.addScaledVector(fa, -d.dot(fa));
      if (c.lengthSq() > 1e-8 && d.lengthSq() > 1e-8) phi = Math.max(-2.8, Math.min(2.8, Math.atan2(fa.dot(c.clone().cross(d)), c.dot(d))));
    }
    set(LB('fa', i), FA);
    set(LB('faA', i), rotAbout(FA, fa, phi / 3));
    set(LB('faB', i), rotAbout(FA, fa, phi * 2 / 3));
    _jsh[i] = sh; _jel[i] = el;
    let HD = rotAbout(FA, fa, phi, wr);
    if (hold) HD = holdHand(HD, hold, i, wr);
    set(LB('hand', i), HD);
    const mcp = R.mcp[i].clone().applyMatrix4(out[LB('hand', i)]);
    const hx = V(); HD.extractBasis(hx, V(), V());
    set(LB('fing', i), rotAbout(HD, hx, hold ? holdCurl(hold, i, out[LB('hand', i)], hx, mcp) : CURL, mcp));
    /* có tay cầm: gập từng đốt; không thì đi cứng theo xương ngón chung / bàn tay (hành vi cũ) */
    const GL = hold && gripLocal(i, hold, out[LB('hand', i)]);
    if (GL) out[LB('fing', i)].multiplyMatrices(out[LB('hand', i)], GL.mid1);
    for (let f = 0; f < 5; f++) for (let k = 1; k <= 3; k++) { const o = out[BI(FINGB[f] + k + (i ? 'R' : 'L'))]; if (GL) o.multiplyMatrices(out[LB('hand', i)], GL[FINGB[f] + k]); else o.copy(out[LB(f < 4 ? 'fing' : 'hand', i)]); }
    const th = N(J.kn[i].clone().sub(J.hp[i])), sn = N(J.an[i].clone().sub(J.kn[i]));
    const k = hingeOf(th, sn, R.k0, R.th0[i], qt);
    set(LB('th', i), armFrame(J.hp[i], th, k));
    set(LB('sn', i), armFrame(J.kn[i], sn, k));
    /* bàn chân nghiêng nếu tư thế khai báo J.fup (mu bàn chân) + J.fdir (mũi chân); không thì nằm ngang như cũ */
    const fu = J.fup && J.fdir && J.fup[i] ? N(J.fup[i]) : Y;
    const fd = fu === Y ? (q => { q.y = 0; return q.normalize(); })(J.foot[i].clone()) : N(J.fdir[i].clone().addScaledVector(fu, -J.fdir[i].dot(fu)));
    set(LB('foot', i), basis(J.an[i], fu.clone().cross(fd), fu, fd));
    HELPERS.forEach((h, j) => {
      const A = h[1] === 'torso' ? 0 : LB(h[1], i), Bm = LB(h[2], i);
      out[A].decompose(_hp, _qa, _hs); out[Bm].decompose(_hp, _qb, _hs);
      _qa.slerp(_qb, .5);
      const jp = h[4] === 'sh' ? _jsh[i] : h[4] === 'el' ? _jel[i] : J[h[4]][i];
      out[LB(h[0], i)].compose(jp, _qa, _hs.set(S3, S3, S3)).multiply(_ht.makeTranslation(-R.hj[i][j].x, -R.hj[i][j].y, -R.hj[i][j].z));
      /* vai giữa: khối cứng xoay theo ~70% góc cánh tay so với đai vai (nằm chùm lên khớp vai thay vì bị ép dẹt trên đỉnh),
         co ngắn dọc trục + phình nhẹ quanh trục (giữ thể tích) theo góc dang */
      if (h[0] === 'shH') {
        [['shA', .25], ['shC', .75]].forEach(([b, k]) => {
          out[LB('clav', i)].decompose(_hp, _qa, _hs); out[LB('uaA', i)].decompose(_hp, _qb, _hs);
          out[LB(b, i)].compose(jp, _qa.slerp(_qb, k), _hs.set(S3, S3, S3)).multiply(_ht.makeTranslation(-R.sh[i].x, -R.sh[i].y, -R.sh[i].z));
        });
        out[LB('clav', i)].decompose(_hp, _qa, _hs); out[LB('uaA', i)].decompose(_hp, _qb, _hs);
        _qa.slerp(_qb, DELT.f);
        out[LB('delt', i)].compose(jp, _qa, _hs.set(S3, S3, S3)).multiply(_ht.makeTranslation(-R.sh[i].x, -R.sh[i].y, -R.sh[i].z)).multiply(R.deltS[i](_ex[i]));
      }
    });
  }
  return out;
}
function skinN(i, mats) {
  const d = AN.d, nr = d.geo.getAttribute('normal'), x = nr.getX(i), y = nr.getY(i), z = nr.getZ(i); let ox = 0, oy = 0, oz = 0;
  for (let k = 0; k < 4; k++) { const w = d.sw[i * 4 + k] / 255; if (!w) continue; const e = mats[d.si[i * 4 + k]].elements; ox += w * (e[0] * x + e[4] * y + e[8] * z); oy += w * (e[1] * x + e[5] * y + e[9] * z); oz += w * (e[2] * x + e[6] * y + e[10] * z); }
  const l = Math.hypot(ox, oy, oz) || 1; return [ox / l, oy / l, oz / l];
}
/* skin trên CPU (giống shader): dùng cho kiểm tra độ giãn, chân/tay, ghế */
function skinV(i, mats, o) {
  const d = AN.d, p = d.pos, x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
  let ox = 0, oy = 0, oz = 0;
  for (let k = 0; k < 4; k++) {
    const w = d.sw[i * 4 + k] / 255; if (!w) continue;
    const e = mats[d.si[i * 4 + k]].elements;
    ox += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); oy += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); oz += w * (e[2] * x + e[6] * y + e[10] * z + e[14]);
  }
  o[0] = ox; o[1] = oy; o[2] = oz; return o;
}
function stretch(cfg) {
  const d = AN.d, mats = ANAT_BONES.map(() => new THREE.Matrix4());
  const res = { shoulder: 0, hip: 0, knee: 0, neck: 0, shorts: 0, shortsIn: 0, nan: false, sole: 0, grip: 0, bench: 0, phases: 0 };
  const a = [0, 0, 0], b = [0, 0, 0];
  for (let f = 0; f <= 20; f++) {
    const J = POSE[cfg.pose](f / 20); poseBones(J, mats); res.phases++;
    for (const k of Object.keys(d.edges)) {
      const { e, L } = d.edges[k];
      for (let j = 0; j < e.length; j += 2) {
        skinV(e[j], mats, a); skinV(e[j + 1], mats, b);
        const l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        if (!Number.isFinite(l)) { res.nan = true; continue; }
        if (L[j / 2] > 1e-3 && l / L[j / 2] > res[k]) { res[k] = l / L[j / 2]; res.worst = res.worst || {}; res.worst[k] = { f, v: [e[j], e[j + 1]], g: [gk(d.gid[e[j]]), gk(d.gid[e[j + 1]])], p: [...d.pos.slice(e[j] * 3, e[j] * 3 + 3)].map(x => +x.toFixed(3)), L: +L[j / 2].toFixed(3) }; }
      }
    }
    /* quần không chui vào da: khoảng cách có dấu từ đỉnh da gần nhất theo pháp tuyến da (đã skin) */
    const sh = d.layers.shorts;
    if (sh) for (let i = 0; i < sh.nv; i += 3) {
      const v = sh.v0 + i, bv = d.base[i];
      /* chỉ nơi da còn nằm dưới quần (cạp, gấu): da trong quần đã bỏ khi dựng */
      if (Math.hypot(d.pos[v * 3] - d.pos[bv * 3], d.pos[v * 3 + 1] - d.pos[bv * 3 + 1], d.pos[v * 3 + 2] - d.pos[bv * 3 + 2]) > .02) continue;
      skinV(v, mats, a); skinV(bv, mats, b);
      const nr = skinN(bv, mats), dd = (a[0] - b[0]) * nr[0] + (a[1] - b[1]) * nr[1] + (a[2] - b[2]) * nr[2];
      /* so với lúc nghỉ: nơi vải vốn ngoài da ≥ 0,5 đv thì không được vào trong da; nơi sát da thì không lún sâu hơn lúc nghỉ */
      const n0 = d.geo.getAttribute('normal'), dr = ((d.pos[v * 3] - d.pos[bv * 3]) * n0.getX(bv) + (d.pos[v * 3 + 1] - d.pos[bv * 3 + 1]) * n0.getY(bv) + (d.pos[v * 3 + 2] - d.pos[bv * 3 + 2]) * n0.getZ(bv)) * S3;
      const pen = Math.min(dr, .5) - dd;
      if (pen > res.shortsIn) { res.shortsIn = pen; res.worstIn = { f, p: [...d.pos.slice(v * 3, v * 3 + 3)].map(x => +x.toFixed(3)), b: [...d.pos.slice(bv * 3, bv * 3 + 3)].map(x => +x.toFixed(3)) }; }
    }
    let lo = 1e9; for (const i of d.footV) { skinV(i, mats, a); if (!Number.isFinite(a[1])) res.nan = true; lo = Math.min(lo, a[1]); }
    if (Math.abs(lo) > Math.abs(res.sole)) res.sole = lo;
    for (let s = 0; s < 2; s++) {
      const g = d.R.grip[s].clone().applyMatrix4(mats[LB('hand', s)]);
      const t = J.grip ? J.grip[s] : J.db ? J.db[s].c : null;
      if (t) res.grip = Math.max(res.grip, g.distanceTo(t));
    }
    if (cfg.pose === 'bench') for (const i of d.torsoV) {
      skinV(i, mats, a);
      if (a[2] > BENCH.z0 && a[2] < BENCH.z1 && Math.abs(a[0]) < BENCH.w - 1) res.bench = Math.max(res.bench, BENCH.top - a[1]);
    }
  }
  for (const k of ['shoulder', 'hip', 'knee', 'neck', 'shorts', 'shortsIn', 'sole', 'grip', 'bench']) res[k] = +res[k].toFixed(3);
  return res;
}

const gk = g => g < 255 ? AN.d.groups[g].k : '';
/* gắn cơ thể giải phẫu vào cảnh đã dựng */
const ID_MAT = () => new THREE.MeshBasicMaterial({ vertexColors: true });
/* bài một bên (cfg.one = 0 trái, 1 phải): đỉnh thuộc bên kia không tính là cơ đang tập */
const offSide = cfg => cfg.one == null ? () => false : i => (AN.d.pos[i * 3] >= 0 ? 0 : 1) !== cfg.one;
function attachAnat(g) {
  const d = AN.d, src = d.geo, geo = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'skinIndex', 'skinWeight', 'fib', 'ln', 'arm']) geo.setAttribute(k, src.getAttribute(k));
  geo.setIndex(src.index); src.groups.forEach(q => geo.addGroup(q.start, q.count, q.materialIndex));
  const col = new THREE.BufferAttribute(new Uint8Array(d.nv * 3), 3, true), idc = new THREE.BufferAttribute(new Uint8Array(d.nv * 3), 3, true);
  const str = new THREE.BufferAttribute(new Uint8Array(d.nv * 4), 4, true); /* [cơ chính, cơ phụ, gần biên cơ, bóng khe] */
  const off = offSide(g.cfg);
  for (let i = 0; i < d.nv; i++) { idc.array[i * 3] = d.gid1[i]; idc.array[i * 3 + 1] = off(i) ? 255 : 0; } /* đỏ = nhóm cơ, lục = bên không tập */
  geo.setAttribute('color', col); geo.setAttribute('mw', str);
  const mats = d.m.layers.map(L => skinMat(L.name));
  const mesh = new THREE.SkinnedMesh(geo, mats);
  mesh.castShadow = true; mesh.receiveShadow = true;
  const bones = ANAT_BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
  mesh.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
  mesh.frustumCulled = false;
  g.scene.add(mesh);
  g.grp.visible = false; g.lights(true);
  const bm = bones.map(b => b.matrixWorld);
  const base = g.update;
  g.update = J => { base(J); poseBones(J, bm); };
  const roles = g.cfg.roles;
  const sk = d.layers.skin, sh = d.layers.shorts;
  const end = sh ? sh.v0 + sh.nv : sk.v0 + sk.nv;
  g.setColors = () => {
    /* màu nền (da/quần, tóc vẽ, môi, ửng hồng, lòng bàn tay) theo đỉnh; khối cơ đỏ vẽ trong shader theo đường đồng mức 0,5 của
       dốc khoảng cách tới biên vùng (tính lúc dựng trên lưới mịn, biên đã làm trơn) → viền cơ trơn, không răng cưa, không loang */
    const arr = col.array, c = new THREE.Color(), P = PAL.g, mw = str.array, dS = d.m.distScale || 1e-4;
    const role = q => q < 255 ? roles[d.groups[q].role] || 0 : 0;
    /* giá trị mặt nạ của vai trò v = 0,5 + (tổng chỉ thị các nhóm có vai trò − nhóm mạnh nhất không có vai trò)/2: trơn, biên ở 0,5.
       Trên da, ngực lớn và vai trước vẽ bằng đường viền giải tích trong shader (uPec) nên không tính ở đây */
    const an = q => q < d.groups.length && (d.groups[q].k === 'chest' || d.groups[q].k === 'fdelt');
    const mask = (i, v, sho) => { let a = 0, b = 0; for (let k = 0; k < 4; k++) { const L = d.lab4[i * 4 + k]; if (!L) break; const f = d.phi4[i * 4 + k] / 255; if (role(L - 1) === v && (sho || !an(L - 1))) a += f; else b = Math.max(b, f); } return a ? Math.max(0, Math.min(1, .5 + (a - b) / 2)) : 0; };
    mats.forEach(m => m.userData.u.uPec.value.set(roles.chest || 0, roles.fdelt || 0));
    for (let i = 0; i < end; i++) {
      const shorts = sh && i >= sh.v0, q = d.gid[i], gr = q < 255 ? d.groups[q] : null, no = off(i), r = no ? 0 : role(q);
      const dd = d.aux[i * 4 + 1] * dS, e = 1 - sstep(0, .022, dd);
      if (shorts) c.copy(P.shorts);
      else {
        /* mặt hướng thẳng nhận ít ánh sáng trời hơn ngực → nâng nhẹ để cùng tông với thân */
        c.copy(P.skin).multiplyScalar(1 + .06 * sstep(1.5, 1.56, d.pos[i * 3 + 1]));
        c.lerp(P.palm, .7 * d.aux2[i * 4 + 2] / 255).lerp(P.blush, .6 * d.aux2[i * 4 + 1] / 255).lerp(P.lip, d.aux[i * 4] / 255);
        if (gr && gr.mat === 'm' && !r) c.multiplyScalar(1 - .07 * e * e);
        c.lerp(P.hair, d.aux[i * 4 + 2] / 255);
      }
      arr[i * 3] = Math.round(Math.min(1, c.r) * 255); arr[i * 3 + 1] = Math.round(Math.min(1, c.g) * 255); arr[i * 3 + 2] = Math.round(Math.min(1, c.b) * 255);
      mw[i * 4] = no ? 0 : Math.round(mask(i, 1, shorts) * 255); mw[i * 4 + 1] = no ? 0 : Math.round(mask(i, 2, shorts) * 255); mw[i * 4 + 2] = Math.round(e * 255); mw[i * 4 + 3] = d.aux[i * 4 + 3];
    }
    col.needsUpdate = true; str.needsUpdate = true;
    d.m.layers.forEach((L, j) => { const m = mats[j]; if (m.userData.u) { m.userData.u.uRed.value.copy(P.red); m.userData.u.uSec.value.copy(P.sec); } if (P[L.name] && !m.vertexColors) m.color.copy(P[L.name]); });
  };
  const sp = g.setPalette;
  g.setPalette = () => { sp(); g.setColors(); };
  g.setColors();
  g.anat = { mesh, col, idc, mat: mats, idMat: ID_MAT(), black: new THREE.MeshBasicMaterial({ color: 0 }) };
  g.muscles = d.present.slice();
  return g;
}
/* vật liệu: da mềm (vân thớ trên cơ chính/phụ + viền sáng), quần vải, tóc, mắt.
   Mục K: bóng khe nướng sẵn (mw.w) giảm ánh sáng trời + một phần đèn chính; da có ánh sáng "quấn" lệch đỏ ở rìa tối
   (giả tán xạ dưới da) và vùng nửa bóng ấm; bóng đổ tắt bằng uShadow khi hình không chạy chính. */
const CH = THREE.ShaderChunk;
/* trường khoảng cách (cm) tới viền cơ ngực lớn (R) và vai trước (G) trên mặt phẳng trán, nửa trái: x 0–24 cm, y 1,18–1,45 m */
let pecT = null;
function pecTex() {
  if (pecT) return pecT;
  const O = AN.d.m.outline, w = 160, h = 180, px = new Uint8Array(w * h * 4);
  const sd = (P, x, y) => { let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1], t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey))), a = wx - ex * t, b = wy - ey * t; d = Math.min(d, a * a + b * b); const p = y >= P[i][1], q = y < P[j][1], c = ex * wy > ey * wx; if ((p && q && c) || (!p && !q && !c)) s = -s; } return s * Math.sqrt(d); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = (i + .5) / w * .24, y = 1.18 + (j + .5) / h * .27, o = (j * w + i) * 4; [O.chest, O.fdelt].forEach((q, k) => { px[o + k] = Math.round(Math.max(0, Math.min(1, .5 + sd(q.poly, x, y) / .05)) * 255); }); px[o + 3] = 255; }
  pecT = new THREE.DataTexture(px, w, h); pecT.magFilter = pecT.minFilter = THREE.LinearFilter; pecT.needsUpdate = true; return pecT;
}
function skinMat(name) {
  const vc = name === 'skin' || name === 'shorts', skin = name === 'skin';
  const m = new THREE.MeshStandardMaterial({ vertexColors: vc, roughness: skin ? .5 : name === 'shorts' ? .88 : name === 'hair' ? .52 : .3, metalness: 0, side: name === 'shorts' || skin ? THREE.DoubleSide : THREE.FrontSide });
  const rim = skin ? .08 : name === 'shorts' ? .04 : 0;
  /* trên quần: cơ chính hiện đỏ đậm (72%), cơ phụ nhẹ */
  const mix = name === 'shorts' ? [.72, .3] : [1, 1];
  const u = { uFreq: { value: 0.4 / 0.0085 }, uRed: { value: new THREE.Color(0xd8392b) }, uSec: { value: new THREE.Color(0xec8a76) }, uShadow: { value: 1 }, uPec: { value: new THREE.Vector2() }, uPecT: { value: skin ? pecTex() : null } };
  m.userData.u = u;
  /* đèn chính: da quấn sáng theo kênh (đỏ quấn rộng hơn) → rìa tối ấm; vải/tóc quấn nhẹ */
  const wrap = skin ? 'vec3(.42, .2, .14)' : name === 'shorts' ? 'vec3(.12)' : 'vec3(.06)';
  const lpars = CH.lights_physical_pars_fragment
    .replace('vec3 irradiance = dotNL * directLight.color;', `vec3 irradiance = dotNL * directLight.color;
	float nlw = dot( geometryNormal, directLight.direction ); vec3 W3 = ${wrap};
	vec3 irrD = clamp( ( vec3( nlw ) + W3 ) / ( 1. + W3 ), 0., 1. ); irrD = irrD * irrD * ( 3. - 2. * irrD ) * .35 + irrD * .65;
	irrD *= directLight.color;`)
    .replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', 'reflectedLight.directDiffuse += irrD * BRDF_Lambert( material.diffuseColor );');
  const lbegin = CH.lights_fragment_begin.replace(
    'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;',
    `{ float shd = ( directLight.visible && receiveShadow && uShadow > .5 ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		directLight.color *= vec3( shd ) + ${skin ? 'shd * ( 1. - shd ) * vec3( .42, .08, 0. )' : 'vec3( 0. )'}; }`);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float fib;\nattribute vec4 mw;\nattribute float ln;\nattribute float arm;\nvarying float vArm;\nvarying float vFib;\nvarying vec4 vMw;\nvarying float vLn;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFib = fib; vRest = position; vLn = ln; vArm = arm; vMw = ' + (vc ? 'mw' : 'vec4(0.)') + ';');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFib;\nvarying vec4 vMw;\nvarying float vLn;\nvarying vec3 vRest;\nuniform float uFreq;\nuniform vec3 uRed;\nuniform vec3 uSec;\nuniform float uShadow;\nvarying float vArm;\nuniform vec2 uPec;\nuniform sampler2D uPecT;')
      .replace('#include <lights_physical_pars_fragment>', lpars)
      .replace('#include <lights_fragment_begin>', lbegin)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float aw = fwidth(vMw.x) + fwidth(vMw.y) + .02;
        float m1 = smoothstep(.5 - aw, .5 + aw, vMw.x), m2 = smoothstep(.5 - aw, .5 + aw, vMw.y) * (1. - m1);
        float e = vMw.z * vMw.z, fco = vFib * uFreq;
        ${skin ? `/* ngực lớn, vai trước: viền giải tích theo từng điểm ảnh ở tư thế nghỉ; thớ = tia quanh điểm hội tụ (nách / đầu bám xương cánh tay) */
        float cut = 0.;
        if (vRest.y > 1.18 && vRest.y < 1.45 && uPec.x + uPec.y > 0.) {
          float ax = abs(vRest.x); vec2 T = (texture2D(uPecT, vec2(ax / .24, (vRest.y - 1.18) / .27)).rg - .5) * .05;
          float sc = max(max(T.x, -.02 - vRest.z), (vArm - .5) * .02), sf = max(T.y, -.012 - vRest.z), wx = fwidth(ax) + fwidth(vRest.y);
          float pc = 1. - smoothstep(-.6 * wx - .0004, .6 * wx + .0004, sc), pf = (1. - smoothstep(-.6 * wx - .0004, .6 * wx + .0004, sf)) * (1. - pc);
          float r1 = pc * step(.5, uPec.x) * step(uPec.x, 1.5) + pf * step(.5, uPec.y) * step(uPec.y, 1.5), r2 = pc * step(1.5, uPec.x) + pf * step(1.5, uPec.y);
          if (r1 + r2 > .01) {
            float s0 = pc > pf ? sc : sf, ei = 1. - smoothstep(0., .013, -s0); e = ei * ei;
            m1 = max(m1 * (1. - pc - pf), r1); m2 = max(m2 * (1. - pc - pf), r2);
            if (pc > pf) {
              vec2 q = vec2(.194 - ax, vRest.y - 1.322); float th = atan(q.y, q.x), r = length(q);
              /* bó đòn hội tụ thấp hơn bó ức một chút → thớ hai bó lệch hướng, có rãnh ranh giới */
              float up = step(.29, th); if (up > .5) th = atan(vRest.y - 1.312, .194 - ax) + .03;
              fco = th / .088 + .12 * sin(r * 60.);
              float dl = abs(atan(q.y, q.x) - .29) * r; cut = (1. - smoothstep(.0007, .0017 + .6 * wx, dl)) * smoothstep(.015, .05, r);
            } else fco = atan(ax - .214, vRest.y - 1.228) / .1;
          }
        }` : ''}
        vec3 red = uRed * (1. - .3 * e), sec = uSec * (1. - .24 * e);
        diffuseColor.rgb = mix(diffuseColor.rgb, sec, m2 * ${mix[1].toFixed(2)});
        diffuseColor.rgb = mix(diffuseColor.rgb, red, m1 * ${mix[0].toFixed(2)});
        float st = m1 + .7 * m2;
        if (st > .01) {
          float f = fco, w = fwidth(f), s = abs(fract(f) - .5), fade = 1. - smoothstep(.3, .6, w);
          float line = smoothstep(.36 - w, .36 + w, s) * fade;
          float wave = .5 + .5 * sin(f * 6.2832);
          diffuseColor.rgb *= 1. - st * (.4 * line - .10 * wave * fade);
        }
        ${skin ? 'diffuseColor.rgb *= 1. - .36 * cut * st;' : ''}
        ${name === 'hair' ? `/* tóc (K10): sợi theo hướng chải (fib = ngang sợi), chân lọn tối – ngọn sáng (ln) → thấy lớp */
        {
          float f1 = vFib * 400., f2 = vFib * 110., w1 = fwidth(f1), w2 = fwidth(f2);
          float str = (.5 + .5 * sin(f1 * 6.2832)) * (1. - smoothstep(.25, .5, w1)), clump = (.5 + .5 * sin(f2 * 6.2832 + 1.7)) * (1. - smoothstep(.25, .5, w2));
          diffuseColor.rgb *= (.72 + .3 * str + .2 * clump) * mix(.45, 1.45, vLn);
        }` : ''}
        ${name === 'shorts' ? `/* quần (K11): đường may cách mép 1,4 cm (gấu gập, cạp), phần gập hai lớp sáng nhẹ */
        if (vLn < .99) { float sd = vLn * 255. * .0002, w = fwidth(sd); float st = 1. - smoothstep(.0003, .0007 + w, abs(sd - .014));
          diffuseColor.rgb *= (1. - .28 * st) * (1. + .05 * (1. - smoothstep(.0125, .0135, sd))); }` : ''}
      }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { float ao = vMw.w; reflectedLight.indirectDiffuse *= 1. - .78 * ao; reflectedLight.directDiffuse *= 1. - .42 * ao; reflectedLight.directSpecular *= 1. - .6 * ao; }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + (vc || name === 'hair' ? '{ /* nếp gấp da/vải lật mặt: pháp tuyến luôn hướng về người nhìn (không mảng xám) */ normal *= faceDirection; vec3 vv = normalize(vViewPosition); float nv = dot(normal, vv); if (nv < 0.) normal = normalize(normal - 2. * nv * vv); nonPerturbedNormal = normal; }' : ''))
      .replace('#include <opaque_fragment>', `outgoingLight += vec3(${rim.toFixed(3)}) * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'mft3-' + name;
  return m;
}
/* three r170: lượt shadow map đánh dấu xương + thuộc tính lưới "đã cập nhật" cho số khung KẾ TIẾP, nên lần vẽ ngay sau đó bỏ qua
   cập nhật (thân chậm một khung so với dụng cụ, đổi màu không lên). Tăng số khung trước mỗi lần vẽ để luôn cập nhật. */
const tick = r => { r.info.render.frame++; };
/* vẽ một lượt "mã nhóm" (mỗi nhóm cơ một màu) ra render target, có che khuất bởi dụng cụ */
function idPass(F, sc) {
  const g = F.g, A = g.anat, r = F.r;
  const w = Math.max(1, Math.round(F.w * sc)), h = Math.max(1, Math.round(F.h * sc));
  if (!A.rt || A.rt.width !== w || A.rt.height !== h) { if (A.rt) A.rt.dispose(); A.rt = new THREE.WebGLRenderTarget(w, h); }
  const swaps = [];
  g.scene.traverse(o => { if (o.isMesh && o !== A.mesh) { swaps.push([o, o.material, o.visible]); if (o === g.floor || o === g.shadow || (o.material.transparent && o.material.opacity < .9)) o.visible = false; o.material = A.black; } });
  A.mesh.geometry.setAttribute('color', A.idc); A.mesh.material = A.idMat;
  /* lượt này không vẽ lại bóng; tick(): xem chú thích ở hàm */
  const su = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; tick(r);
  const buf = new Uint8Array(w * h * 4);
  r.setRenderTarget(A.rt); r.setClearColor(0x000000, 0); r.clear(); r.render(g.scene, g.cam);
  r.readRenderTargetPixels(A.rt, 0, 0, w, h, buf); tick(r);
  r.shadowMap.needsUpdate = su;
  r.setRenderTarget(null);
  A.mesh.geometry.setAttribute('color', A.col); A.mesh.material = A.mat;
  swaps.forEach(([o, m, v]) => { o.material = m; o.visible = v; });
  F.dirty = true;
  return { w, h, buf, key: (x, y) => { const v = buf[(y * w + x) * 4]; return v ? AN.d.groups[v - 1].k : ''; }, off: (x, y) => buf[(y * w + x) * 4 + 1] > 127 };
}

/* ---------- runtime ---------- */
let M = window.MFT;
const API = { ready: false, supported: false, figs: {}, anat: 'off' };

function glOK() {
  try { const c = document.createElement('canvas'); const g = window.WebGLRenderingContext && c.getContext('webgl2'); const ok = !!g; const l = g && g.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); return ok; } catch (e) { return false; }
}
const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

function kOf(a) {
  const tp = a.cf.tp, T = tp[0] + tp[1] + tp[2] + tp[3]; let t = a.el % T;
  if (t < tp[0]) return 0; if ((t -= tp[0]) < tp[1]) return ease(t / tp[1]);
  if ((t -= tp[1]) < tp[2]) return 1; t -= tp[2]; return 1 - ease(t / tp[3]);
}
/* góc đặt sẵn: chếch 3/4 nhẹ để đĩa tạ không che cơ */
/* cfg.front = [xoay, nghiêng, lùi]: góc của nút "Trước" khi nhìn thẳng bị máy, chân hoặc thân che;
   lùi > 1 = camera lùi xa để tay dang rộng / đưa về phía người xem không bị cắt */
const FRONT = cfg => [...(cfg.front || [14, 12]), 1].slice(0, 3);
const preset = (cfg, v) => v === 'f' ? FRONT(cfg)[0] : v === 'b' ? 166 : cfg.side - 28 * Math.sign(cfg.side);
const normDeg = d => { d = ((d + 180) % 360 + 360) % 360 - 180; return d; };

function init() {
  const ANS = M.ANS || [];
  API.supported = !RM && glOK();
  API.check = id => check(CFG[id]);
  API.frames = id => (API.figs[id] && API.figs[id].frames) || 0;
  API.perf = () => { const o = {}; for (const id in API.figs) { const f = API.figs[id]; o[id] = { frames: f.frames, ms: f.frames ? +(f.ms / f.frames).toFixed(2) : 0 }; } return o; };
  M.fig3d = API;
  if (!API.supported) { API.ready = true; return; }

  readPalette();
  let on = M.load('fig3d').on !== false;
  const list = [];

  Object.keys(CFG).forEach(id => {
    const fig = document.querySelector(`figure.anim[data-a="${id}"]`), a = ANS.find(x => x.fig === fig);
    if (!fig || !a) return;
    const cfg = CFG[id], stage = fig.querySelector('.stage'), vw = fig.querySelector('.vw'), vw0 = vw.textContent;
    const wrap = document.createElement('div'); wrap.className = 'f3';
    const lab = document.createElement('span'); lab.className = 'm3l'; lab.setAttribute('aria-live', 'polite'); wrap.appendChild(lab);
    const bar = document.createElement('div'); bar.className = 'f3b';
    bar.innerHTML = '<button type="button" class="cv" data-v="f">Trước</button><button type="button" class="cv" data-v="s">Bên</button><button type="button" class="cv" data-v="t">Trên</button><button type="button" class="f3t"></button>';
    const cr = document.createElement('p'); cr.className = 'f3c'; cr.hidden = true;
    cr.style.cssText = 'margin:4px 0 0;font:400 12px/1.35 "Be Vietnam Pro",system-ui,sans-serif;color:var(--mute)';
    cr.textContent = 'Mô hình cơ: BodyParts3D © DBCLS, CC BY 4.0';
    fig.querySelector('.sv').after(wrap); wrap.after(bar); bar.after(cr);
    /* E: Tạm dừng / Xem chậm nằm chung hàng với nút góc nhìn */
    const act = fig.querySelector('.actl'); if (act) bar.insertBefore(act, bar.querySelector('.f3t'));
    const F = { id, fig, a, cfg, stage, wrap, lab, bar, cr, vw, vw0, frames: 0, ms: 0, dirty: true, vis: false, lastK: -1,
      cam: { yaw: preset(cfg, cfg.start), pitch: cfg.start === 'f' ? FRONT(cfg)[1] : 12, far: cfg.start === 'f' ? FRONT(cfg)[2] : 1 }, anim: null, w: 0, h: 0 };
    API.figs[id] = F; list.push(F);

    const tb = bar.querySelector('.f3t');
    const syncMode = () => {
      fig.classList.toggle('is3d', on); fig.dataset.f3 = on ? '3d' : '2d';
      tb.textContent = on ? '2D' : '3D'; tb.setAttribute('aria-label', on ? 'Xem hình 2D' : 'Xem hình 3D'); tb.setAttribute('aria-pressed', on);
      if (on) { F.dirty = true; label(F); } else { vw.textContent = vw0; lab.classList.remove('on'); }
      cr.hidden = !(on && F.g && F.g.anat);
    };
    F.syncMode = syncMode;
    tb.addEventListener('click', () => { if (!API.supported) return; on = !on; M.save('fig3d', { on }); list.forEach(x => x.syncMode()); kick(); });
    bar.querySelectorAll('.cv').forEach(b => b.addEventListener('click', () => setView(F, b.dataset.v)));

    /* vuốt ngang để xoay */
    let st = null;
    wrap.addEventListener('pointerdown', e => { if (e.button > 0 || !F.r) return; st = { x: e.clientX, y: e.clientY, yaw: F.cam.yaw, id: e.pointerId, drag: false }; });
    wrap.addEventListener('pointermove', e => {
      if (!st || e.pointerId !== st.id) return;
      const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!st.drag) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { st.drag = true; try { wrap.setPointerCapture(e.pointerId); } catch (_) { } }
        else if (Math.abs(dy) > 10) { st = null; return; }
      }
      if (st.drag) { F.anim = null; F.cam.yaw = normDeg(st.yaw - dx * .6); F.dirty = true; label(F); kick(); }
    });
    const end = e => {
      if (!st || e.pointerId !== st.id) return;
      if (st.drag) F.eat = true; else if (e.type === 'pointerup' && tap(F, e)) { F.eat = true; e.stopPropagation(); }
      st = null;
    };
    wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', () => { st = null; });
    /* kéo xoay hoặc chạm trúng cơ thì không coi là chạm phóng to */
    wrap.addEventListener('click', e => { if (F.eat) { F.eat = false; e.stopPropagation(); e.preventDefault(); } });
    // BUG-03: cảm ứng không bắn click sau khi vuốt → xoá cờ ở lần chạm kế tiếp và sau một nhịp ngắn.
    wrap.addEventListener('pointerdown', () => { F.eat = false; }, true);
    wrap.addEventListener('pointerup', () => { if (F.eat) setTimeout(() => { F.eat = false; }, 400); });

    syncMode();
    if (window.ResizeObserver) new ResizeObserver(() => { F.dirty = true; kick(); }).observe(stage);
  });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(en => { const F = list.find(f => f.stage === en.target); if (F) { F.vis = en.isIntersecting; if (F.vis) { F.dirty = true; kick(); } } }), { rootMargin: '60px' });
    list.forEach(F => io.observe(F.stage));
  } else list.forEach(F => { F.vis = true; });

  /* màu nhấn đổi (builder A đổi data-accent / style trên <html>) hoặc chế độ sáng/tối */
  const recolor = () => { readPalette(); list.forEach(F => { if (F.g) { F.g.setPalette(); F.dirty = true; } }); kick(); };
  new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-accent', 'data-theme', 'style', 'class'] });
  if (window.matchMedia) { const mq = matchMedia('(prefers-color-scheme: dark)'); mq.addEventListener && mq.addEventListener('change', recolor); }
  document.addEventListener('visibilitychange', kick);
  document.addEventListener('mft:zoom', e => { const F = list.find(f => f.fig === (e.detail && e.detail.fig)); if (F) { F.dirty = true; kick(); } });

  let raf = 0, last = 0;
  function active(F) { return on && F.vis && F.fig.offsetParent && !document.hidden; }
  function kick() { if (!raf) raf = requestAnimationFrame(loop); }
  function loop(now) {
    raf = 0;
    const live = list.filter(active);
    if (!live.length) return;
    raf = requestAnimationFrame(loop);
    if (now - last < 32) return; /* ~30 khung/giây */
    last = now;
    /* nhiều hình cùng hiện: hình gần giữa màn hình (hoặc đang phóng to) chạy ~30 khung/giây, các hình khác ~4 khung/giây */
    if (live.length > 1) {
      const mid = innerHeight / 2, dist = F => { if (F.fig.classList.contains('zm')) return -1; const r = F.stage.getBoundingClientRect(); return Math.abs((r.top + r.bottom) / 2 - mid); };
      const main = live.reduce((a, b) => dist(b) < dist(a) ? b : a);
      live.forEach(F => { F.main = F === main; if (F === main || F.dirty && F.anim || now - (F.slow || 0) >= 250) { if (F !== main) F.slow = now; frame(F, now); } });
    } else live.forEach(F => { F.main = true; frame(F, now); });
  }
  function frame(F, now) {
    if (!F.r && !setup(F)) return;
    const k = kOf(F.a);
    if (F.anim) {
      const t = Math.min(1, (now - F.anim.t0) / 320), e = ease(t);
      F.cam.yaw = F.anim.y0 + (F.anim.y1 - F.anim.y0) * e; F.cam.pitch = F.anim.p0 + (F.anim.p1 - F.anim.p0) * e; F.cam.far = F.anim.f0 + (F.anim.f1 - F.anim.f0) * e;
      if (t >= 1) F.anim = null; F.dirty = true;
    }
    if (Math.abs(k - F.lastK) < 1e-4 && !F.dirty) return;
    const t0 = performance.now(); F.seen = t0;
    F.lastK = k; F.dirty = false;
    resize(F);
    F.g.update(POSE[F.cfg.pose](k));
    orbit(F);
    shadows(F); tick(F.r);
    F.r.render(F.g.scene, F.g.cam);
    F.ms += performance.now() - t0; F.frames++;
    F.fig.dataset.k = k.toFixed(3);
  }
  /* bóng đổ: chỉ hình đang chạy chính vẽ lại shadow map; hình khác tắt bóng (uShadow = 0, không biên dịch lại shader) */
  function shadows(F) {
    const A = F.g.anat; if (!A) return;
    const on = F.main !== false;
    if (!F.r.shadowMap.enabled) { F.r.shadowMap.enabled = true; F.r.shadowMap.type = THREE.PCFShadowMap; F.r.shadowMap.autoUpdate = false; }
    /* hình chính: vẽ lại bóng mỗi 3 khung (~10 lần/giây) khi đang chạy, ngay khi đổi góc/pha tay */
    F.shN = (F.shN || 0) + 1;
    F.r.shadowMap.needsUpdate = on && (F.shN % 3 === 1 || !F.shOn);
    F.shOn = on;
    A.mat.forEach(m => { m.userData.u.uShadow.value = on ? 1 : 0; });
  }
  /* Kho khung vẽ: trình duyệt chỉ giữ một số khung WebGL cùng lúc (Chrome 16, điện thoại có thể ít hơn), nên các hình dùng chung
     POOL khung. Hình cần vẽ mà chưa có khung thì lấy khung của hình đã ra khỏi màn hình lâu nhất (canvas chuyển sang thẻ mới,
     shader đã biên dịch dùng lại); cảnh (F.g) giữ nguyên. Chỉ mở thêm (tới POOLX) khi mọi khung đều đang hiện trên màn hình. */
  const POOL = 4, POOLX = 8, pool = []; let lost = [];
  function newRenderer() {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.setClearColor(0x000000, 0);
    const cv = r.domElement; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Hình 3D bài tập, vuốt ngang để xoay');
    const p = { r, F: null };
    /* mất một khung (máy thiếu bộ nhớ, app ở nền lâu…): bỏ khung đó, hình tự dựng lại; mất liên tục (>5 lần/20 giây) mới về 2D */
    cv.addEventListener('webglcontextlost', ev => {
      ev.preventDefault(); const F = p.F, q = pool.indexOf(p); if (q >= 0) pool.splice(q, 1);
      release(p); r.dispose();
      const t = performance.now(); lost = lost.filter(x => t - x < 20000); lost.push(t);
      if (lost.length > 5) { fallback(); return; }
      if (F) { F.dirty = true; kick(); }
    });
    pool.push(p); return p;
  }
  function release(p) {
    p.r.domElement.remove(); const F = p.F; p.F = null;
    if (F) { F.r = null; F.w = F.h = 0; F.shOn = false; F.shN = 0; F.lastK = -1; }
  }
  function setup(F) {
    try {
      let p = pool.find(x => !x.F);
      if (!p && pool.length >= POOL) { p = pool.filter(x => !active(x.F)).sort((a, b) => (a.F.seen || 0) - (b.F.seen || 0))[0]; if (!p && pool.length >= POOLX) p = pool.slice().sort((a, b) => (a.F.seen || 0) - (b.F.seen || 0))[0]; if (p) release(p); }
      if (!p) p = newRenderer();
      p.F = F; F.r = p.r; F.dirty = true; F.seen = performance.now(); F.wrap.prepend(p.r.domElement);
      if (!F.g) { F.g = build(F.cfg); if (AN.d) attachAnat(F.g); F.g.setPalette(); }
      F.syncMode();
      return true;
    } catch (e) { fallback(); return false; }
  }
  function fallback() { on = false; API.supported = false; list.forEach(x => { const act = x.bar.querySelector('.actl'); if (act) x.stage.after(act); x.fig.classList.remove('is3d'); x.fig.dataset.f3 = 'off'; x.bar.hidden = true; x.cr.hidden = true; x.vw.textContent = x.vw0; }); }
  function resize(F) {
    const w = F.wrap.clientWidth, h = F.wrap.clientHeight;
    if (!w || !h || (w === F.w && h === F.h)) return;
    F.w = w; F.h = h; F.r.setSize(w, h, false); F.g.cam.aspect = w / h; F.g.cam.updateProjectionMatrix();
  }
  function orbit(F) {
    const c = F.g.cam, cfg = F.cfg, fov = rad(c.fov) / 2;
    let d = cfg.R / Math.sin(fov); if (c.aspect < 1) d /= c.aspect; d *= .92 * F.cam.far;
    const y = rad(F.cam.yaw), p = rad(F.cam.pitch);
    c.position.set(cfg.tgt.x + d * Math.cos(p) * Math.sin(y), cfg.tgt.y + d * Math.sin(p), cfg.tgt.z + d * Math.cos(p) * Math.cos(y));
    c.lookAt(cfg.tgt);
    F.g.keyLight(d);
    F.fig.dataset.yaw = Math.round(F.cam.yaw);
    if (F.g.E.bench) { const below = F.cam.pitch < -5; ['pad', 'eq'].forEach(k => { const m = F.g.mat(k); if (m.transparent !== below) { m.transparent = below; m.opacity = below ? .28 : 1; m.depthWrite = !below; m.needsUpdate = true; } }); }
  }
  function viewOf(F) {
    if (F.cam.pitch > 45) return 't';
    if (F.cam.pitch < -30) return 'b';
    const y = F.cam.yaw, near = (t, d) => Math.abs(normDeg(y - t)) < d;
    if (F.cfg.front && near(F.cfg.front[0], 10)) return 'f';
    if (near(0, 22)) return 'f';
    if (near(180, 22)) return 'b';
    if (near(F.cfg.side, 34) || near(F.cfg.side + 180, 34)) return 's';
    return 'x';
  }
  function label(F) {
    const target = F.anim ? F.anim.v : viewOf(F);
    const tx = target === 'f' && F.cfg.front && Math.abs(F.cfg.front[0]) > 22 ? 'Nhìn chéo trước' : VW[target];
    if (on && F.vw.textContent !== tx) F.vw.textContent = tx;
    F.bar.querySelectorAll('.cv').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === target));
  }
  function setView(F, v) {
    /* người nằm (đẩy ngực): "từ sau" là nhìn từ dưới ghế lên, ghế mờ đi */
    const lying = F.cfg.pose === 'bench';
    const y1 = v === 't' ? F.cam.yaw : (v === 'b' && lying ? 180 : preset(F.cfg, v)), p1 = v === 't' ? 78 : v === 'b' && lying ? -58 : v === 'f' ? FRONT(F.cfg)[1] : 12;
    const y0 = F.cam.yaw, dy = normDeg(y1 - y0), f1 = v === 'f' ? FRONT(F.cfg)[2] : 1;
    F.anim = { t0: performance.now(), y0, y1: y0 + dy, p0: F.cam.pitch, p1, f0: F.cam.far, f1, v };
    if (!active(F) || !F.r) { F.cam.yaw = normDeg(y0 + dy); F.cam.pitch = p1; F.cam.far = f1; F.anim = null; }
    label(F); F.dirty = true; kick();
    setTimeout(() => label(F), 360);
  }
  /* chạm vào vùng cơ → hiện tên cơ vài giây */
  const ray = new THREE.Raycaster();
  function tap(F, e) {
    if (!F.r) return false;
    const rc = F.wrap.getBoundingClientRect();
    const p = new THREE.Vector2(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    let key, name;
    if (F.g.anat) {
      /* cơ thể giải phẫu: đọc mã nhóm tại điểm chạm */
      const ip = idPass(F, 1), x = Math.min(ip.w - 1, Math.floor((p.x + 1) / 2 * ip.w)), y = Math.min(ip.h - 1, Math.floor((p.y + 1) / 2 * ip.h));
      const gk = x >= 0 && y >= 0 && !ip.off(x, y) ? ip.key(x, y) : '', gr = gk && AN.d.groups.find(q => q.k === gk);
      if (gr && gr.role) { key = gr.role; name = gr.name; }
    } else {
      ray.setFromCamera(p, F.g.cam);
      const hit = ray.intersectObjects(F.g.parts, false)[0];
      key = hit && hit.object.userData.m; name = MUS[key];
    }
    if (!key || !F.cfg.roles[key]) return false;
    F.lab.textContent = name + (F.cfg.roles[key] === 1 ? ' · cơ chính' : ' · cơ phụ');
    F.lab.style.left = Math.min(rc.width - 70, Math.max(70, e.clientX - rc.left)) + 'px'; F.lab.style.top = Math.max(44, e.clientY - rc.top) + 'px';
    F.lab.classList.add('on'); clearTimeout(F.lt); F.lt = setTimeout(() => F.lab.classList.remove('on'), 2600);
    return true;
  }
  API.setView = (id, v) => API.figs[id] && setView(API.figs[id], v);
  const FA_ = id => { const F = API.figs[id]; if (F && F.g && !F.r) setup(F); return F && F.r && F.g && F.g.anat ? F : null; };
  API.isAnat = id => !!FA_(id);
  API._d = () => AN.d;
  /* cho test: độ gập ngón (tổng 3 đốt, độ), độ lún đốt ngón vào tay cầm và khe đầu ngón cái (đơn vị cảnh) của 2 tay */
  API.gripAngles = (id, k) => {
    if (!AN.d) return null;
    const J = POSE[CFG[id].pose](k), m = ANAT_BONES.map(() => new THREE.Matrix4()); poseBones(J, m); if (!J.hold) return [];
    const fj = AN.d.m.joints.fj;
    return [0, 1].map(i => {
      const H = J.hold[i], S = i ? 'R' : 'L', ax = N(H.ax.clone()), hand = m[LB('hand', i)];
      const d = p => { const w = p.clone().sub(H.c); return w.addScaledVector(ax, -w.dot(ax)).length() - H.r; };
      const at = (f, j, b) => V(...fj[f][i][j]).applyMatrix4(m[BI(f + b + S)]);
      let pen = 0; ['idx', 'mid', 'rng', 'lit'].forEach(f => [1, 2, 3].forEach(b => { pen = Math.max(pen, FING_T - d(at(f, b, b))); }));
      const e = new THREE.Quaternion(), e2 = e.clone(), t = V(), sc = V(); hand.decompose(t, e, sc); m[BI('mid3' + S)].decompose(t, e2, sc);
      return { fold: e.angleTo(e2) * 180 / Math.PI, pen, thumb: d(at('pol', 3, 3)) };
    });
  };
  API._pose = (id, k) => poseBones(POSE[CFG[id].pose](k), ANAT_BONES.map(() => new THREE.Matrix4()));
  API._skin = skinV;
  API._J = (id, k) => POSE[CFG[id].pose](k);
  /* đặt pha động tác (0 = đầu, 1 = cuối) khi đang tạm dừng — dùng cho test/ảnh kiểm tra */
  API.phase = (id, k) => { const F = API.figs[id]; if (!F) return; const tp = F.a.cf.tp; F.a.el = k ? tp[0] + tp[1] + tp[2] / 2 : 0.001; F.dirty = true; kick(); };
  /* độ dày khối cơ trên đỉnh khớp vai: phân vị 90% khoảng cách (vuông góc trục cánh tay) từ các đỉnh của nhóm `key`
     nằm quanh chỏm xương cánh tay (lúc nghỉ cách tâm khớp -1…7 cm dọc trục) tới trục xương cánh tay (đơn vị engine) */
  API.bulk = (id, key, k) => {
    if (!AN.d || !CFG[id]) return 0;
    const d = AN.d, R = d.R, gi = d.groups.findIndex(q => q.k === key), J = POSE[CFG[id].pose](k);
    const mats = poseBones(J, ANAT_BONES.map(() => new THREE.Matrix4())), o = [0, 0, 0], ds = [];
    for (let i = 0; i < d.nv; i++) {
      if (d.gid[i] !== gi) continue;
      const s = d.pos[i * 3] >= 0 ? 0 : 1, p = V(d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2]);
      const tm = p.clone().sub(R.sh[s]).dot(R.ua0[s]); if (tm < -.01 || tm > .07) continue;
      skinV(i, mats, o); const q = V(o[0], o[1], o[2]).sub(_jsh[s]), ax = N(_jel[s].clone().sub(_jsh[s]));
      ds.push(q.addScaledVector(ax, -q.dot(ax)).length());
    }
    ds.sort((a, b) => a - b); return ds.length ? +ds[Math.floor(ds.length * .9)].toFixed(2) : 0;
  };

  /* tam giác lật vùng nách: tỉ lệ tam giác da quanh hõm nách có pháp tuyến mặt (sau skin) ngược pháp tuyến đỉnh, lớn nhất qua 21 pha */
  API.flips = id => {
    if (!AN.d || !CFG[id]) return null;
    const d = AN.d, J0 = d.m.joints, sk = d.layers.skin, tris = [];
    for (let t = sk.start; t < sk.start + sk.count; t += 3) {
      const a = d.idx[t], x = d.pos[a * 3], y = d.pos[a * 3 + 1], z = d.pos[a * 3 + 2], s = x >= 0 ? 0 : 1, sh = J0.sh[s];
      if (Math.hypot(x - sh[0], (y - (sh[1] - 0.1)) * 0.7, z - sh[2]) < 0.1) tris.push(t);
    }
    const mats = ANAT_BONES.map(() => new THREE.Matrix4()), A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0];
    let worst = 0, wf = 0;
    for (let f = 0; f <= 20; f++) {
      poseBones(POSE[CFG[id].pose](f / 20), mats); let bad = 0;
      for (const t of tris) {
        skinV(d.idx[t], mats, A); skinV(d.idx[t + 1], mats, B); skinV(d.idx[t + 2], mats, C);
        const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
        const g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const n0 = skinN(d.idx[t], mats), n1 = skinN(d.idx[t + 1], mats), n2 = skinN(d.idx[t + 2], mats);
        if (g[0] * (n0[0] + n1[0] + n2[0]) + g[1] * (n0[1] + n1[1] + n2[1]) + g[2] * (n0[2] + n1[2] + n2[2]) < 0) bad++;
      }
      if (bad / tris.length > worst) { worst = bad / tris.length; wf = f; }
    }
    return { tris: tris.length, flipped: +(worst * 100).toFixed(2), phase: wf };
  };
  /* số điểm ảnh đỏ (màu cơ chính) trên ảnh vẽ thật ở góc nhìn hiện tại, và số điểm ảnh của người */
  API.redPx = id => {
    const F = FA_(id); if (!F) return null;
    flush(F); const g = F.g, r = F.r, w = Math.max(1, Math.round(F.w / 2)), h = Math.max(1, Math.round(F.h / 2));
    const rt = new THREE.WebGLRenderTarget(w, h); rt.texture.colorSpace = THREE.SRGBColorSpace;
    tick(r); r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.render(g.scene, g.cam);
    const buf = new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, buf); r.setRenderTarget(null); rt.dispose(); F.dirty = true;
    const ip = idPass(F, .5); let red = 0, body = 0;
    for (let i = 0; i < w * h; i++) {
      if (!ip.buf[i * 4] && !(buf[i * 4 + 3])) continue;
      const R = buf[i * 4], G = buf[i * 4 + 1], B = buf[i * 4 + 2];
      if (ip.buf[i * 4]) body++;
      if (R > 140 && G < 0.55 * R && B < 0.5 * R) red++;
    }
    return { red, body };
  };
  API.parts = () => AN.d ? AN.d.m.parts.slice() : [];
  /* lớp vẽ của nhân vật (da, quần, tóc, mắt) và số tam giác */
  API.layers = id => FA_(id) ? AN.d.m.layers.map(L => ({ name: L.name, tris: L.count / 3 })) : [];
  /* màu trung bình (0..1) của đỉnh da thuộc cơ chính / cơ phụ / còn lại, và có vân thớ không */
  API.tint = id => {
    /* màu hiệu dụng (tuyến tính, như shader) trung bình của da trên cơ chính / cơ phụ / da thường; có vân thớ không */
    const F = FA_(id); if (!F) return null;
    const d = AN.d, sk = d.layers.skin, col = F.g.anat.col.array, mw = F.g.anat.mesh.geometry.getAttribute('mw').array, roles = F.cfg.roles;
    const u = F.g.anat.mat[0].userData.u, red = u.uRed.value, sec = u.uSec.value, fibA = d.geo.getAttribute('fib');
    const acc = { main: [0, 0, 0, 0], sec: [0, 0, 0, 0], skin: [0, 0, 0, 0] }; let fib = 0, fn = 0;
    for (let i = sk.v0; i < sk.v0 + sk.nv; i++) {
      const g = d.gid[i]; if (g === 255) continue; const r = roles[d.groups[g].role], e = (mw[i * 4 + 2] / 255) ** 2;
      const an = d.groups[g].k === 'chest' || d.groups[g].k === 'fdelt';
      let k, c;
      if (r === 1 && (an || mw[i * 4] > 127)) { k = 'main'; c = [red.r, red.g, red.b].map(v => v * (1 - .3 * e)); fn++; if (an || fibA.getX(i) !== 0) fib++; }
      else if (r === 2 && (an || mw[i * 4 + 1] > 127)) { k = 'sec'; c = [sec.r, sec.g, sec.b].map(v => v * (1 - .24 * e)); }
      else if (!r && d.groups[g].mat === 's') { k = 'skin'; c = [col[i * 3] / 255, col[i * 3 + 1] / 255, col[i * 3 + 2] / 255]; }
      else continue;
      for (let q = 0; q < 3; q++) acc[k][q] += c[q]; acc[k][3]++;
    }
    const o = {}; for (const k in acc) o[k] = acc[k][3] ? acc[k].slice(0, 3).map(v => +(v / acc[k][3]).toFixed(3)) : null;
    o.fiber = fn ? +(fib / fn).toFixed(2) : 0; o.shader = F.g.anat.mat.some(m => m.customProgramCacheKey && /skin/.test(m.customProgramCacheKey()));
    return o;
  };
  API.keys = id => { const F = FA_(id); return F ? F.g.muscles.slice() : []; };
  API.tris = id => FA_(id) ? AN.d.idx.length / 3 : 0;
  API.stretch = id => AN.d && CFG[id] ? stretch(CFG[id]) : null;
  /* số điểm ảnh nhìn thấy của từng nhóm cơ ở góc nhìn hiện tại */
  API.seen = id => {
    const F = FA_(id); if (!F) return {};
    flush(F); const ip = idPass(F, .5), o = {};
    for (let i = 0; i < ip.w * ip.h; i++) { const v = ip.buf[i * 4]; if (v) { const k = ip.buf[i * 4 + 1] > 127 ? 'off' : AN.d.groups[v - 1].k; o[k] = (o[k] || 0) + 1; } } /* 'off' = bên không tập (bài một chân) */
    return o;
  };
  /* bề ngang (theo trục trái–phải của thân) của một nhóm cơ ở 1/4 trên và 1/4 dưới, tính trên lưới đã skin
     ở pha hiện tại — để kiểm hình chữ V của cơ xô (không phụ thuộc tay che) */
  API.spread = (id, key) => {
    const F = FA_(id); if (!F) return null;
    const d = AN.d, gi = d.groups.findIndex(q => q.k === key), J = POSE[F.cfg.pose](kOf(F.a));
    const mats = poseBones(J, ANAT_BONES.map(() => new THREE.Matrix4())), o = [0, 0, 0], pts = [];
    for (let i = 0; i < d.nv; i++) if (d.gid[i] === gi) { skinV(i, mats, o); const q = V(o[0], o[1], o[2]).sub(J.pc); pts.push([q.dot(J.lf), q.dot(J.u)]); }
    if (pts.length < 8) return { top: 0, bottom: 0 };
    const us = pts.map(p => p[1]), u0 = Math.min(...us), u1 = Math.max(...us), h = u1 - u0;
    const wd = (lo, hi) => { const xs = pts.filter(p => p[1] >= lo && p[1] <= hi).map(p => p[0]); return xs.length ? Math.max(...xs) - Math.min(...xs) : 0; };
    return { top: +wd(u1 - h / 4, u1).toFixed(2), bottom: +wd(u0, u0 + h / 4).toFixed(2) };
  };
  /* một điểm (toạ độ màn hình) nằm giữa vùng nhìn thấy của nhóm cơ (khoá vai trò hoặc khoá nhóm) */
  API.spot = (id, key) => {
    const F = FA_(id); if (!F) return null;
    flush(F); const ip = idPass(F, 1);
    const ok = (x, y) => { if (x < 0 || y < 0 || x >= ip.w || y >= ip.h) return false; const k = ip.key(x, y); if (!k || ip.off(x, y)) return false; const gr = AN.d.groups.find(q => q.k === k); return k === key || (gr && gr.role === key); };
    let sx = 0, sy = 0, n = 0;
    for (let y = 0; y < ip.h; y++) for (let x = 0; x < ip.w; x++) if (ok(x, y)) { sx += x; sy += y; n++; }
    if (!n) return null;
    const cx = sx / n, cy = sy / n; let best = null, bd = 1e9;
    for (let y = 0; y < ip.h; y++) for (let x = 0; x < ip.w; x++) {
      if (!ok(x, y)) continue;
      let inner = true; for (let a = -1; a <= 1 && inner; a++) for (let b = -1; b <= 1; b++) if (!ok(x + a, y + b)) { inner = false; break; }
      const dd = (x - cx) ** 2 + (y - cy) ** 2; if (inner && dd < bd) { bd = dd; best = [x, y]; }
    }
    if (!best) return null;
    const rc = F.wrap.getBoundingClientRect();
    return { x: rc.left + (best[0] + .5) / ip.w * rc.width, y: rc.top + (1 - (best[1] + .5) / ip.h) * rc.height };
  };
  /* vẽ ngay khung hiện tại (camera theo góc đã đặt) trước khi đọc */
  function flush(F) { if (F.anim) { F.cam.yaw = F.anim.y1; F.cam.pitch = F.anim.p1; F.cam.far = F.anim.f1; F.anim = null; label(F); } resize(F); F.g.update(POSE[F.cfg.pose](kOf(F.a))); orbit(F); }
  API.label = (id, x, y) => { const F = API.figs[id]; return F && tap(F, { clientX: x, clientY: y }) ? F.lab.textContent : ''; };
  API.ready = true;
  /* tải mô hình giải phẫu sau khi trang đã chạy */
  API.anat = 'loading';
  loadAnat().then(d => {
    API.anat = AN.st;
    if (!d) return;
    list.forEach(F => { if (F.g && !F.g.anat) { attachAnat(F.g); F.g.setPalette(); F.syncMode(); F.dirty = true; } });
    kick();
  });
  kick();
}

if (M && M.ANS) init();
else document.addEventListener('mft:ready', () => { M = window.MFT; if (M) init(); }, { once: true });
