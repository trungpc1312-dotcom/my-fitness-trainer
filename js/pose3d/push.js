/* J1: hình 3D cho bài đẩy — Ngực a, c, d, e và Tay sau a, b, c (nạp trước js/fig3d.js).
   Toạ độ như js/fig3d.js: Y lên, Z hướng mặt người khi đứng, X bên trái người tập.
   Mỗi tư thế trả thêm J.rods (thanh/dây/khối động của máy, vẽ bởi dụng cụ 'rig') để dụng cụ đi theo tay.
   window.MFT3D_PUSH (cho test/ảnh kiểm tra): J(id, k), solids(id, k) = khối cứng để đo da có xuyên không. */
(window.MFT3D_Q = window.MFT3D_Q || []).push(H => {
  const { THREE, V, P, N, lerpV, rad, torso, body, armsIK, LEN, HAND, ANK, BENCH, BODY, POSE, CFG } = H;
  const HOLD = H.HOLD || { palm: 1.6 };
  const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
  const REACH = LEN.ua + LEN.fa + HAND.len;
  const tf = (J, a, b, c) => P(J.pc, J.lf, a, J.u, b, J.fw, c); /* điểm theo khung thân: trái, lên, trước */
  const td = (J, a, b, c) => N(P(V(), J.lf, a, J.u, b, J.fw, c));
  /* quay hướng a sang b theo k (đường vòng quanh khớp) */
  const slerpDir = (a, b, k) => a.clone().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a, b), k));
  const proj = (v, n) => v.clone().addScaledVector(n, -v.dot(n)).normalize();

  /* tay cầm: như gripIK của fig3d.js nhưng hướng cẳng tay ban đầu riêng từng tay; tâm tay cầm (bán kính r)
     nằm trước mặt da lòng bàn tay một bán kính. Trả J.hold (fig3d.js: bàn tay ôm tay cầm). axf(i, fa, pp) = trục tay cầm. */
  function grip2(J, grips, ups, poles, r, axf) {
    const off = HOLD.palm + r;
    let wt = grips.map((g, i) => P(g, ups[i], -HAND.len, J.palm[i], -off));
    for (let it = 0; it < 6; it++) {
      armsIK(J, wt, poles);
      wt = grips.map((g, i) => { const fa = N(J.wr[i].clone().sub(J.el[i])); return P(g, fa, -HAND.len, proj(J.palm[i], fa), -off); });
    }
    armsIK(J, wt, poles);
    J.grip = grips;
    J.hold = grips.map((c, i) => { const fa = N(J.wr[i].clone().sub(J.el[i])); return { c, ax: N(axf(i, fa, proj(J.palm[i], fa))), r }; });
  }
  const across = (i, fa, pp) => fa.clone().cross(pp); /* cán nằm ngang lòng bàn tay */
  /* khoảng cách vai → tâm tay cầm khi khuỷu gập `bend` độ */
  const reach = (bend, r) => Math.hypot(Math.sqrt(LEN.ua ** 2 + LEN.fa ** 2 + 2 * LEN.ua * LEN.fa * Math.cos(rad(bend))) + HAND.len, HOLD.palm + r);
  /* tạ đơn: tay nắm giữa cán */
  function dbs(J) { J.db = J.hold.map(h => ({ c: h.c, ax: h.ax })); }
  /* tay theo khớp (FK) tính từ khớp vai thật (đai vai nâng theo tay): uas/fas = hướng cánh tay/cẳng tay, r = bán kính tay cầm */
  function armFK(J, uas, fas, r) {
    const K = H.armH, pm = J.palm; K.arms(J);
    uas.forEach((ua, i) => K.armFK(J, i, ua, fas[i], pm[i], r)); K.gripsOf(J);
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
  const PD = { seat: 33.6, pc: V(0, 43.3, 0), lean: -6 };          /* máy bướm */
  const CP = { seat: 33.6, pc: V(0, 43.3, 0), lean: -12 };         /* máy đẩy ngực */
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
    const { u, fw } = torso(IN.lean), pc = IN.pc, back = P(pc, u, 32, fw, -(9.6 + 3));
    const top = pc.y - 11;
    return [
      { at: [back.x, back.y, back.z], s: [26, 82, 6], rx: IN.lean },
      { at: [0, top - 3, pc.z + 6], s: [26, 6, 32] },
      { at: [0, (top - 6) / 2, pc.z + 6], s: [6, top - 6, 6] },
      { at: [0, 1.5, pc.z - 12], s: [30, 3, 6] }, { at: [0, 1.5, pc.z + 18], s: [30, 3, 6] },
      { at: [0, 1.5, pc.z + 3], s: [6, 3, 30] },
    ];
  }

  /* cột cáp bài d: dây nối vào đỉnh tay cầm chữ D (J.grip[2], J.grip[3]) */
  const CFG_D = { cable: [{ at: [64, -6], h: 12, hand: 2 }, { at: [-64, -6], h: 12, hand: 3 }] };

  const pose = {
    /* Ngực a — ép ngực máy bướm: ngồi, tay cầm đứng ngang giữa ngực, khuỷu hơi cong (~17°) cố định;
       tay quay quanh trục đứng qua khớp vai: ngang thân → hai nắm tay gặp nhau trước ngực, cách ngực gần một sải tay */
    pecdeck(k) {
      const J = seated(PD.pc.clone(), PD.lean, 13, 33);
      const r = 1.4, gy = tf(J, 0, 29, 0).y, R = reach(20, r), ly = J.sh[0].y + 17;
      J.palm = []; const grips = [], ups = [], poles = [];
      [1, -1].forEach((s, i) => {
        const sh = J.sh[i], Rh = Math.sqrt(R * R - (gy - sh.y) ** 2);
        const thB = Math.acos((4.8 - Math.abs(sh.x)) / Rh), th = thB * k;
        const g = V(sh.x + s * Rh * Math.cos(th), gy, sh.z + Rh * Math.sin(th)), tan = V(-s * Math.sin(th), 0, Math.cos(th));
        grips.push(g); J.palm[i] = tan;
        ups.push(N(g.clone().sub(sh))); poles.push(N(P(V(), tan, -1, Y, -.8)));
      });
      grip2(J, grips, ups, poles, r, () => Y);
      /* cần máy: trục quay đứng ngay trên khớp vai, cần ngang (dài không đổi) tới đầu tay cầm đứng */
      J.rods = [];
      grips.forEach((g, i) => {
        const sh = J.sh[i], piv = V(sh.x, ly, sh.z), top = V(g.x, ly, g.z);
        J.rods.push(rod(V(g.x, g.y - 9, g.z), top, r, 'metal', 'hand'), rod(piv, top, 1.6, 'eq'), rod(piv, V(sh.x, 150, sh.z), 1.8, 'eq'),
          { ball: 1, c: piv, r: 2.6, m: 'eq' });
      });
      const bz = J.sh[0].z;
      J.rods.push(rod(V(-16, 150, bz), V(16, 150, bz), 2, 'eq'), rod(V(0, 150, bz), V(0, 150, -40), 2, 'eq'));
      return J;
    },
    /* Ngực c — đẩy tạ đơn ghế dốc 30°: A trên cao hai tạ gần nhau trên ngực trên, B tạ ngang ngực, cẳng tay thẳng đứng */
    incline(k) {
      const J = seated(IN.pc.clone(), IN.lean, 19, 37);
      J.palm = [0, 1].map(() => N(J.u.clone().negate()));
      const top = [1, -1].map((s, i) => P(J.sh[i], X, 8 * s, Y, 1.05 * REACH, J.u, -4));
      const bot = [1, -1].map(s => tf(J, 26.5 * s, 38, 16));
      const grips = top.map((t, i) => { const g = lerpV(t, bot[i], k); g.x = t.x + (bot[i].x - t.x) * Math.sin(k * Math.PI / 2); return g; });
      /* cán tạ luôn song song mặt sàn (cổ tay chỉnh nhẹ theo) → hai tạ ngang bằng; khuỷu tính từ khớp vai thật */
      const K = H.armH, pm = J.palm; K.arms(J);
      grips.forEach((g, i) => K.armIK(J, i, g, Y, td(J, .7 * (i ? -1 : 1), -.75, -.3), pm[i], 1.3, (fa, pp) => { const a = K.across(fa, pp); a.y = 0; return a; }));
      K.gripsOf(J);
      dbs(J);
      J.rods = [];
      return J;
    },
    /* Ngực d — ép cáp từ thấp lên cao: chân trước chân sau, khuỷu hơi cong (~20°) cố định, tay đi vòng từ thấp-rộng
       lên gặp nhau giữa cằm và ngực trên, tay gần duỗi (cách mặt ~40 cm). Tay cầm chữ D: cán trong lòng bàn tay, đỉnh chữ D móc cáp. */
    cablefly(k) {
      const J = standing(V(0, 67.5, 0), 7, 12, 15);
      const r = 1.5, R = reach(35, r), chin = P(J.head, J.u, -9).y;
      J.palm = []; const grips = [], ups = [], poles = [];
      [1, -1].forEach((s, i) => {
        const sh = J.sh[i], dA = N(V(.62 * s, -.75, .14)), gB = V(6 * s, sh.y + (chin - sh.y) * .35, 0);
        gB.z = sh.z + Math.sqrt(R * R - (gB.x - sh.x) ** 2 - (gB.y - sh.y) ** 2);
        const d = slerpDir(dA, N(gB.clone().sub(sh)), k);
        grips.push(P(sh, d, R));
        J.palm[i] = N(lerpV(N(V(0, .35, 1)), N(V(-s, .5, .2)), k));
        ups.push(d); poles.push(N(lerpV(V(.6 * s, -1, -.3), V(1.5 * s, -.4, .2), k)));
      });
      grip2(J, grips, ups, poles, r, across);
      J.rods = [];
      CFG_D.cable.forEach((c, i) => {
        const h = J.hold[i], pul = V(c.at[0], c.h, c.at[1]), to = pul.clone().sub(h.c);
        const up = N(to.addScaledVector(h.ax, -to.dot(h.ax))), apex = P(h.c, up, 14);
        const e0 = P(h.c, h.ax, 6.5), e1 = P(h.c, h.ax, -6.5);
        J.grip[2 + i] = apex; /* cáp nối vào đỉnh chữ D */
        J.rods.push(rod(e1, e0, r, 'metal', 'hand'), rod(e0, P(e0, up, 9), .8, 'metal', 'hand'), rod(e1, P(e1, up, 9), .8, 'metal', 'hand'),
          rod(P(e0, up, 9), apex, .8, 'metal', 'hand'), rod(P(e1, up, 9), apex, .8, 'metal', 'hand'));
      });
      return J;
    },
    /* Ngực e — máy đẩy ngực ngồi: tay cầm ngang giữa ngực → đẩy gần thẳng tay; tay cầm đi theo cung quanh trục trên cao */
    chestpress(k) {
      const J = seated(CP.pc.clone(), CP.lean, 13, 33);
      J.palm = [0, 1].map(() => N(P(V(), J.fw, .45, Y, -1))); /* nắm sấp: lòng bàn tay úp, hơi hướng trước */
      const A = [1, -1].map(s => tf(J, 23.5 * s, 30, 15));
      const B = [1, -1].map((s, i) => { const g = V(19 * s, A[i].y + 1, 0); g.z = J.sh[i].z + Math.sqrt((.93 * REACH) ** 2 - (g.x - J.sh[i].x) ** 2 - (g.y - J.sh[i].y) ** 2); return g; });
      /* trục quay ngang (X) ở trên: cách đều A và B */
      const py = 125, pz = ((B[0].y - py) ** 2 + B[0].z ** 2 - (A[0].y - py) ** 2 - A[0].z ** 2) / (2 * (B[0].z - A[0].z));
      const piv = V(0, py, pz), a0 = Math.atan2(A[0].z - pz, py - A[0].y), a1 = Math.atan2(B[0].z - pz, py - B[0].y), L = Math.hypot(A[0].z - pz, py - A[0].y);
      const ang = a0 + (a1 - a0) * k;
      const grips = A.map((g, i) => V(lerpV(g, B[i], k).x, py - L * Math.cos(ang), pz + L * Math.sin(ang)));
      /* tay cầm ngang, hơi xoay theo cẳng tay (tay cầm máy hội tụ) để cổ tay thẳng */
      grip2(J, grips, [J.fw, J.fw], [1, -1].map(s => td(J, .75 * s, -.85, -.35)), 1.4, (i, fa, pp) => { const a = across(i, fa, pp); a.y = 0; return a.lengthSq() > 1e-4 ? a : X.clone(); });
      J.rods = [];
      J.hold.forEach((h, i) => {
        const s = i ? -1 : 1, ax = h.ax.x * s > 0 ? h.ax : h.ax.clone().negate(), o = P(h.c, ax, 7);
        J.rods.push(rod(P(h.c, ax, -6), o, 1.4, 'metal', 'hand'), rod(o, V(o.x, py, pz), 1.7, 'eq', 'arm'));
      });
      J.rods.push(rod(V(-31, py, pz), V(31, py, pz), 2.2, 'eq'), rod(V(0, py, pz), V(0, py, -40), 2.2, 'eq'));
      return J;
    },
    /* Tay sau a — đẩy cáp xuống bằng dây thừng: đứng sát máy, hơi nghiêng trước, khuỷu kẹp sườn cố định */
    pushdown(k) {
      const J = standing(V(0, 69.6, -2), 12, 11, 0);
      J.palm = [];
      const uas = [1, -1].map(s => N(P(V(), J.u, -1, J.fw, .2, J.lf, -.02 * s)));
      const fas = [1, -1].map((s, i) => {
        J.palm[i] = N(lerpV(X.clone().multiplyScalar(-s), N(V(-s, 0, -.5)), k));
        return slerpDir(N(V(-.34 * s, .3, 1)), N(V(.12 * s, -1, .1)), k);
      });
      armFK(J, uas, fas, ROPE_R);
      rope(J, CABLE.ts_a);
      return J;
    },
    /* Tay sau b — duỗi tay qua đầu với cáp: quay lưng về máy, chân trước chân sau, thân nghiêng ~30°, bắp tay cạnh đầu đứng yên */
    overhead(k) {
      const J = standing(V(0, 66, 0), 28, 11, 20);
      J.palm = [];
      /* bắp tay lệch trước trục thân ~31°, cẳng tay gập 128° sau đầu → duỗi còn 8° */
      const f0 = .6, fl = -.1, ps = -.1, a0 = 128;
      const ua = td(J, 0, 1, f0);
      const uas = [1, -1].map(s => N(P(ua, J.lf, fl * s)));
      const b = Math.atan2(f0, 1), fas = [1, -1].map((s, i) => {
        J.palm[i] = J.lf.clone().multiplyScalar(-s);
        const a = b - rad(a0 - (a0 - 8) * k);
        return N(P(V(), J.u, Math.cos(a), J.fw, Math.sin(a), J.lf, ps * s * (1 - k)));
      });
      armFK(J, uas, fas, ROPE_R);
      rope(J, CABLE.ts_b);
      return J;
    },
    /* Tay sau c — nằm duỗi tay với tạ đơn: lòng bàn tay hướng vào nhau, cánh tay nghiêng về phía đầu, đứng yên */
    skull(k) {
      const { u, fw } = torso(0, true);
      const J = body({ pc: V(0, BENCH.top + BODY.back + .4, 20), u, fw, hfw: 1.6 }, {
        an: [V(27, ANK, 46), V(-27, ANK, 46)],
        pole: [N(V(.5, .8, .6)), N(V(-.5, .8, .6))],
        foot: [N(V(.25, 0, 1)), N(V(-.25, 0, 1))],
      });
      J.palm = [];
      /* cánh tay nghiêng về phía đầu ~9°; cẳng tay gập 118° (tạ ngang tai) → duỗi còn 6° */
      const tl = .15, fl = .05, ps = .05, a0 = 118, a1 = 6;
      const uas = [1, -1].map(s => N(P(V(), fw, 1, u, tl, J.lf, fl * s)));
      const fas = [1, -1].map((s, i) => {
        J.palm[i] = J.lf.clone().multiplyScalar(-s);
        const a = rad(a0 + (a1 - a0) * k) + Math.atan2(tl, 1);
        return N(P(V(), fw, Math.cos(a), u, Math.sin(a), J.lf, ps * s));
      });
      armFK(J, uas, fas, 1.3);
      dbs(J);
      J.rods = [];
      return J;
    },
  };

  /* dây thừng (r = ROPE_R): mỗi bên đi từ móc cáp xuống nắm tay rồi xuyên dọc lòng bàn tay (trục J.hold), dưới nắm tay là nút chặn.
     J.grip[2] = móc, cột cáp nối vào đây */
  const ROPE_R = 1.4, CABLE = { ts_a: { at: [0, 44], h: 196 }, ts_b: { at: [0, -44], h: 80 } };
  function rope(J, c) {
    const top = V(c.at[0], c.h, c.at[1]);
    const ends = J.hold.map(h => { const s = top.clone().sub(h.c).dot(h.ax) > 0 ? 1 : -1; return { a: P(h.c, h.ax, 4.6 * s), b: P(h.c, h.ax, -4.6 * s), n: P(h.c, h.ax, -6 * s) }; });
    const mid = lerpV(ends[0].a, ends[1].a, .5), half = ends[0].a.distanceTo(ends[1].a) / 2, L = 21;
    const hook = P(mid, N(top.clone().sub(mid)), Math.sqrt(Math.max(9, L * L - half * half)));
    J.grip[2] = hook; J.rods = [];
    ends.forEach(e => J.rods.push(rod(hook, e.a, ROPE_R, 'plate', 'arm'), { ball: 1, c: e.a, r: ROPE_R, m: 'plate' }, rod(e.a, e.b, ROPE_R, 'plate', 'hand'), { ball: 1, c: e.n, r: 2.4, m: 'plate' }));
  }

  const seatAll = c => ({ seat: seatBoxes(c) });
  const cfg = {
    'nguc|a': { pose: 'pecdeck', start: 's', side: 90, front: [14, 12, 1.27], tgt: V(0, 70, 0), R: 78, eq: ['seat', 'rig'], ...seatAll(PD),
      stack: { at: [0, -40], s: [30, 150, 14] }, roles: { chest: 1, fdelt: 2 }, shadow: [0, 4, 40, 40] },
    'nguc|c': { pose: 'incline', start: 's', side: 90, front: [14, 12, 1.2], tgt: V(0, 62, 0), R: 78, eq: ['seat', 'db', 'rig'], seat: inclineBoxes(),
      roles: { chest: 1, fdelt: 2, tri: 2 }, shadow: [0, 8, 40, 50] },
    'nguc|d': { pose: 'cablefly', start: 'f', side: 90, front: [14, 12, 1.12], tgt: V(0, 72, 0), R: 82, eq: ['cable', 'rig'],
      ...CFG_D, roles: { chest: 1, fdelt: 2 }, shadow: [0, 0, 36, 30] },
    'nguc|e': { pose: 'chestpress', start: 's', side: 90, front: [14, 12, 1.2], tgt: V(0, 72, 4), R: 82, eq: ['seat', 'rig'], ...seatAll(CP),
      stack: { at: [0, -40], s: [30, 130, 14] }, roles: { chest: 1, fdelt: 2, tri: 2 }, shadow: [0, 4, 40, 40] },
    'taysau|a': { pose: 'pushdown', start: 's', side: 90, front: [-62, 12, 1.08], tgt: V(0, 80, 10), R: 84, eq: ['cable', 'rig'],
      cable: [{ ...CABLE.ts_a, hand: 2 }], roles: { tri: 1 }, shadow: [0, 2, 30, 26] },
    'taysau|b': { pose: 'overhead', start: 's', side: 90, front: [14, 12, 1.15], tgt: V(0, 76, 4), R: 86, eq: ['cable', 'rig'],
      cable: [{ ...CABLE.ts_b, hand: 2 }], roles: { tri: 1 }, shadow: [0, 0, 32, 40] },
    'taysau|c': { pose: 'skull', start: 's', side: -90, front: [14, 35, 1.27], tgt: V(0, 46, 0), R: 72, eq: ['bench', 'db', 'rig'],
      roles: { tri: 1 }, shadow: [0, 0, 44, 72] },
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
    const c = CFG[id] || cfg[id], J = POSE[c.pose](k), S = [];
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
  window.MFT3D_PUSH = { J: (id, k) => POSE[(CFG[id] || cfg[id]).pose](k), solids, ids: Object.keys(cfg) };

  return { pose, cfg, eq };
});
