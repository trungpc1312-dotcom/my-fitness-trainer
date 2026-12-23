/* J2: hình 3D cho Vai a, c, d, e, f và Lưng a–f (nạp sau js/pose3d/eq.js, trước js/fig3d.js).
   Toạ độ như js/fig3d.js: Y lên, Z hướng mặt người, X bên trái người tập; đơn vị khung xương (1 m ≈ 82).
   Dụng cụ riêng vẽ bằng 'px': cfg.px(J) trả danh sách khối/đoạn (vẽ lại mỗi khung, số lượng cố định).
   Khối có `solid` được dùng để đo người không xuyên máy/ghế (MFT3D_PULL.pen). */
(window.MFT3D_Q = window.MFT3D_Q || []).push(H => {
  const { V, P, N, lerpV, rad, torso, body, armsIK, LEN, BODY, HAND, ANK } = H;
  const HOLD = H.HOLD || { palm: 1.6 };
  const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
  const SD = [1, -1];
  const HO = 9.2; /* khớp hông → mặt ghế khi ngồi (mông người có da) */
  const SINK = 1.2; /* đùi, mông dày hơn sau khi đắp khối (M1): mặt ghế thấp xuống bấy nhiêu, người và máy giữ nguyên */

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
  /* ---------- tay cầm (dùng chung với legs.js qua H.armH) ----------
     fig3d.js nâng đai vai theo góc cánh tay (nhịp vai) rồi giải lại khuỷu, nên tư thế phải tính từ KHỚP VAI THẬT (đã nâng):
     nhờ vậy góc khuỷu khai báo ở đây đúng bằng góc khuỷu trên hình. J.sh được ghi lại theo vai thật.
     J.hold[i] = { c, ax, r }: tâm tay cầm nằm trước mặt da lòng bàn tay đúng một bán kính; dụng cụ phải vẽ trùng c/ax/r. */
  const proj = (v, n) => v.clone().addScaledVector(n, -v.dot(n)).normalize();
  const SCJ = { u: 42.8, lf: .75, fw: 4.2 }; /* khớp ức-đòn so với tâm hông (đo trên mô hình) */
  function realSh(J, i, ua) {
    const s = i ? -1 : 1, C = J.ch || J, ev = Math.acos(Math.max(-1, Math.min(1, -ua.dot(C.u))));
    const c = P(C.pc, C.u, SCJ.u, J.lf, SCJ.lf * s, C.fw, SCJ.fw), b = P(C.pc, C.u, BODY.sh.u, J.lf, BODY.sh.lf * s);
    return b.sub(c).applyAxisAngle(C.fw, Math.max(0, ev - rad(30)) * .25 * s).add(c);
  }
  const arms = J => { J.el = []; J.wr = []; J.palm = []; J.hold = []; J.herr = 0; };
  const faOf = (J, i) => N(J.wr[i].clone().sub(J.el[i]));
  const across = (fa, pp) => fa.clone().cross(pp); /* cán nằm ngang lòng bàn tay */
  function setHold(J, i, r, ax) {
    const fa = faOf(J, i), pp = proj(J.palm[i], fa);
    J.hold[i] = { c: P(J.wr[i], fa, HAND.len, pp, HOLD.palm + r), ax: N(typeof ax === 'function' ? ax(fa, pp) : ax ? ax.clone() : across(fa, pp)), r };
  }
  /* tay theo góc (FK): ua, fa = hướng cánh tay, cẳng tay; r = bán kính tay cầm (bỏ trống: không cầm gì) */
  function armFK(J, i, ua, fa, palm, r, ax) {
    ua = N(ua); fa = N(fa); J.sh[i] = realSh(J, i, ua); J.el[i] = P(J.sh[i], ua, LEN.ua); J.wr[i] = P(J.el[i], fa, LEN.fa); J.palm[i] = N(palm);
    if (r) setHold(J, i, r, ax);
  }
  /* tay tới chỗ cầm (IK): c = tâm tay cầm; up = hướng cẳng tay ban đầu; pole = hướng khuỷu */
  function armIK(J, i, c, up, pole, palm, r, ax) {
    const el = J.el, wr = J.wr, he = J.herr || 0, off = HOLD.palm + r; J.palm[i] = N(palm);
    const at = []; at[i] = P(c, N(up), -HAND.len, J.palm[i], -off); const pl = []; pl[i] = pole;
    for (let it = 0; it < 120; it++) {
      armsIK(J, at, pl);
      const sh = realSh(J, i, N(J.el[i].clone().sub(J.sh[i]))), fa = N(J.wr[i].clone().sub(J.el[i])), w = P(c, fa, -HAND.len, proj(J.palm[i], fa), -off);
      const d = Math.max(sh.distanceTo(J.sh[i]), w.distanceTo(at[i])); if (d < 2e-4) break;
      const g = it < 20 ? .7 : .3; J.sh[i].lerp(sh, g); at[i].lerp(w, g); /* giảm dần để không dao động khi tay gần thẳng */
    }
    armsIK(J, at, pl); el[i] = J.el[i]; wr[i] = J.wr[i]; J.el = el; J.wr = wr; J.herr = Math.max(he, J.herr);
    J.hold[i] = { c: c.clone(), ax: N(typeof ax === 'function' ? ax(faOf(J, i), proj(J.palm[i], faOf(J, i))) : ax ? ax.clone() : across(faOf(J, i), proj(J.palm[i], faOf(J, i)))), r };
  }
  /* góc gập khuỷu (độ, 0 = thẳng) */
  const bend = (J, i) => N(J.el[i].clone().sub(J.sh[i])).angleTo(faOf(J, i)) * 180 / Math.PI;
  /* tìm x trong [lo, hi] để f(x) = 0 (f tăng) */
  const solve = (f, lo, hi) => { for (let it = 0; it < 14; it++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; } return (lo + hi) / 2; };
  /* J.grip / J.db theo J.hold (đầu dây, tạ đơn vẽ trùng tay cầm) */
  const gripsOf = J => { J.grip = J.hold.map(h => h.c); };
  const dbsOf = J => { J.db = J.hold.map(h => ({ c: h.c, ax: h.ax })); };
  /* tay cầm chữ D: cán trong lòng bàn tay, hai má chụm về đỉnh hướng ròng rọc; hw = nửa cán */
  const dApex = (h, pul, len = 13) => P(h.c, proj(pul.clone().sub(h.c), h.ax), len);
  const dHandle = (h, apex, hw = 6.5) => [1, -1].map(s => P(h.c, h.ax, hw * s)).flatMap(e => { const m = P(e, N(apex.clone().sub(h.c)), 8); return [seg(e, m, .8), seg(m, apex, .8)]; })
    .concat(seg(P(h.c, h.ax, -hw), P(h.c, h.ax, hw), h.r));
  /* điểm biên của dụng cụ chính người tập đang chạm (tay cầm, tạ, ghế/đệm, đĩa thanh đòn) — để kiểm khung hình (cột cáp, khung xà cao không tính) */
  const boxPts = (c, ax, h) => [-1, 1].flatMap(a => [-1, 1].flatMap(b => [-1, 1].map(d => P(c, ax[0], a * h[0], ax[1], b * h[1], ax[2], d * h[2]))));
  const gearPts = J => [...(J.hold || []).filter(h => J.grip || J.db).flatMap(h => [P(h.c, h.ax, 6), P(h.c, h.ax, -6)]),
    ...(J.db || []).flatMap(h => { const e = N(h.ax), f = Math.abs(e.y) < .9 ? N(e.clone().cross(Y)) : X, g = e.clone().cross(f); return boxPts(h.c, [e, f, g], [11, 3.4, 3.4]); }),
    ...(J.bar ? boxPts(J.bar, [X, Y, Z], [58, 10.6, 10.6]) : []), ...(J.knot ? [J.knot] : [])];
  H.armH = { boxPts, gearPts, realSh, arms, faOf, across, proj, armFK, armIK, bend, solve, gripsOf, dbsOf, dApex };

  /* ---------- tư thế ---------- */
  const pose = {
    /* Vai a: đẩy vai tạ đơn ngồi, ghế tựa ~80° (ngả 10°) */
    sp(k) {
      const { u, fw } = torso(-SPB);
      const J = mk(V(0, 34 + HO, 0), u, fw, legs([V(16, ANK, 38), V(-16, ANK, 38)], [N(V(.3, .4, 1)), N(V(-.3, .4, 1))], feetFw(.2)));
      /* đáy: tạ ngang tai, cẳng tay đứng, khuỷu chếch trước; đỉnh: hai tạ gần nhau trên đỉnh đầu, khuỷu còn chùng ~22° (không khoá) */
      const sh = J.sh.map(v => v.clone()), e = k;
      const put = (i, x, y, z, k) => { const s = SD[i]; armIK(J, i, V(sh[i].x + s * x, sh[i].y + y, sh[i].z + z), Y, N(V((.75 - .4 * k) * s, -1, .5 + .4 * k)), Z, 1.3, X); };
      if (TOP == null) { arms(J); TOP = solve(y => { put(0, 3, y, 9, 1); return 22 - bend(J, 0); }, 38, 58); J.sh = sh.map(v => v.clone()); }
      arms(J);
      SD.forEach((s, i) => put(i, 12.5 - 9.5 * e, 18.5 + (TOP - 18.5) * k, 8 + k, k));
      dbsOf(J);
      return J;
    },
    /* Vai c: nâng ngang cáp một tay (tay trái làm việc, máy bên phải người tập) */
    cl(k) {
      const { u, fw } = torso(3);
      const J = mk(V(0, 70.2, 0), u, fw, legs([V(10, ANK, 0), V(-10, ANK, 0)], [Z, Z], feetFw(.12)));
      arms(J);
      /* tay trái: chéo trước hông phải → ngang vai, chếch trước ~30° */
      const ua = N(lerpV(N(V(-.38, -1, .42)), N(V(1, -.08, .5)), k));
      const fa = N(lerpV(N(V(-.5, -1, .5)), N(V(1, -.1, .7)), k));
      armFK(J, 0, ua, fa, lerpV(V(0, -.2, -1), V(0, -1, -.05), k), 1.4);
      /* tay phải nắm thanh đứng trên cột máy, ngón cái hướng lên */
      armIK(J, 1, V(CL.x, 101, 6), N(V(-1, .1, 0)), N(V(-.2, -1, -.6)), V(0, 0, 1), 1.2, Y);
      gripsOf(J); J.grip[2] = dApex(J.hold[0], V(-37.5, 8, 6));
      return J;
    },
    /* Vai d: bay ngược máy, ngực áp đệm, tay quét ra tới ngang thân */
    rd(k) {
      const { u, fw } = torso(6);
      const J = mk(V(0, 36 + HO, 0), u, fw, legs([V(19, ANK, 30), V(-19, ANK, 30)], [N(V(.5, .4, 1)), N(V(-.5, .4, 1))], feetFw(.3)));
      arms(J);
      const th = rad(16 + 72 * k);
      SD.forEach((s, i) => {
        const ua = N(V(s * Math.sin(th), -.16, Math.cos(th))), fa = N(V(s * Math.sin(th - rad(16)), -.1, Math.cos(th - rad(16))));
        /* lòng bàn tay hướng vào nhau / ra trước, tay cầm đứng */
        armFK(J, i, ua, fa, V(-s * Math.cos(th - rad(16)), 0, Math.sin(th - rad(16))), 1.3, Y);
      });
      gripsOf(J);
      return J;
    },
    /* Vai e: face pull, ròng rọc ngang mặt, dây thừng */
    fp(k) {
      const { u, fw } = torso(0);
      const J = mk(V(0, 70.2, 0), u, fw, legs([V(11, ANK, 4), V(-11, ANK, -6)], [Z, Z], feetFw(.12)));
      const g = SD.map(s => lerpV(V(s * 5.5, 113, 44), V(s * 21, 130, 6), k));
      arms(J);
      /* nắm hai đầu dây thừng: dây vào từ phía ngón út, ngón cái hướng lên rồi quay về phía mặt khi xoay tay ra */
      SD.forEach((s, i) => armIK(J, i, g[i], lerpV(V(0, .25, 1), V(-.15 * s, 1, .25), k), N(lerpV(V(.6 * s, -1, -.2), V(s, -.5, -.3), k)),
        V(-s, 0, -.15 * k), 1.2, (fa, pp) => proj(lerpV(V(.1 * s, 1, -.45), V(.35 * s, .15, -1), k), pp)));
      gripsOf(J);
      J.knot = lerpV(V(0, 113, 54), V(0, 127, 27), k);
      return J;
    },
    /* Vai f: nâng ngang tạ đơn (form như Vai b), tay ôm cán tạ */
    lr(k) {
      const { u, fw } = torso(12);
      const J = mk(V(0, 70.2, -2.5), u, fw, legs([V(10, ANK, 0), V(-10, ANK, 0)], [Z, Z], feetFw(.12)));
      arms(J);
      SD.forEach((s, i) => armFK(J, i, lerpV(N(V(.22 * s, -1, .18)), N(V(s, -.1, .36)), k), lerpV(N(V(.12 * s, -1, .32)), N(V(s, -.16, .5)), k),
        P(V(), J.lf, -s * (1 - k), Y, -k - .05), 1.3, (fa, pp) => across(fa, pp)));
      dbsOf(J);
      return J;
    },
    /* Lưng a: hít xà tay rộng (treo, chân rời sàn) */
    pu(k) {
      const by = BAR_Y, lean = -17 - 1 * k, { u, fw } = torso(lean);
      const at = (y, z) => {
        const S = V(0, y, z), pc = P(S, u, -40.9), kb = SD.map(s => P(pc, X, s * 6, Y, -58, Z, -14));
        const J = mk(pc, u, fw, legs(kb, [N(V(.1, -.2, 1)), N(V(-.1, -.2, 1))], [N(V(.08, -.6, 1)), N(V(-.08, -.6, 1))]));
        arms(J);
        SD.forEach((s, i) => armIK(J, i, V(s * 32, by, 0), Y, N(V((.4 + .6 * k) * s, -1, .9 - .8 * k)), Z, 1.6, X));
        return J;
      };
      /* A: treo gần thẳng tay (khuỷu ~16°); B: cằm qua xà */
      if (PUL == null) { const u0 = torso(-17); PUL = solve(y => { const S = V(0, y, -6), pc = P(S, u0.u, -40.9), J = body({ pc, u: u0.u, fw: u0.fw }, legs([V(6, pc.y - 58, -14), V(-6, pc.y - 58, -14)], [Z, Z])); arms(J); armIK(J, 0, V(32, by, 0), Y, N(V(.4, -1, .9)), Z, 1.6, X); return bend(J, 0) - 16; }, by - 52, by - 34); }
      const J = at(PUL + (by - 13 - PUL) * k, -6 - 6 * k);
      J.hang = true; gripsOf(J);
      return J;
    },
    /* Lưng b: gập người kéo tạ đòn, gập hông 45°, thanh về bụng dưới */
    br(k) {
      const { u, fw } = torso(47);
      const pc = V(0, 62, -15);
      const J = mk(pc, u, fw, legs([V(12, ANK, 0), V(-12, ANK, 0)], [N(V(.25, 0, 1)), N(V(-.25, 0, 1))], feetFw(.15)));
      const shm = P(pc, u, 40.9);
      const bar = lerpV(V(0, shm.y - 45.9, shm.z + 2), P(pc, u, 13.5, fw, 12.2), k);
      arms(J);
      SD.forEach((s, i) => armIK(J, i, P(bar, X, 20 * s), V(0, -1, 0), N(lerpV(V(.2 * s, .8, -.5), V(.08 * s, 1, -.5), k)), V(0, .15, -1), 1.25, X));
      gripsOf(J); J.bar = bar; J.headFollow = true; J.chin = rad(-14); /* cổ nối dài lưng, mắt nhìn sàn phía trước */
      return J;
    },
    /* Lưng c: kéo xô tay cầm chữ V, ngồi, gối dưới đệm, ngả 12° */
    lp(k) {
      const { u, fw } = torso(-13);
      const pc = V(0, 36 + HO, 0);
      const J = mk(pc, u, fw, legs([V(13, ANK, 37), V(-13, ANK, 37)], [N(V(.2, .5, 1)), N(V(-.2, .5, 1))], feetFw(.15)));
      const top = V(0, J.sh[0].y + 40.5, 20), low = P(pc, u, 33.5, fw, 15);
      const c = lerpV(top, low, k);
      arms(J);
      /* tay cầm chữ V: hai cán gần song song, lòng bàn tay hướng vào nhau; cán nghiêng nửa theo cẳng tay để cổ tay thẳng */
      SD.forEach((s, i) => armIK(J, i, P(c, X, s * 5.8), V(0, 1, .12 * k), N(lerpV(V(.3 * s, 0, 1), V(.35 * s, -1, -.3), k)), V(-s, 0, 0), 1.2, VAX));
      vAxis(J, Y); gripsOf(J); J.vh = c;
      return J;
    },
    /* Lưng d: kéo cáp ngồi, chân trên bệ, thân thẳng */
    sr(k) {
      const { u, fw } = torso(3 - 3 * k);
      const pc = V(0, SR.seat + HO, 0);
      const J = mk(pc, u, fw, legs([V(11, SR.plat + ANK, 58), V(-11, SR.plat + ANK, 58)], [N(V(.25, 1, .5)), N(V(-.25, 1, .5))], feetFw(.1)), SR.plat);
      const shm = P(pc, u, 40.9);
      const c = lerpV(V(0, shm.y - 8, shm.z + 45.6), P(pc, u, 17, fw, 16.5), k);
      arms(J);
      SD.forEach((s, i) => armIK(J, i, P(c, X, s * 5.8), Z, N(lerpV(V(.6 * s, -1, 0), V(.45 * s, -.3, -1), k)), V(-s, 0, 0), 1.2, VAX));
      vAxis(J, Z); gripsOf(J); J.vh = c;
      return J;
    },
    /* Lưng e: kéo cáp thẳng tay, ròng rọc cao, thanh thẳng */
    sa(k) {
      const { u, fw } = torso(22);
      const J = mk(V(0, 68.5, -7), u, fw, legs([V(12, ANK, 0), V(-12, ANK, 0)], [N(V(.25, 0, 1)), N(V(-.25, 0, 1))], feetFw(.14)));
      arms(J);
      const e = rad(lerpV(V(20), V(-74), k).x), b = rad(14);
      const d = V(0, Math.sin(e), Math.cos(e)), n = V(0, Math.cos(e), -Math.sin(e));
      SD.forEach((s, i) => {
        const ua = N(P(d, X, .1 * s)), fa = N(P(V(), d, Math.cos(b), n, Math.sin(b), X, .04 * s));
        armFK(J, i, ua, fa, n.clone().negate(), 1.25, X);
      });
      gripsOf(J);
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
      const lf = J.lf, at = [P(pc, u, 27, fw, 13, lf, -2.5), P(pc, u, 21.8, fw, 16.6, lf, 2.5)], po = [N(P(V(), u, -1, fw, .1, lf, .9)), N(P(V(), u, -1, fw, .1, lf, -.9))];
      for (let it = 0; it < 12; it++) { armsIK(J, at, po); SD.forEach((s, i) => { J.sh[i] = realSh(J, i, N(J.el[i].clone().sub(J.sh[i]))); }); }
      armsIK(J, at, po);
      return J;
    },
  };
  /* cán tay cầm chữ V: trục nằm trong mặt phẳng dọc YZ, giữa "vuông góc cẳng tay" và "vuông góc cáp" */
  const VAX = (fa, pp) => across(fa, pp);
  function vAxis(J, cab) {
    const m = N(J.hold[0].ax.clone().sub(J.hold[1].ax)); m.x = 0; /* hai tay đối xứng: across đổi dấu */
    const q = proj(m, cab); const a = N(N(m).lerp(q, .35)); J.hold.forEach(h => { h.ax = a.clone(); }); J.vax = a;
  }
  let TOP = null, PUL = null; /* độ cao tay ở đỉnh / vai ở đáy, giải một lần */
  const CL = { x: -31 };
  const BAR_Y = 186, SPB = 10;
  const SR = { seat: 33, plat: 22 };
  const RC = { pad: 45, plat: 16, leg: N(V(0, Math.cos(rad(44)), Math.sin(rad(44)))) };
  RC.lf = N(V(0, -Math.sin(rad(44)), Math.cos(rad(44)))); /* mặt trước chân (hướng gối) */

  /* tay cầm chữ V: hai cán (trùng J.hold) + hai má chụm về đỉnh nối cáp */
  const vDir = (J, cab) => proj(cab, J.vax);
  const vTop = (J, cab) => P(J.vh, vDir(J, cab), 15);
  const vHandle = (J, cab) => { const t = vTop(J, cab), s = J.vax.dot(cab.y ? Z : Y) > 0 ? 1 : -1; /* má ở đầu cán phía xa người (ngón cái) */
    return J.hold.flatMap(h => { const e = P(h.c, J.vax, 5.5 * s), f = P(h.c, J.vax, -5.5 * s); return [seg(e, f, h.r), seg(e, t, 1)]; }); };
  /* ---------- dụng cụ riêng ---------- */
  const PX = {
    /* ghế đẩy vai: đệm ngồi + tựa lưng ngả 10° + chân ghế */
    sp() {
      const t = 34 - SINK, bk = torso(-SPB), bc = P(V(0, 34, 0), bk.u, 34, bk.fw, -12.5);
      return [
        box(V(0, t - 3, 6), [34, 6, 34], { m: 'pad', solid: 1 }),
        box(bc, [32, 56, 6], { m: 'pad', rx: -SPB, solid: 1 }),
        box(V(0, (t - 6) / 2, 6), [6, t - 6, 6], { solid: 1 }),
        box(V(0, 1.5, 6), [30, 3, 8]),
        seg(P(bc, bk.fw, -4, bk.u, -26), V(0, 2, -18), 2.2, 'eq', 1),
      ];
    },
    /* cột cáp một tay: tay nắm phụ để vịn */
    cl(J) {
      const x = CL.x, h = J.hold[0];
      return [seg(V(x, 94, 6), V(x, 108, 6), 1.2), seg(V(x, 94.5, 6), V(-35, 94.5, 6), 1), seg(V(x, 107.5, 6), V(-35, 107.5, 6), 1),
        ...dHandle(h, J.grip[2])];
    },
    /* máy bay ngược: ghế, đệm ngực, cột, hai cần xoay quanh trục đứng trên đầu */
    rd(J) {
      const t = 36 - SINK, pz = J.pc.z + 23;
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
        out.push(Object.assign(seg(P(g, Y, 6), top, 1.5, 'eq'), { main: 1 }), seg(top, V(J.sh[i].x, ty, J.sh[i].z), 1.8, 'eq'));
      });
      return out;
    },
    /* face pull: cột cáp trước mặt, dây từ ròng rọc tới nút dây, hai đầu dây tới hai tay */
    fp(J) {
      const z = 78, py = 114;
      return [
        box(V(0, 105, z + 6), [8, 210, 8], { m: 'rack' }), box(V(0, 1.5, z + 6), [34, 3, 34], { m: 'rack' }),
        seg(V(0, py, z), V(0, py, z + 6), 4, 'metal'),
        seg(V(0, py, z), J.knot, .4),
        /* mỗi nhánh dây: nút dây → cạnh nắm tay phía ngón út → xuyên qua nắm tay → cục chặn cuối dây */
        ...J.hold.flatMap(h => { const a = h.ax.dot(J.knot.clone().sub(h.c)) > 0 ? h.ax.clone().negate() : h.ax, e = P(h.c, a, -4.5);
          return [seg(J.knot, e, 1, 'plate'), seg(e, P(h.c, a, 5.5), h.r, 'plate'), seg(P(h.c, a, 5), P(h.c, a, 8), 2.1, 'plate')]; }),
      ];
    },
    /* hít xà: (dùng 'pullbar' chung) — không thêm */
    /* gập người kéo tạ đòn: không thêm (dùng 'bar') */
    /* máy kéo xô: ghế, đệm gối, cột sau lưng… ròng rọc trên cao, tay cầm chữ V */
    lp(J) {
      const t = 36 - SINK, py = 214, cz = J.pc.z + 64;
      const kz = J.kn[0].z - 6, ky = Math.max(J.kn[0].y, J.kn[1].y) + 7.6 + 4;
      return [
        box(V(0, t - 3, 6), [32, 6, 36], { m: 'pad', solid: 1 }),
        box(V(0, (t - 6) / 2, 6), [6, t - 6, 6], { solid: 1 }),
        box(V(0, 1.5, 6), [34, 3, 10]),
        seg(V(-20, ky, kz), V(20, ky, kz), 4, 'pad', 1),
        seg(V(0, ky, kz), V(0, ky, kz + 14), 1.6, 'eq'), seg(V(0, ky, kz + 14), V(0, t - 6, kz + 14), 1.6, 'eq'),
        box(V(0, 108, cz), [8, 216, 8], { m: 'rack' }), box(V(0, 1.5, cz), [36, 3, 40], { m: 'rack' }),
        seg(V(0, py, cz), V(0, py, 11), 2.5, 'eq'),
        seg(V(0, py - 3, 11), V(0, py + 3, 11), 4, 'metal'),
        seg(V(0, py - 3, 11), vTop(J, Y), .4), ...vHandle(J, Y),
      ];
    },
    /* kéo cáp ngồi: ghế dài thấp, bệ chân có tấm chắn, cột cáp phía trước, tay cầm chữ V */
    sr(J) {
      const t = SR.seat, pl = SR.plat, mz = 96;
      const py = 40;
      return [
        box(V(0, t - 3, 2), [30, 6, 36], { m: 'pad', solid: 1 }),
        box(V(0, (t - 6) / 2, 0), [8, t - 6, 8], { solid: 1 }),
        box(V(0, 4, 40), [10, 8, 100], { solid: 1 }),
        box(V(0, pl / 2, 63), [44, pl, 24], { solid: 1 }),
        box(V(0, pl + 9, 78.5), [44, 18, 3], { m: 'plate', solid: 1 }),
        box(V(0, 70, mz + 6), [10, 140, 10], { m: 'rack' }), box(V(0, 1.5, mz + 6), [40, 3, 34], { m: 'rack' }),
        box(V(0, 52, mz + 10), [22, 50, 6], { m: 'rack' }),
        seg(V(0, py - 3, mz), V(0, py + 3, mz), 4, 'metal'),
        seg(V(0, py, mz), vTop(J, Z), .4), ...vHandle(J, Z),
      ];
    },
    /* kéo cáp thẳng tay: cột cáp + thanh thẳng ngắn */
    sa(J) {
      const z = 82, py = 196, b = J.sbar, d = N(J.grip[0].clone().sub(J.grip[1]));
      return [
        box(V(0, 105, z + 6), [8, 210, 8], { m: 'rack' }), box(V(0, 1.5, z + 6), [34, 3, 34], { m: 'rack' }),
        seg(V(0, py, z), V(0, py, z + 6), 4, 'metal'),
        seg(V(0, py, z), b, .4),
        seg(P(b, d, -28), P(b, d, 28), 1.25),
      ];
    },
    /* ghế La Mã 45°: bệ chân, đệm gót, đệm hông, khung */
    be() {
      const pl = RC.plat, L = RC.leg, F = RC.lf;
      const pad = P(V(0, pl + ANK, 0), L, RC.pad, F, 14);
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
    'vai|a': { pose: 'sp', start: 's', side: 90, tgt: V(0, 66, 20), R: 90, eq: ['db', 'px'],
      roles: { fdelt: 1, sdelt: 1, tri: 2, traps: 2 }, shadow: [0, 10, 40, 40] },
    'vai|c': { pose: 'cl', start: 'f', side: 90, tgt: V(-1, 70, 7), R: 86, eq: ['cable', 'px'], cable: [{ at: [-37.5, 6], h: 8, hand: 2 }],
      roles: R3, shadow: [-8, 2, 44, 24] },
    'vai|d': { pose: 'rd', start: 'b', side: 90, front: [-75, 30], tgt: V(0, 56, 4), R: 85, eq: ['px'],
      roles: { rdelt: 1, traps: 2, infra: 2 }, shadow: [0, 10, 42, 40] },
    'vai|e': { pose: 'fp', start: 's', side: 90, front: [-66, 20], tgt: V(0, 70, 6), R: 86, eq: ['px'],
      roles: { rdelt: 1, infra: 1, traps: 2 }, shadow: [0, 0, 34, 22] },
    'vai|f': Object.assign({}, H.CFG['vai|b'], { pose: 'lr', tgt: V(0, 70, 8), R: 85, front: undefined }),
    'lung|a': { pose: 'pu', start: 'b', side: 90, tgt: V(0, 119, -10), R: 101, eq: ['pullbar'], barY: BAR_Y, barZ: 0,
      roles: { lats: 1, bi: 2, teres: 2, traps: 2, rdelt: 2 }, shadow: [0, -6, 30, 22] },
    'lung|b': { pose: 'br', start: 's', side: 90, tgt: V(0, 55, 0), R: 77, eq: ['bar'],
      roles: { lats: 1, traps: 1, rdelt: 2, bi: 2, lowb: 2 }, shadow: [0, 12, 36, 34] },
    'lung|c': { pose: 'lp', start: 's', side: 90, front: [-60, 12], tgt: V(0, 63, 28), R: 83, eq: ['px'],
      roles: { lats: 1, bi: 2, teres: 2 }, shadow: [0, 8, 40, 40] },
    'lung|d': { pose: 'sr', start: 's', side: 90, front: [-55, 12], tgt: V(0, 48, 39), R: 80, eq: ['px'],
      roles: { traps: 1, lats: 1, rdelt: 2, bi: 2 }, shadow: [0, 30, 44, 60] },
    'lung|e': { pose: 'sa', start: 's', side: 90, front: [-62, 20], tgt: V(0, 65, 25), R: 87, eq: ['px'],
      roles: { lats: 1, teres: 2 }, shadow: [0, 2, 34, 26] },
    'lung|f': { pose: 'be', start: 's', side: 90, front: [-50, 42], tgt: V(0, 50, 46), R: 89, eq: ['px'],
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
    J: (id, k) => (pose[cfg[id].pose] || H.POSE[cfg[id].pose])(k),
    /* các khớp chính ở pha k (mảng số) để test hướng A→B và NaN */
    at(id, k) {
      const c = cfg[id], J = (pose[c.pose] || H.POSE[c.pose])(k), a = v => v ? [v.x, v.y, v.z] : null;
      const g = J.grip || (J.db && J.db.map(d => d.c)) || J.wr;
      return { pc: a(J.pc), head: a(J.head), sh: J.sh.map(a), el: J.el.map(a), wr: J.wr.map(a), kn: J.kn.map(a), an: J.an.map(a), grip: g.map(a), barY: c.barY || 0 };
    },
    main: (id, k) => { const J = window.MFT3D_PULL.J(id, k), c = cfg[id];
      return [...gearPts(J), ...(c.px ? c.px(J).filter(p => p.solid || p.main).flatMap(p => p.t === 'box' ? boxPts(p.c, p.ax, p.s.map(v => v / 2)) : [p.a, p.b]) : [])].map(v => [v.x, v.y, v.z]); },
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
