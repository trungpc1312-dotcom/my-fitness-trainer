/* J2: hình 3D cho Vai a, c, d, e, f và Lưng a–f (nạp sau js/pose3d/eq.js, trước js/fig3d.js).
   Toạ độ như js/fig3d.js: Y lên, Z hướng mặt người, X bên trái người tập; đơn vị khung xương (1 m ≈ 82).
   Dụng cụ riêng vẽ bằng 'px': cfg.px(J) trả danh sách khối/đoạn (vẽ lại mỗi khung, số lượng cố định).
   Khối có `solid` được dùng để đo người không xuyên máy/ghế (MFT3D_PULL.pen). */
(window.MFT3D_Q = window.MFT3D_Q || []).push(H => {
  const { V, P, N, lerpV, rad, torso, body, armsIK, gripIK, LEN, HAND, ANK } = H;
  const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
  const SD = [1, -1];
  const HO = 9.2; /* khớp hông → mặt ghế khi ngồi (mông người có da) */

  /* hộp: tâm c, trục (x,y,z) đơn vị, kích thước s (cả cạnh); rx: nghiêng quanh X (độ) */
  const box = (c, s, o = {}) => {
    let ax = [X, Y, Z];
    if (o.rx) { const r = rad(o.rx), c1 = Math.cos(r), s1 = Math.sin(r); ax = [X, V(0, c1, s1), V(0, -s1, c1)]; }
    if (o.ax) ax = o.ax;
    return { t: 'box', c, s, ax, m: o.m || 'eq', solid: o.solid };
  };
  const seg = (a, b, r, m = 'metal', solid) => ({ t: 'seg', a, b, r, m, solid });
  /* bàn chân (chân phải và trái) */
  const feetFw = (a = .14) => [N(V(a, 0, 1)), N(V(-a, 0, 1))];
  const legs = (an, pole, foot) => ({ an, pole, foot: foot || feetFw() });
  /* ghi đích cổ chân để đo riêng IK chân (check() gộp lệch IK với độ cao sàn) */
  const mk = (pc, u, fw, L, plat = 0) => { const J = body({ pc, u, fw }, L); J.antgt = L.an; J.plat = plat; return J; };
  /* tay theo góc (FK): trả cổ tay, khuỷu */
  const fk = (J, i, ua, fa) => { J.el[i] = P(J.sh[i], ua, LEN.ua); J.wr[i] = P(J.el[i], fa, LEN.fa); };
  /* tâm nắm tay từ cổ tay theo hướng cẳng tay + lòng bàn tay */
  const fist = (J, i) => {
    const fa = N(J.wr[i].clone().sub(J.el[i])), pd = J.palm[i], pp = pd.clone().addScaledVector(fa, -pd.dot(fa)).normalize();
    return P(J.wr[i], fa, HAND.len, pp, HAND.palm);
  };

  /* ---------- tư thế ---------- */
  const pose = {
    /* Vai a: đẩy vai tạ đơn ngồi, ghế tựa ~80° (ngả 10°) */
    sp(k) {
      const { u, fw } = torso(-SPB);
      const J = mk(V(0, 34 + HO, 0), u, fw, legs([V(16, ANK, 38), V(-16, ANK, 38)], [N(V(.3, .4, 1)), N(V(-.3, .4, 1))], feetFw(.2)));
      /* đáy: tạ ngang tai, khuỷu chếch trước; đỉnh: tạ trên đầu, gần nhau, không khoá khuỷu (ghế ngả 15° nên tạ hơi trước mặt) */
      const g = SD.map((s, i) => lerpV(P(J.sh[i], X, s * 17.5, Y, 17, Z, 8), P(J.sh[i], X, s * 7, Y, 35, Z, 18), k));
      J.palm = [Z, Z];
      gripIK(J, g, Y, SD.map(s => N(V(.75 * s, -1, .45))));
      J.db = g.map(c => ({ c, ax: X }));
      return J;
    },
    /* Vai c: nâng ngang cáp một tay (tay trái làm việc, máy bên phải người tập) */
    cl(k) {
      const { u, fw } = torso(3);
      const J = mk(V(0, 70.2, 0), u, fw, legs([V(10, ANK, 0), V(-10, ANK, 0)], [Z, Z], feetFw(.12)));
      J.el = []; J.wr = []; J.palm = [];
      /* tay phải vịn tay nắm trên cột */
      J.palm[1] = N(V(-1, 0, .2));
      gripIK(J, [, V(-31.5, 101, 6)], Y, [, N(V(-.2, -1, -.6))]);
      /* tay trái: chéo trước hông phải → ngang vai, chếch trước ~30° */
      const ua = N(lerpV(N(V(-.38, -1, .42)), N(V(1, .03, .5)), k));
      const fa = N(lerpV(N(V(-.5, -1, .5)), N(V(1, -.04, .62)), k));
      fk(J, 0, ua, fa);
      J.palm[0] = N(lerpV(V(0, -.2, -1), V(0, -1, -.05), k));
      J.grip = [fist(J, 0), V(-31.5, 101, 6)];
      return J;
    },
    /* Vai d: bay ngược máy, ngực áp đệm, tay quét ra tới ngang thân */
    rd(k) {
      const { u, fw } = torso(6);
      const J = mk(V(0, 36 + HO, 0), u, fw, legs([V(19, ANK, 30), V(-19, ANK, 30)], [N(V(.5, .4, 1)), N(V(-.5, .4, 1))], feetFw(.3)));
      J.el = []; J.wr = []; J.palm = []; J.herr = 0;
      const th = rad(16 + 72 * k);
      SD.forEach((s, i) => {
        const ua = N(V(s * Math.sin(th), -.16, Math.cos(th))), fa = N(V(s * Math.sin(th - rad(16)), -.1, Math.cos(th - rad(16))));
        fk(J, i, ua, fa);
        J.palm[i] = N(V(-s * Math.cos(th - rad(16)), 0, s * s * Math.sin(th - rad(16)))); /* lòng bàn tay hướng vào trong/ra trước */
      });
      J.grip = [fist(J, 0), fist(J, 1)];
      return J;
    },
    /* Vai e: face pull, ròng rọc ngang mặt, dây thừng */
    fp(k) {
      const { u, fw } = torso(0);
      const J = mk(V(0, 70.2, 0), u, fw, legs([V(11, ANK, 4), V(-11, ANK, -6)], [Z, Z], feetFw(.12)));
      const g = SD.map((s, i) => lerpV(V(s * 7, 113, 43), V(s * 22, 131, 7), k));
      J.palm = SD.map(s => N(V(-s, 0, -.15 * k)));
      const up = SD.map(s => N(lerpV(V(0, .25, 1), V(-.15 * s, 1, .25), k)));
      /* gripIK nhận một hướng chung; mỗi tay gọi riêng */
      const el = [], wr = []; let herr = 0;
      SD.forEach((s, i) => {
        const gg = [], pl = [];
        gg[i] = g[i]; pl[i] = N(lerpV(V(.6 * s, -1, -.2), V(s, -.5, -.3), k));
        gripIK(J, gg, up[i], pl); el[i] = J.el[i]; wr[i] = J.wr[i]; herr = Math.max(herr, J.herr);
      });
      J.el = el; J.wr = wr; J.herr = herr;
      J.grip = g;
      J.knot = lerpV(V(0, 114, 51), V(0, 134, 24), k);
      return J;
    },
    /* Lưng a: hít xà tay rộng (treo, chân rời sàn) */
    pu(k) {
      const by = BAR_Y, lean = -10 - 8 * k, { u, fw } = torso(lean);
      const S = lerpV(V(0, by - 40, -6), V(0, by - 13, -11.5), k);
      const pc = P(S, u, -40.9);
      const kb = [1, -1].map(s => P(pc, X, s * 6, Y, -58, Z, -14));
      const J = mk(pc, u, fw, legs(kb, [N(V(.1, -.2, 1)), N(V(-.1, -.2, 1))], [N(V(.08, -.6, 1)), N(V(-.08, -.6, 1))]));
      J.hang = true;
      const g = SD.map(s => V(s * 31, by, 0));
      J.palm = [Z, Z];
      gripIK(J, g, Y, SD.map(s => N(V(s, -1, 0))));
      J.grip = g;
      return J;
    },
    /* Lưng b: gập người kéo tạ đòn, gập hông 45°, thanh về bụng dưới */
    br(k) {
      const { u, fw } = torso(47);
      const pc = V(0, 62, -15);
      const J = mk(pc, u, fw, legs([V(12, ANK, 0), V(-12, ANK, 0)], [N(V(.25, 0, 1)), N(V(-.25, 0, 1))], feetFw(.15)));
      const shm = P(pc, u, 40.9);
      const bar = lerpV(V(0, shm.y - 45.5, shm.z + 2), P(pc, u, 13.5, fw, 12.2), k);
      J.grip = [P(bar, X, 24), P(bar, X, -24)];
      J.palm = [N(V(0, .15, -1)), N(V(0, .15, -1))];
      gripIK(J, J.grip, V(0, -1, 0), SD.map(s => N(lerpV(V(.3 * s, .8, -.5), V(.3 * s, 1, -.5), k))));
      J.bar = bar;
      return J;
    },
    /* Lưng c: kéo xô tay cầm chữ V, ngồi, gối dưới đệm, ngả 12° */
    lp(k) {
      const { u, fw } = torso(-13);
      const pc = V(0, 36 + HO, 0);
      const J = mk(pc, u, fw, legs([V(13, ANK, 37), V(-13, ANK, 37)], [N(V(.2, .5, 1)), N(V(-.2, .5, 1))], feetFw(.15)));
      const top = V(0, J.sh[0].y + 36.5, 20), low = P(pc, u, 33.5, fw, 15);
      const c = lerpV(top, low, k);
      const g = SD.map(s => P(c, X, s * 6));
      J.palm = SD.map(s => V(-s, 0, 0));
      gripIK(J, g, N(V(0, 1, .12 * k)), SD.map(s => N(lerpV(V(.3 * s, 0, 1), V(.35 * s, -1, -.3), k))));
      J.grip = g; J.vh = c;
      return J;
    },
    /* Lưng d: kéo cáp ngồi, chân trên bệ, thân thẳng */
    sr(k) {
      const { u, fw } = torso(3 - 3 * k);
      const pc = V(0, SR.seat + HO, 0);
      const J = mk(pc, u, fw, legs([V(11, SR.plat + ANK, 58), V(-11, SR.plat + ANK, 58)], [N(V(.25, 1, .5)), N(V(-.25, 1, .5))], feetFw(.1)), SR.plat);
      const shm = P(pc, u, 40.9);
      const c = lerpV(V(0, shm.y - 7, shm.z + 44), P(pc, u, 17, fw, 16.5), k);
      const g = SD.map(s => P(c, X, s * 6));
      J.palm = SD.map(s => V(-s, 0, 0));
      gripIK(J, g, Z, SD.map(s => N(lerpV(V(.6 * s, -1, 0), V(.45 * s, -.3, -1), k))));
      J.grip = g; J.vh = c;
      return J;
    },
    /* Lưng e: kéo cáp thẳng tay, ròng rọc cao, thanh thẳng */
    sa(k) {
      const { u, fw } = torso(22);
      const J = mk(V(0, 68.5, -7), u, fw, legs([V(12, ANK, 0), V(-12, ANK, 0)], [N(V(.25, 0, 1)), N(V(-.25, 0, 1))], feetFw(.14)));
      J.el = []; J.wr = []; J.palm = []; J.herr = 0;
      const e = rad(lerpV(V(20), V(-74), k).x), b = rad(14);
      const d = V(0, Math.sin(e), Math.cos(e)), n = V(0, Math.cos(e), -Math.sin(e));
      SD.forEach((s, i) => {
        const ua = N(P(d, X, .13 * s)), fa = N(P(V(), d, Math.cos(b), n, Math.sin(b), X, .07 * s));
        fk(J, i, ua, fa); J.palm[i] = n.clone().negate();
      });
      J.grip = [fist(J, 0), fist(J, 1)];
      J.sbar = J.grip[0].clone().add(J.grip[1]).multiplyScalar(.5);
      return J;
    },
    /* Lưng f: ưỡn lưng trên ghế La Mã 45° */
    be(k) {
      const lean = lerpV(V(128), V(45), k).x, { u, fw } = torso(lean);
      const L = RC.leg, pc = P(V(0, RC.plat + ANK, 0), L, 65.4);
      const J = mk(pc, u, fw, legs([V(9, RC.plat + ANK, 0), V(-9, RC.plat + ANK, 0)], [RC.lf, RC.lf], feetFw(.1)), RC.plat);
      /* tay khoanh trước ngực: tay trái lên vai phải, tay phải lên vai trái (lệch trước-sau để không chồng) */
      J.palm = [fw.clone().negate(), fw.clone().negate()];
      const lf = J.lf;
      armsIK(J, [P(pc, u, 32, fw, 13.6, lf, -6), P(pc, u, 27, fw, 17.4, lf, 6)], [N(P(V(), u, -1, fw, .9, lf, .5)), N(P(V(), u, -1, fw, .9, lf, -.5))]);
      return J;
    },
  };
  const BAR_Y = 186, SPB = 15;
  const SR = { seat: 33, plat: 22 };
  const RC = { pad: 45, plat: 16, leg: N(V(0, Math.cos(rad(44)), Math.sin(rad(44)))) };
  RC.lf = N(V(0, -Math.sin(rad(44)), Math.cos(rad(44)))); /* mặt trước chân (hướng gối) */

  /* ---------- dụng cụ riêng ---------- */
  const PX = {
    /* ghế đẩy vai: đệm ngồi + tựa lưng ngả 10° + chân ghế */
    sp() {
      const t = 34, bk = torso(-SPB), bc = P(V(0, t, 0), bk.u, 34, bk.fw, -12.5);
      return [
        box(V(0, t - 3, 6), [34, 6, 34], { m: 'pad', solid: 1 }),
        box(bc, [32, 56, 6], { m: 'pad', rx: -SPB, solid: 1 }),
        box(V(0, (t - 6) / 2, 6), [6, t - 6, 6], { solid: 1 }),
        box(V(0, 1.5, 6), [30, 3, 8]),
        seg(P(bc, bk.fw, -4, bk.u, -26), V(0, 2, -18), 2.2, 'eq', 1),
      ];
    },
    /* cột cáp một tay: tay nắm phụ để vịn */
    cl() {
      return [seg(V(-37.5, 95, 6), V(-37.5, 107, 6), 1.1), seg(V(-37.5, 101, 6), V(-34.5, 101, 6), 1)];
    },
    /* máy bay ngược: ghế, đệm ngực, cột, hai cần xoay quanh trục đứng trên đầu */
    rd(J) {
      const t = 36, pz = J.pc.z + 23;
      const out = [
        box(V(0, t - 3, 2), [30, 6, 30], { m: 'pad', solid: 1 }),
        box(V(0, (t - 6) / 2, 6), [6, t - 6, 6], { solid: 1 }),
        box(V(0, 1.5, 6), [34, 3, 10]),
        box(V(0, 84, pz), [24, 40, 7], { m: 'pad', rx: 6, solid: 1 }),
        box(V(0, 84, pz + 12), [8, 40, 8], { solid: 1 }),
        box(V(0, 70, pz + 26), [7, 140, 7]),
        box(V(0, 1.5, pz + 26), [40, 3, 40]),
        seg(V(0, 64, pz + 4), V(0, 64, pz + 26), 2.5, 'eq'),
      ];
      /* cần xoay quanh trục đứng ngay trên khớp vai: tay cầm đứng, cần ngang ở trên đầu */
      const ty = J.sh[0].y + 34;
      out.push(seg(V(16, ty, J.sh[0].z), V(-16, ty, J.sh[0].z), 2.2, 'eq'), seg(V(0, ty, J.sh[0].z), V(0, ty, pz + 26), 2.5, 'eq'));
      SD.forEach((s, i) => {
        const g = J.grip[i], top = V(g.x, ty, g.z);
        out.push(seg(P(g, Y, -6), P(g, Y, 6), 1.3));
        out.push(seg(P(g, Y, 6), top, 1.5, 'eq'), seg(top, V(J.sh[i].x, ty, J.sh[i].z), 1.8, 'eq'));
      });
      return out;
    },
    /* face pull: cột cáp trước mặt, dây từ ròng rọc tới nút dây, hai đầu dây tới hai tay */
    fp(J) {
      const z = 78, py = 114;
      return [
        box(V(0, 105, z + 6), [8, 210, 8]), box(V(0, 1.5, z + 6), [34, 3, 34]),
        seg(V(0, py, z), V(0, py, z + 6), 4, 'metal'),
        seg(V(0, py, z), J.knot, .4), seg(J.knot, J.grip[0], .9, 'plate'), seg(J.knot, J.grip[1], .9, 'plate'),
      ];
    },
    /* hít xà: (dùng 'pullbar' chung) — không thêm */
    /* gập người kéo tạ đòn: không thêm (dùng 'bar') */
    /* máy kéo xô: ghế, đệm gối, cột sau lưng… ròng rọc trên cao, tay cầm chữ V */
    lp(J) {
      const t = 36, py = 214, cz = J.pc.z + 64;
      const kz = J.kn[0].z - 6, ky = Math.max(J.kn[0].y, J.kn[1].y) + 6.8 + 4;
      const g = J.grip, c = J.vh;
      return [
        box(V(0, t - 3, 6), [32, 6, 36], { m: 'pad', solid: 1 }),
        box(V(0, (t - 6) / 2, 6), [6, t - 6, 6], { solid: 1 }),
        box(V(0, 1.5, 6), [34, 3, 10]),
        seg(V(-20, ky, kz), V(20, ky, kz), 4, 'pad', 1),
        seg(V(0, ky, kz), V(0, ky, kz + 14), 1.6, 'eq'), seg(V(0, ky, kz + 14), V(0, t - 6, kz + 14), 1.6, 'eq'),
        box(V(0, 108, cz), [8, 216, 8]), box(V(0, 1.5, cz), [36, 3, 40]),
        seg(V(0, py, cz), V(0, py, 11), 2.5, 'eq'),
        seg(V(0, py - 3, 11), V(0, py + 3, 11), 4, 'metal'),
        seg(V(0, py - 3, 11), P(c, Y, 8), .4),
        seg(P(c, Y, 8), P(g[0], Y, 1), .9), seg(P(c, Y, 8), P(g[1], Y, 1), .9),
        seg(P(g[0], Z, -5), P(g[0], Z, 5), 1.2), seg(P(g[1], Z, -5), P(g[1], Z, 5), 1.2),
      ];
    },
    /* kéo cáp ngồi: ghế dài thấp, bệ chân có tấm chắn, cột cáp phía trước, tay cầm chữ V */
    sr(J) {
      const t = SR.seat, pl = SR.plat, mz = 96;
      const g = J.grip, c = J.vh, py = 40;
      return [
        box(V(0, t - 3, 2), [30, 6, 36], { m: 'pad', solid: 1 }),
        box(V(0, (t - 6) / 2, 0), [8, t - 6, 8], { solid: 1 }),
        box(V(0, 4, 40), [10, 8, 100], { solid: 1 }),
        box(V(0, pl / 2, 63), [44, pl, 24], { solid: 1 }),
        box(V(0, pl + 9, 78.5), [44, 18, 3], { m: 'plate', solid: 1 }),
        box(V(0, 70, mz + 6), [10, 140, 10]), box(V(0, 1.5, mz + 6), [40, 3, 34]),
        box(V(0, 52, mz + 10), [22, 50, 6], { m: 'plate' }),
        seg(V(0, py - 3, mz), V(0, py + 3, mz), 4, 'metal'),
        seg(V(0, py, mz), P(c, Z, 7), .4),
        seg(P(c, Z, 7), P(g[0], Z, 1), .9), seg(P(c, Z, 7), P(g[1], Z, 1), .9),
        seg(P(g[0], Y, -5), P(g[0], Y, 5), 1.2), seg(P(g[1], Y, -5), P(g[1], Y, 5), 1.2),
      ];
    },
    /* kéo cáp thẳng tay: cột cáp + thanh thẳng ngắn */
    sa(J) {
      const z = 82, py = 196, b = J.sbar, d = N(J.grip[0].clone().sub(J.grip[1]));
      return [
        box(V(0, 105, z + 6), [8, 210, 8]), box(V(0, 1.5, z + 6), [34, 3, 34]),
        seg(V(0, py, z), V(0, py, z + 6), 4, 'metal'),
        seg(V(0, py, z), b, .4),
        seg(P(b, d, -28), P(b, d, 28), 1.25),
      ];
    },
    /* ghế La Mã 45°: bệ chân, đệm gót, đệm hông, khung */
    be() {
      const pl = RC.plat, L = RC.leg, F = RC.lf;
      const pad = P(V(0, pl + ANK, 0), L, RC.pad, F, 13.5);
      const heel = P(V(0, pl + ANK, 0), L, 12, F, -9.5);
      return [
        box(V(0, pl / 2, 2), [40, pl, 34], { m: 'plate', solid: 1 }),
        box(V(0, 2, 30), [12, 4, 120]),
        seg(V(0, pl * .7, -12), P(heel, F, -4), 2.4, 'eq'),
        seg(P(heel, X, -20), P(heel, X, 20), 4.2, 'pad', 1),
        box(pad, [34, 16, 9], { m: 'pad', ax: [X, L.clone(), F.clone()], solid: 1 }),
        seg(P(pad, F, 4.5, L, -4), V(0, 3, 62), 2.6, 'eq', 1),
      ];
    },
  };

  /* ---------- cấu hình ---------- */
  const R3 = { sdelt: 1, traps: 2, fdelt: 2 };
  const cfg = {
    'vai|a': { pose: 'sp', start: 's', side: 90, tgt: V(0, 90, 8), R: 86, eq: ['db', 'px'],
      roles: { fdelt: 1, sdelt: 1, tri: 2, traps: 2 }, shadow: [0, 10, 40, 40] },
    'vai|c': { pose: 'cl', start: 'f', side: 90, tgt: V(-6, 80, 0), R: 80, eq: ['cable', 'px'], cable: [{ at: [-37.5, 6], h: 8, hand: 0 }],
      roles: R3, shadow: [-8, 2, 44, 24] },
    'vai|d': { pose: 'rd', start: 'b', side: 90, tgt: V(0, 86, 10), R: 74, eq: ['px'],
      roles: { rdelt: 1, traps: 2, infra: 2 }, shadow: [0, 10, 42, 40] },
    'vai|e': { pose: 'fp', start: 's', side: 90, tgt: V(0, 86, 30), R: 86, eq: ['px'],
      roles: { rdelt: 1, infra: 1, traps: 2 }, shadow: [0, 0, 34, 22] },
    'vai|f': Object.assign({}, H.CFG['vai|b']),
    'lung|a': { pose: 'pu', start: 'b', side: 90, tgt: V(0, 124, 0), R: 104, eq: ['pullbar'], barY: BAR_Y, barZ: 0,
      roles: { lats: 1, bi: 2, teres: 2, traps: 2, rdelt: 2 }, shadow: [0, -6, 30, 22] },
    'lung|b': { pose: 'br', start: 's', side: 90, tgt: V(0, 62, 0), R: 78, eq: ['bar'],
      roles: { lats: 1, traps: 1, rdelt: 2, bi: 2, lowb: 2 }, shadow: [0, 12, 36, 34] },
    'lung|c': { pose: 'lp', start: 's', side: 90, tgt: V(0, 118, 6), R: 104, eq: ['px'],
      roles: { lats: 1, bi: 2, teres: 2 }, shadow: [0, 8, 40, 40] },
    'lung|d': { pose: 'sr', start: 's', side: 90, tgt: V(0, 62, 36), R: 84, eq: ['px'],
      roles: { traps: 1, lats: 1, rdelt: 2, bi: 2 }, shadow: [0, 30, 44, 60] },
    'lung|e': { pose: 'sa', start: 's', side: 90, tgt: V(0, 100, 26), R: 98, eq: ['px'],
      roles: { lats: 1, teres: 2 }, shadow: [0, 2, 34, 26] },
    'lung|f': { pose: 'be', start: 's', side: 90, tgt: V(0, 62, 44), R: 84, eq: ['px'],
      roles: { lowb: 1, glute: 2, ham: 2 }, shadow: [0, 30, 36, 60] },
  };
  Object.values(cfg).forEach(c => { if (PX[c.pose]) c.px = PX[c.pose]; });

  /* ---------- vẽ dụng cụ 'px' ---------- */
  const eq = {
    px({ scene, G, eqm, cfg: c, THREE }) {
      if (!c.px) return;
      const ms = [], up = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4();
      return { update(J) {
        const L = c.px(J);
        L.forEach((p, j) => {
          let m = ms[j];
          if (!m) { m = ms[j] = eqm(p.t === 'box' ? G.box : G.cyl, p.m); scene.add(m); }
          if (p.t === 'box') {
            M.makeBasis(...p.ax); m.quaternion.setFromRotationMatrix(M); m.position.copy(p.c); m.scale.set(...p.s);
          } else {
            const d = p.b.clone().sub(p.a), l = d.length() || 1e-3;
            m.position.copy(p.a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(up, d.divideScalar(l)); m.scale.set(p.r, l, p.r);
          }
        });
      } };
    },
  };

  /* ---------- đo kiểm (dùng trong test) ---------- */
  const solids = (id, J) => { const c = cfg[id]; return c && c.px ? c.px(J).filter(p => p.solid) : []; };
  window.MFT3D_PULL = {
    ids: Object.keys(cfg),
    /* các khớp chính ở pha k (mảng số) để test hướng A→B và NaN */
    at(id, k) {
      const c = cfg[id], J = (pose[c.pose] || H.POSE[c.pose])(k), a = v => v ? [v.x, v.y, v.z] : null;
      const g = J.grip || (J.db && J.db.map(d => d.c)) || J.wr;
      return { pc: a(J.pc), head: a(J.head), sh: J.sh.map(a), el: J.el.map(a), wr: J.wr.map(a), kn: J.kn.map(a), an: J.an.map(a), grip: g.map(a), barY: c.barY || 0 };
    },
    /* chân: lệch IK cổ chân so với đích, độ cao cổ chân trên sàn/bệ, đỉnh bàn chân thấp nhất */
    feet(id) {
      const c = cfg[id], f = pose[c.pose] || H.POSE[c.pose]; let ik = 0, lo = 1e9, hi = -1e9, plat = 0;
      for (let i = 0; i <= 20; i++) {
        const J = f(i / 20); plat = J.plat || 0;
        if (J.antgt) J.antgt.forEach((t, s) => { ik = Math.max(ik, t.distanceTo(J.an[s])); });
        J.an.forEach(a => { lo = Math.min(lo, a.y - ANK - plat); hi = Math.max(hi, a.y - ANK - plat); });
      }
      return { ik: +ik.toFixed(3), lo: +lo.toFixed(3), hi: +hi.toFixed(3), plat };
    },
    /* độ lún sâu nhất (đv) của đỉnh da/quần vào khối dụng cụ đặc qua 21 pha; cần mô hình giải phẫu đã tải */
    pen(id) {
      const A = window.MFT && window.MFT.fig3d, d = A && A._d && A._d(); if (!d) return null;
      const c = cfg[id], f = pose[c.pose]; if (!f || !c.px) return { pen: 0 };
      const sh = d.layers.shorts, end = sh ? sh.v0 + sh.nv : d.layers.skin.v0 + d.layers.skin.nv;
      const o = [0, 0, 0]; let worst = 0, wf = -1, wb = -1;
      for (let i = 0; i <= 20; i++) {
        const J = f(i / 20), mats = A._pose(id, i / 20), S = solids(id, J);
        if (!S.length) continue;
        for (let v = 0; v < end; v += 2) {
          A._skin(v, mats, o);
          S.forEach((p, b) => {
            let dep;
            if (p.t === 'box') {
              const q = V(o[0] - p.c.x, o[1] - p.c.y, o[2] - p.c.z);
              dep = Math.min(...p.ax.map((a, j) => p.s[j] / 2 - Math.abs(q.dot(a))));
            } else {
              const ab = p.b.clone().sub(p.a), L = ab.length(), dd = ab.clone().divideScalar(L), q = V(o[0], o[1], o[2]).sub(p.a), t = q.dot(dd);
              dep = Math.min(t, L - t, p.r - q.addScaledVector(dd, -t).length());
            }
            if (dep > worst) { worst = dep; wf = i; wb = b; }
          });
        }
      }
      return { pen: +worst.toFixed(3), phase: wf, part: wb };
    },
  };

  return { pose, cfg, eq };
});
