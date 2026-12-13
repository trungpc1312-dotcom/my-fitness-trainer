/* J1: hình 3D cho bài ngực — Ngực a, c, d, e (nạp trước js/fig3d.js).
   Toạ độ như js/fig3d.js: Y lên, Z hướng mặt người khi đứng, X bên trái người tập.
   Mỗi tư thế trả thêm J.rods (thanh/dây/khối động của máy, vẽ bởi dụng cụ 'rig') để dụng cụ đi theo tay.
   window.MFT3D_PUSH (cho test/ảnh kiểm tra): J(id, k), solids(id, k) = khối cứng để đo da có xuyên không. */
(window.MFT3D_Q = window.MFT3D_Q || []).push(H => {
  const { THREE, V, P, N, lerpV, rad, torso, body, armsIK, LEN, HAND, ANK, BENCH, BODY, POSE, CFG } = H;
  const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
  const REACH = LEN.ua + LEN.fa + HAND.len;
  const tf = (J, a, b, c) => P(J.pc, J.lf, a, J.u, b, J.fw, c); /* điểm theo khung thân: trái, lên, trước */
  const td = (J, a, b, c) => N(P(V(), J.lf, a, J.u, b, J.fw, c));
  /* quay hướng a sang b theo k (đường vòng quanh khớp) */
  const slerpDir = (a, b, k) => a.clone().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a, b), k));
  const proj = (v, n) => v.clone().addScaledVector(n, -v.dot(n)).normalize();

  /* tay cầm: như gripIK của fig3d.js nhưng hướng cẳng tay ban đầu riêng từng tay */
  function grip2(J, grips, ups, poles) {
    let wt = grips.map((g, i) => P(g, ups[i], -HAND.len, J.palm[i], -HAND.palm));
    for (let it = 0; it < 6; it++) {
      armsIK(J, wt, poles);
      wt = grips.map((g, i) => { const fa = N(J.wr[i].clone().sub(J.el[i])); return P(g, fa, -HAND.len, proj(J.palm[i], fa), -HAND.palm); });
    }
    armsIK(J, wt, poles);
  }
  /* tạ đơn: tay nắm giữa cán, cán vuông góc cẳng tay và lòng bàn tay */
  function dbs(J) {
    J.db = J.grip.slice(0, 2).map((c, i) => { const fa = N(J.wr[i].clone().sub(J.el[i])); return { c, ax: N(fa.clone().cross(proj(J.palm[i], fa))) }; });
  }
  /* ngồi: hông trên mặt ghế, bàn chân phẳng trên sàn */
  function seated(pc, lean, fx, fz) {
    const { u, fw } = torso(lean);
    return body({ pc, u, fw }, {
      an: [V(fx, ANK, fz), V(-fx, ANK, fz)],
      pole: [N(V(.2, 1, .5)), N(V(-.2, 1, .5))],
      foot: [N(V(.1, 0, 1)), N(V(-.1, 0, 1))],
    });
  }
  /* đứng: chân trước (trái) – chân sau (phải) khi st ≠ 0 */
  function standing(pc, lean, fx, st) {
    const { u, fw } = torso(lean);
    return body({ pc, u, fw }, {
      an: [V(fx, ANK, pc.z + st), V(-fx, ANK, pc.z - st)],
      pole: [N(V(.2, .2, 1)), N(V(-.2, .2, 1))],
      foot: [N(V(.14, 0, 1)), N(V(-.14, 0, 1))],
    });
  }
  const rod = (a, b, r, m, hit) => ({ a, b, r, m: m || 'metal', hit });
  const box = (c, s, rx, m, hit) => ({ box: 1, c, s, rx: rx || 0, m: m || 'pad', hit });

  /* ---------- máy ---------- */
  const PD = { seat: 35, pc: V(0, 43.3, 0), lean: -6 };          /* máy bướm */
  const CP = { seat: 35, pc: V(0, 43.3, 0), lean: -12 };         /* máy đẩy ngực */
  const IN = { pc: V(0, 47.5, 0), lean: -60 };                   /* ghế dốc 30° */
  /* ghế + tựa lưng (hộp tĩnh, dụng cụ 'seat' của eq.js) */
  function seatBoxes(c) {
    const { u, fw } = torso(c.lean), pc = c.pc;
    const back = P(pc, u, 33, fw, -(9.1 + 3));
    return [
      { at: [0, c.seat - 4, pc.z + 4], s: [34, 8, 34] },
      { at: [back.x, back.y, back.z], s: [30, 64, 6], rx: c.lean },
      { at: [0, (c.seat - 8) / 2, pc.z + 2], s: [6, c.seat - 8, 6] },
      { at: [0, 1.5, pc.z - 4], s: [44, 3, 50] },
    ];
  }
  function inclineBoxes() {
    const { u, fw } = torso(IN.lean), pc = IN.pc, back = P(pc, u, 32, fw, -(9.1 + 3));
    const top = pc.y - 9.9;
    return [
      { at: [back.x, back.y, back.z], s: [26, 82, 6], rx: IN.lean },
      { at: [0, top - 3, pc.z + 6], s: [26, 6, 32] },
      { at: [0, (top - 6) / 2, pc.z + 6], s: [6, top - 6, 6] },
      { at: [0, 1.5, pc.z - 12], s: [30, 3, 6] }, { at: [0, 1.5, pc.z + 18], s: [30, 3, 6] },
      { at: [0, 1.5, pc.z + 3], s: [6, 3, 30] },
    ];
  }

  const pose = {
    /* Ngực a — ép ngực máy bướm: ngồi, tay cầm đứng ngang giữa ngực, khuỷu hơi cong cố định, chuyển động ở vai */
    pecdeck(k) {
      const J = seated(PD.pc.clone(), PD.lean, 13, 33);
      const gy = tf(J, 0, 31, 0).y;
      const R = .95 * REACH;
      J.palm = []; const grips = [], ups = [], poles = [];
      [1, -1].forEach((s, i) => {
        const dA = N(V(s, (gy - J.sh[i].y) / R, .1)), dB = N(V(-s * .2, (gy - J.sh[i].y) / R, 1));
        const d = slerpDir(dA, dB, k);
        const g = P(J.sh[i], d, R); g.y = gy; grips.push(g);
        J.palm[i] = N(lerpV(Z, X.clone().multiplyScalar(-s), k));
        ups.push(d); poles.push(N(lerpV(V(.25 * s, -.6, -1), V(s, -.7, -.15), k)));
      });
      J.grip = grips; grip2(J, grips, ups, poles);
      /* cần máy: trục quay đứng phía trên vai, cần ngang tới đầu tay cầm đứng */
      const ly = gy + 20;
      J.rods = [];
      grips.forEach((g, i) => {
        const s = i ? -1 : 1, piv = V(22 * s, ly, J.sh[i].z - 2), top = V(g.x, ly, g.z);
        J.rods.push(rod(V(g.x, g.y - 9, g.z), top, 1.3, 'metal', 'hand'), rod(piv, top, 1.6, 'eq'), rod(piv, V(22 * s, 150, J.sh[i].z - 2), 1.8, 'eq'));
      });
      const bz = J.sh[0].z - 2;
      J.rods.push(rod(V(-24, 150, bz), V(24, 150, bz), 2, 'eq'), rod(V(0, 150, bz), V(0, 150, -40), 2, 'eq'));
      return J;
    },
    /* Ngực c — đẩy tạ đơn ghế dốc 30°: A trên cao hai tạ gần nhau trên ngực trên, B tạ ngang ngực, cẳng tay thẳng đứng */
    incline(k) {
      const J = seated(IN.pc.clone(), IN.lean, 19, 37);
      J.palm = [0, 1].map(() => N(J.u.clone().negate()));
      const top = [1, -1].map((s, i) => P(J.sh[i], X, 1.8 * s, Y, .9 * REACH));
      const bot = [1, -1].map(s => tf(J, 26.5 * s, 38, 16));
      const grips = top.map((t, i) => { const g = lerpV(t, bot[i], k); g.x = t.x + (bot[i].x - t.x) * Math.sin(k * Math.PI / 2); return g; });
      J.grip = grips;
      grip2(J, grips, [Y, Y], [1, -1].map(s => td(J, .7 * s, -.75, -.3)));
      dbs(J);
      J.rods = [];
      return J;
    },
    /* Ngực d — ép cáp từ thấp lên cao: chân trước chân sau, khuỷu hơi cong cố định, tay đi vòng từ thấp-rộng lên gặp nhau ngang cằm */
    cablefly(k) {
      const J = standing(V(0, 67.5, 0), 8, 12, 15);
      const R = .9 * REACH, chin = P(J.head, J.u, -9).y;
      J.palm = []; const grips = [], ups = [], poles = [];
      [1, -1].forEach((s, i) => {
        const dA = N(V(.62 * s, -.75, .14)), gB = V(8 * s, chin - 3.5, 0);
        gB.z = J.sh[i].z + Math.sqrt(R * R - (gB.x - J.sh[i].x) ** 2 - (gB.y - J.sh[i].y) ** 2);
        const d = slerpDir(dA, N(gB.clone().sub(J.sh[i])), k);
        grips.push(P(J.sh[i], d, R));
        J.palm[i] = N(lerpV(N(V(0, .35, 1)), N(V(-s, .5, .2)), k));
        ups.push(d); poles.push(N(lerpV(V(.6 * s, -1, -.3), V(1.2 * s, -.6, .15), k)));
      });
      J.grip = grips; grip2(J, grips, ups, poles);
      J.rods = [];
      return J;
    },
    /* Ngực e — máy đẩy ngực ngồi: tay cầm ngang giữa ngực → đẩy gần thẳng tay; tay cầm đi theo cung quanh trục trên cao */
    chestpress(k) {
      const J = seated(CP.pc.clone(), CP.lean, 13, 33);
      J.palm = [0, 1].map(() => N(P(J.fw, Y, -.25)));
      const A = [1, -1].map(s => tf(J, 23.5 * s, 30, 15));
      const B = [1, -1].map((s, i) => { const g = V(19 * s, A[i].y + 1, 0); g.z = J.sh[i].z + Math.sqrt((.93 * REACH) ** 2 - (g.x - J.sh[i].x) ** 2 - (g.y - J.sh[i].y) ** 2); return g; });
      /* trục quay ngang (X) ở trên: cách đều A và B */
      const py = 125, pz = ((B[0].y - py) ** 2 + B[0].z ** 2 - (A[0].y - py) ** 2 - A[0].z ** 2) / (2 * (B[0].z - A[0].z));
      const piv = V(0, py, pz), a0 = Math.atan2(A[0].z - pz, py - A[0].y), a1 = Math.atan2(B[0].z - pz, py - B[0].y), L = Math.hypot(A[0].z - pz, py - A[0].y);
      const ang = a0 + (a1 - a0) * k;
      const grips = A.map((g, i) => V(lerpV(g, B[i], k).x, py - L * Math.cos(ang), pz + L * Math.sin(ang)));
      J.grip = grips;
      grip2(J, grips, [J.fw, J.fw], [1, -1].map(s => td(J, .75 * s, -.85, -.35)));
      J.rods = [];
      grips.forEach((g, i) => {
        const s = i ? -1 : 1, o = V(g.x + 7 * s, g.y, g.z);
        J.rods.push(rod(V(g.x - 6 * s, g.y, g.z), o, 1.4, 'metal', 'hand'), rod(o, V(o.x, py, pz), 1.7, 'eq', 'arm'));
      });
      J.rods.push(rod(V(-31, py, pz), V(31, py, pz), 2.2, 'eq'), rod(V(0, py, pz), V(0, py, -40), 2.2, 'eq'));
      return J;
    },
  };

  const seatAll = c => ({ seat: seatBoxes(c) });
  const cfg = {
    'nguc|a': { pose: 'pecdeck', start: 's', side: 90, tgt: V(0, 70, 0), R: 78, eq: ['seat', 'rig'], ...seatAll(PD),
      stack: { at: [0, -40], s: [30, 150, 14] }, roles: { chest: 1, fdelt: 2 }, shadow: [0, 4, 40, 40] },
    'nguc|c': { pose: 'incline', start: 's', side: 90, tgt: V(0, 62, 0), R: 78, eq: ['seat', 'db', 'rig'], seat: inclineBoxes(),
      roles: { chest: 1, fdelt: 2, tri: 2 }, shadow: [0, 8, 40, 50] },
    'nguc|d': { pose: 'cablefly', start: 'f', side: 90, tgt: V(0, 72, 0), R: 82, eq: ['cable', 'rig'],
      cable: [{ at: [64, -6], h: 12, hand: 0 }, { at: [-64, -6], h: 12, hand: 1 }], roles: { chest: 1, fdelt: 2 }, shadow: [0, 0, 36, 30] },
    'nguc|e': { pose: 'chestpress', start: 's', side: 90, tgt: V(0, 72, 4), R: 82, eq: ['seat', 'rig'], ...seatAll(CP),
      stack: { at: [0, -40], s: [30, 130, 14] }, roles: { chest: 1, fdelt: 2, tri: 2 }, shadow: [0, 4, 40, 40] },
  };

  /* ---------- dụng cụ: 'rig' = các thanh/dây/khối của máy đi theo tư thế (J.rods) + cột tạ tĩnh (cfg.stack) ---------- */
  const eq = {
    rig({ scene, G, eqm, cfg, THREE }) {
      const up = V(0, 1, 0);
      if (cfg.stack) { const m = eqm(G.box, 'rack'); m.scale.set(...cfg.stack.s); m.position.set(cfg.stack.at[0], cfg.stack.s[1] / 2, cfg.stack.at[1]); scene.add(m); }
      const pool = [];
      const get = (i, it) => {
        if (pool[i]) return pool[i];
        const m = eqm(it.ball ? G.sph : it.box ? G.box : G.cyl, it.m); scene.add(m); return (pool[i] = m);
      };
      return { update(J) {
        (J.rods || []).forEach((it, i) => {
          const m = get(i, it); m.visible = true;
          if (it.ball) { m.scale.setScalar(it.r); m.position.copy(it.c); return; }
          if (it.box) { m.scale.set(...it.s); m.position.copy(it.c); m.rotation.x = rad(it.rx); return; }
          const d = it.b.clone().sub(it.a), L = d.length() || 1;
          m.scale.set(it.r, L, it.r); m.position.copy(it.a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(up, d.divideScalar(L));
        });
        for (let i = (J.rods || []).length; i < pool.length; i++) pool[i].visible = false;
      } };
    },
  };

  /* ---------- đo cho test ---------- */
  const a3 = v => [v.x, v.y, v.z];
  function solids(id, k) {
    const c = cfg[id], J = POSE[c.pose](k), S = [];
    (c.seat || []).forEach((q, j) => {
      const r = rad(q.rx || 0), ay = [0, Math.cos(r), Math.sin(r)], az = [0, -Math.sin(r), Math.cos(r)];
      S.push({ t: 'box', name: 'ghế ' + j, c: q.at, ax: [[1, 0, 0], ay, az], h: q.s.map(v => v / 2) });
    });
    if (c.eq.includes('bench')) S.push({ t: 'box', name: 'ghế phẳng', c: [0, BENCH.top - 3, (BENCH.z0 + BENCH.z1) / 2], ax: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], h: [BENCH.w, 3, (BENCH.z1 - BENCH.z0) / 2] });
    if (c.stack) S.push({ t: 'box', name: 'cột tạ', c: [c.stack.at[0], c.stack.s[1] / 2, c.stack.at[1]], ax: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], h: c.stack.s.map(v => v / 2) });
    (J.rods || []).forEach((it, j) => { if (!it.ball && !it.box) S.push({ t: 'cyl', name: 'thanh ' + j, a: a3(it.a), b: a3(it.b), r: it.r, ex: it.hit }); });
    (c.cable || []).forEach((q, j) => {
      const top = V(q.at[0], q.h, q.at[1]), end = J.grip[q.hand];
      S.push({ t: 'cyl', name: 'cáp ' + j, a: a3(top), b: a3(end), r: .6, ex: 'arm' });
      S.push({ t: 'box', name: 'cột cáp ' + j, c: [q.at[0], 105, q.at[1]], ax: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], h: [3, 105, 3] });
    });
    /* tạ đơn: hai đĩa (cán nằm trong bàn tay) */
    (J.db || []).forEach((d, j) => [1, -1].forEach(s => {
      S.push({ t: 'cyl', name: 'tạ ' + j, a: a3(P(d.c, d.ax, 6 * s)), b: a3(P(d.c, d.ax, 11 * s)), r: 4.6, ex: 'hand' });
    }));
    return S;
  }
  window.MFT3D_PUSH = { J: (id, k) => POSE[cfg[id].pose](k), solids, ids: Object.keys(cfg) };

  return { pose, cfg, eq };
});
