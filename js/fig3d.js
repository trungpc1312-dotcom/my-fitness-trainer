/* C: Hình 3D mẫu cho 3 bài (Ngực B, Vai B, Chân A).
   Đồng bộ với engine 2D qua phần tử ANS (el, speed, playing); không sửa app.js.
   Toạ độ: Y lên, Z là hướng mặt người khi đứng, X là bên trái người tập. Đơn vị = đơn vị khung xương 2D. */
import * as THREE from '../vendor/three/three.module.min.js';

const LEN = { t: 38, ua: 26, fa: 22, th: 34, sn: 33, hr: 8.5 };
const MUS = { chest: 'Ngực lớn', fdelt: 'Vai trước', tri: 'Tay sau', sdelt: 'Vai giữa', traps: 'Cơ thang', quad: 'Đùi trước', glute: 'Mông', ham: 'Đùi sau', lowb: 'Cơ dựng sống', lats: 'Cơ xô', rdelt: 'Vai sau', bi: 'Tay trước', calf: 'Bắp chân' };
const VW = { b: 'Nhìn từ sau', f: 'Nhìn chính diện', s: 'Nhìn ngang', t: 'Nhìn từ trên xuống', x: 'Xoay tự do' };
const ANK = 3; /* độ cao khớp cổ chân khi bàn chân đặt trên sàn */
const BENCH = { top: 29, w: 10, z0: -58, z1: 54 };

/* ---------- vector nhỏ ---------- */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const P = (b, ...t) => { const r = b.clone(); for (let i = 0; i < t.length; i += 2) r.addScaledVector(t[i], t[i + 1]); return r; };
const N = v => v.clone().normalize();
const lerpV = (a, b, k) => a.clone().lerp(b, k);
const rad = d => d * Math.PI / 180;
const ease = x => .5 - .5 * Math.cos(Math.PI * x);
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
/* Thân + chân chung cho mọi bài */
function body(J, legs) {
  const { pc, u, fw } = J; J.lf = N(u.clone().cross(fw));
  J.sh = [1, -1].map(s => P(pc, u, 35, J.lf, 16 * s));
  J.hp = [1, -1].map(s => P(pc, u, -2, J.lf, 8.5 * s));
  J.head = P(pc, u, 50, fw, J.hfw == null ? 1.2 : J.hfw);
  J.kn = []; J.an = []; J.ferr = 0;
  legs.an.forEach((t, i) => { const r = ik2(J.hp[i], t, LEN.th, LEN.sn, legs.pole[i]); J.kn[i] = r.mid; J.an[i] = r.end; J.ferr = Math.max(J.ferr, r.err, Math.abs(r.end.y - ANK)); });
  J.foot = legs.foot;
  return J;
}
function armsIK(J, wt, poles) {
  J.el = []; J.wr = []; J.herr = 0;
  wt.forEach((t, i) => { const r = ik2(J.sh[i], t, LEN.ua, LEN.fa, poles[i]); J.el[i] = r.mid; J.wr[i] = r.end; J.herr = Math.max(J.herr, r.err); });
}

/* ---------- tư thế từng bài, k: 0 = A, 1 = B ---------- */
const POSE = {
  /* Đẩy ngực tạ đòn ghế phẳng: nằm, đầu về -Z, thanh đòn dọc trục X */
  bench(k) {
    const { u, fw } = torso(0, true);
    const J = body({ pc: V(0, 39.4, 18), u, fw, hfw: -1.6 }, {
      an: [V(27, ANK, 46), V(-27, ANK, 46)],
      pole: [N(V(.5, .8, .6)), N(V(-.5, .8, .6))],
      foot: [N(V(.25, 0, 1)), N(V(-.25, 0, 1))],
    });
    const bar = lerpV(V(0, 87.8, -16), V(0, 51.3, -9), k);
    J.grip = [P(bar, X, 25), P(bar, X, -25)];
    armsIK(J, J.grip.map(g => P(g, Y, -3)), [N(V(.55, -1, .35)), N(V(-.55, -1, .35))]);
    J.bar = bar;
    return J;
  },
  /* Nâng tạ đơn sang ngang: đứng, người nghiêng trước 12°, tay theo góc (FK) */
  raise(k) {
    const { u, fw } = torso(12);
    const J = body({ pc: V(0, 69.6, -2.5), u, fw }, {
      an: [V(12, ANK, 0), V(-12, ANK, 0)], pole: [Z, Z], foot: [N(V(.12, 0, 1)), N(V(-.12, 0, 1))],
    });
    J.el = []; J.wr = []; J.herr = 0; J.db = [];
    [1, -1].forEach((s, i) => {
      const ua = N(lerpV(N(V(.22 * s, -1, .18)), N(V(s, .02, .3)), k));
      const fa = N(lerpV(N(V(.12 * s, -1, .32)), N(V(s, -.02, .42)), k));
      J.el[i] = P(J.sh[i], ua, LEN.ua); J.wr[i] = P(J.el[i], fa, LEN.fa);
      const ax = Z.clone().addScaledVector(fa, -Z.dot(fa)).normalize();
      J.db[i] = { c: P(J.wr[i], fa, 3.4), ax };
    });
    return J;
  },
  /* Squat tạ đòn: thanh trên cơ thang, hông lùi, gối theo mũi chân */
  squat(k) {
    const lean = 26 * k, { u, fw } = torso(lean);
    const pc = lerpV(V(0, 70.5, 0), V(0, 30.5, -14), k);
    const J = body({ pc, u, fw }, {
      an: [V(13, ANK, 0), V(-13, ANK, 0)],
      pole: [N(V(.35, 0, 1)), N(V(-.35, 0, 1))],
      foot: [N(V(.34, 0, 1)), N(V(-.34, 0, 1))],
    });
    const bar = P(pc, u, 34, fw, -10.4);
    J.grip = [P(bar, X, 24), P(bar, X, -24)];
    armsIK(J, J.grip.map(g => P(g, u, -2.6)), [1, -1].map(s => N(P(V(.35 * s, 0, 0), u, -1, fw, -.7))));
    J.bar = bar;
    return J;
  },
};

/* ---------- cấu hình 3 bài ---------- */
const CFG = {
  'nguc|b': { pose: 'bench', start: 's', side: -90, tgt: V(0, 46, 2), R: 66, eq: ['bench', 'bar'],
    roles: { chest: 1, fdelt: 2, tri: 2 }, shadow: [0, 0, 44, 70] },
  'vai|b': { pose: 'raise', start: 'f', side: 90, tgt: V(0, 66, 0), R: 70, eq: ['db'],
    roles: { sdelt: 1, traps: 2, fdelt: 2 }, shadow: [0, 2, 34, 22] },
  'chan|a': { pose: 'squat', start: 's', side: 90, tgt: V(0, 66, -4), R: 74, eq: ['rack', 'bar'],
    roles: { quad: 1, glute: 1, ham: 2, lowb: 2 }, shadow: [0, -4, 36, 30] },
};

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
  const add = (geo, key, mk) => { const m = new THREE.Mesh(geo, mat(key)); scene.add(m); if (mk) { m.userData.m = mk; muscles.push(m); } parts.push(m); return m; };
  const role = k => cfg.roles[k] || 0;
  const mkey = k => role(k) === 1 ? 'hot' : role(k) === 2 ? 'sec' : 'body';

  /* sàn + bóng giả */
  mats.floor = new THREE.MeshBasicMaterial();
  const floor = new THREE.Mesh(G.disc, mats.floor); floor.rotation.x = -Math.PI / 2; floor.scale.setScalar(96); floor.position.y = -.05; scene.add(floor);
  const shm = new THREE.MeshBasicMaterial({ map: G.shadowTex, transparent: true, depthWrite: false });
  const shadow = new THREE.Mesh(G.disc, shm); shadow.rotation.x = -Math.PI / 2; shadow.position.y = .05; scene.add(shadow);

  const B = {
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
  const eqm = (geo, key) => { const m = new THREE.Mesh(geo, mat(key)); return m; };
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
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f99, 1.9));
  const dl = new THREE.DirectionalLight(0xffffff, 1.9); dl.position.set(-.6, .9, .4); cam.add(dl); scene.add(cam);

  function setPalette() {
    mat('body').color.copy(PAL.body); mat('dark').color.copy(PAL.dark);
    mat('hot').color.copy(PAL.hot); mat('sec').color.copy(PAL.sec);
    mat('eq').color.copy(PAL.eq); mat('pad').color.copy(PAL.dark).lerp(PAL.body, .25);
    mat('metal').color.copy(PAL.eq).lerp(PAL.dark, .35); mat('plate').color.copy(PAL.dark);
    mat('floor').color.copy(PAL.floor);
    const rk = mat('rack'); rk.color.copy(PAL.eq).lerp(PAL.dark, .2); rk.transparent = true; rk.opacity = .38; rk.depthWrite = false;
  }

  function update(J) {
    const { pc, u, fw, lf } = J;
    placeE(B.pelvis, P(pc, u, -1), lf, u, fw, [12.6, 9, 9.5]);
    placeE(B.abd, P(pc, u, 12.5), lf, u, fw, [12.4, 11, 8.3]);
    placeE(B.chest, P(pc, u, 25.5), lf, u, fw, [17.5, 12.5, 10]);
    placeSeg(B.neck, P(pc, u, 35), J.head);
    placeE(B.head, J.head, lf, u, fw, [7.8, 9, 8.6]);
    placeE(B.nose, P(J.head, fw, 8.6, u, -1), lf, fw, u.clone().negate(), [1, 1, 1]);
    /* thang giữa + dưới: hình thoi từ gáy xuống ngang đốt ngực 12 */
    placeE(B.traps2, P(pc, u, 24.5, fw, -7.9), lf, u, fw, [7.2, 11.5, 2.5]);
    [1, -1].forEach((s, i) => {
      placeE(B.pec[i], P(pc, u, 28.5, fw, 7.7, lf, 7.4 * s), N(P(lf, fw, -.3 * s)), u, N(P(fw, lf, .3 * s)), [8.6, 5.4, 2.3]);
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
      const nb = P(pc, u, 35.5, fw, -2.2, lf, 1.5 * s), td = J.sh[i].clone().sub(nb);
      placeE(B.traps[i], P(lerpV(nb, J.sh[i], .48), u, 1.2, fw, -1.2), ...tilt(.15, N(td)), [2.6, td.length() * .55, 3.2]);
      /* cơ xô: từ nách chéo xuống thắt lưng, tạo chữ V */
      placeE(B.lats[i], P(pc, u, 18.5, fw, -5.6, lf, 10 * s), ...tilt(.55, N(P(u, lf, .38 * s))), [4.6, 13.5, 3.2]);
      placeE(B.scap[i], P(pc, u, 26, fw, -7.6, lf, 8.2 * s), ...tilt(.35, u), [5, 5.5, 2.4]);
      /* mông lớn thấp, rộng; mông nhỡ ở hông trên-ngoài */
      placeE(B.glute[i], P(pc, u, -4, fw, -5.2, lf, 5.4 * s), ...tilt(.25, N(P(u, lf, -.12 * s))), [7.4, 8.4, 4.6]);
      placeE(B.gmed[i], P(pc, u, 1.5, fw, -3, lf, 9.3 * s), ...tilt(.7, u), [4.4, 4.4, 3.2]);
      /* cơ dựng sống: 2 cột sát cột sống từ xương cùng lên lưng giữa, có rãnh ở giữa */
      placeE(B.lowb[i], P(pc, u, 6.5, fw, -7, lf, 2.9 * s), lf, u, fw, [2.8, 12.5, 2.7]);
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
      const fm = P(lerpV(heel, toe, .5)); fm.y = 2;
      placeE(B.foot[i], fm, N(Y.clone().cross(fd)), Y, fd, [6, 4, 14]);
    });
    if (E.bar && J.bar) E.bar.position.copy(J.bar);
    if (E.db && J.db) J.db.forEach((d, i) => { E.db[i].position.copy(d.c); E.db[i].quaternion.setFromUnitVectors(X, d.ax); });
    const sh = cfg.shadow; shadow.position.set(pc.x + sh[0], .05, (cfg.pose === 'bench' ? 0 : pc.z) + sh[1]); shadow.scale.set(sh[2], sh[3], 1);
  }
  return { scene, cam, update, setPalette, muscles, parts, E };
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
      pen = Math.max(pen, BENCH.top - (J.pc.y - 9.5), BENCH.top - (J.pc.y - 10), BENCH.top - (J.head.y - 8.6));
      /* thanh đòn không chìm vào ngực */
      const pecTop = J.pc.y + 7.7 + 2.3; pen = Math.max(pen, pecTop + 1.25 - J.bar.y - 0.6);
    }
    if (cfg.pose === 'raise') J.db.forEach(d => { pen = Math.max(pen, 15.5 + 4.6 - Math.abs(d.c.x) - (d.c.y > 30 && d.c.y < 72 ? 0 : 99)); });
  }
  return { hand: +hand.toFixed(3), foot: +foot.toFixed(3), pen: +Math.max(0, pen).toFixed(3) };
}

/* ---------- runtime ---------- */
let M = window.MFT;
const API = { ready: false, supported: false, figs: {} };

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
const preset = (cfg, v) => v === 'f' ? 14 : cfg.side - 28 * Math.sign(cfg.side);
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
    fig.querySelector('.sv').after(wrap); wrap.after(bar);
    const F = { id, fig, a, cfg, stage, wrap, lab, bar, vw, vw0, frames: 0, ms: 0, dirty: true, vis: false, lastK: -1,
      cam: { yaw: preset(cfg, cfg.start), pitch: 12 }, anim: null, w: 0, h: 0 };
    API.figs[id] = F; list.push(F);

    const tb = bar.querySelector('.f3t');
    const syncMode = () => {
      fig.classList.toggle('is3d', on); fig.dataset.f3 = on ? '3d' : '2d';
      tb.textContent = on ? '2D' : '3D'; tb.setAttribute('aria-label', on ? 'Xem hình 2D' : 'Xem hình 3D'); tb.setAttribute('aria-pressed', on);
      if (on) { F.dirty = true; label(F); } else { vw.textContent = vw0; lab.classList.remove('on'); }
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
  const recolor = () => { readPalette(); list.forEach(F => { if (F.r) { F.g.setPalette(); F.dirty = true; } }); kick(); };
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
    live.forEach(F => frame(F, now));
  }
  function frame(F, now) {
    if (!F.r && !setup(F)) return;
    const k = kOf(F.a);
    if (F.anim) {
      const t = Math.min(1, (now - F.anim.t0) / 320), e = ease(t);
      F.cam.yaw = F.anim.y0 + (F.anim.y1 - F.anim.y0) * e; F.cam.pitch = F.anim.p0 + (F.anim.p1 - F.anim.p0) * e;
      if (t >= 1) F.anim = null; F.dirty = true;
    }
    if (Math.abs(k - F.lastK) < 1e-4 && !F.dirty) return;
    const t0 = performance.now();
    F.lastK = k; F.dirty = false;
    resize(F);
    F.g.update(POSE[F.cfg.pose](k));
    orbit(F);
    F.r.render(F.g.scene, F.g.cam);
    F.ms += performance.now() - t0; F.frames++;
    F.fig.dataset.k = k.toFixed(3);
  }
  function setup(F) {
    try {
      const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
      r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      r.setClearColor(0x000000, 0);
      const cv = r.domElement; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Hình 3D bài tập, vuốt ngang để xoay');
      cv.addEventListener('webglcontextlost', ev => { ev.preventDefault(); fallback(); });
      F.wrap.prepend(cv);
      F.r = r; F.g = build(F.cfg); F.g.setPalette();
      return true;
    } catch (e) { fallback(); return false; }
  }
  function fallback() { on = false; API.supported = false; list.forEach(x => { x.fig.classList.remove('is3d'); x.fig.dataset.f3 = 'off'; x.bar.hidden = true; x.vw.textContent = x.vw0; }); }
  function resize(F) {
    const w = F.wrap.clientWidth, h = F.wrap.clientHeight;
    if (!w || !h || (w === F.w && h === F.h)) return;
    F.w = w; F.h = h; F.r.setSize(w, h, false); F.g.cam.aspect = w / h; F.g.cam.updateProjectionMatrix();
  }
  function orbit(F) {
    const c = F.g.cam, cfg = F.cfg, fov = rad(c.fov) / 2;
    let d = cfg.R / Math.sin(fov); if (c.aspect < 1) d /= c.aspect; d *= .92;
    const y = rad(F.cam.yaw), p = rad(F.cam.pitch);
    c.position.set(cfg.tgt.x + d * Math.cos(p) * Math.sin(y), cfg.tgt.y + d * Math.sin(p), cfg.tgt.z + d * Math.cos(p) * Math.cos(y));
    c.lookAt(cfg.tgt);
    F.fig.dataset.yaw = Math.round(F.cam.yaw);
  }
  function viewOf(F) {
    if (F.cam.pitch > 45) return 't';
    const y = F.cam.yaw, near = (t, d) => Math.abs(normDeg(y - t)) < d;
    if (near(0, 22)) return 'f';
    if (near(180, 22)) return 'b';
    if (near(F.cfg.side, 34) || near(F.cfg.side + 180, 34)) return 's';
    return 'x';
  }
  function label(F) {
    const target = F.anim ? F.anim.v : viewOf(F);
    if (on && F.vw.textContent !== VW[target]) F.vw.textContent = VW[target];
    F.bar.querySelectorAll('.cv').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === target));
  }
  function setView(F, v) {
    const y1 = v === 't' ? F.cam.yaw : preset(F.cfg, v), p1 = v === 't' ? 78 : 12;
    const y0 = F.cam.yaw, dy = normDeg(y1 - y0);
    F.anim = { t0: performance.now(), y0, y1: y0 + dy, p0: F.cam.pitch, p1, v };
    if (!active(F) || !F.r) { F.cam.yaw = normDeg(y0 + dy); F.cam.pitch = p1; F.anim = null; }
    label(F); F.dirty = true; kick();
    setTimeout(() => label(F), 360);
  }
  /* chạm vào vùng cơ → hiện tên cơ vài giây */
  const ray = new THREE.Raycaster();
  function tap(F, e) {
    if (!F.r) return false;
    const rc = F.wrap.getBoundingClientRect();
    const p = new THREE.Vector2(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    ray.setFromCamera(p, F.g.cam);
    const hit = ray.intersectObjects(F.g.parts, false)[0];
    const key = hit && hit.object.userData.m;
    if (!key || !F.cfg.roles[key]) return false;
    F.lab.textContent = MUS[key] + (F.cfg.roles[key] === 1 ? ' · cơ chính' : ' · cơ phụ');
    F.lab.style.left = Math.min(rc.width - 70, Math.max(70, e.clientX - rc.left)) + 'px'; F.lab.style.top = Math.max(44, e.clientY - rc.top) + 'px';
    F.lab.classList.add('on'); clearTimeout(F.lt); F.lt = setTimeout(() => F.lab.classList.remove('on'), 2600);
    return true;
  }
  API.setView = (id, v) => API.figs[id] && setView(API.figs[id], v);
  API.label = (id, x, y) => { const F = API.figs[id]; return F && tap(F, { clientX: x, clientY: y }) ? F.lab.textContent : ''; };
  API.ready = true;
  kick();
}

if (M && M.ANS) init();
else document.addEventListener('mft:ready', () => { M = window.MFT; if (M) init(); }, { once: true });
