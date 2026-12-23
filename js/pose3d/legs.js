/* J3: hình 3D cho Tay trước a–c, Chân b–f, Bụng a–e (script thường, nạp sau js/pose3d/eq.js, trước js/fig3d.js).
   Toạ độ như js/fig3d.js: Y lên, Z hướng mặt người khi đứng, X bên trái người tập; 1 đv ≈ 1,22 cm.
   Bàn chân: J.foot[i] = hướng mũi chân trên mặt sàn (fig3d hiện dùng), J.fdir[i]/J.fup[i] = hướng mũi chân và mu bàn chân
   thật (bàn chân nghiêng: đạp đùi, kiễng gót, quỳ, treo, plank) — fig3d dùng khi có móc bàn chân nghiêng.
   Dụng cụ riêng vẽ qua eq 'kit' (khối hộp/trụ khai báo theo tư thế); khối có hit:true là ghế/đệm/máy người không được lún vào. */
(window.MFT3D_Q = window.MFT3D_Q || []).push(H => {
  const { V, P, N, lerpV, rad, torso, body, LEN, BODY, HAND, ANK } = H;
  const { arms, faOf, across, proj, armFK, armIK, bend, solve, gripsOf, dbsOf, boxPts, gearPts } = H.armH; /* pull.js, nạp trước */
  const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
  const lerp = (a, b, k) => a + (b - a) * k;
  const rotX = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return V(v.x, v.y * c - v.z * s, v.y * s + v.z * c); };
  const rotY = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return V(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); };
  const MAT = 1.2; /* độ dày thảm tập */
  const ARM = LEN.ua + LEN.fa;

  /* xoay hướng d về phía f một góc a (rad); trả [hướng mới, hướng vuông góc mới] */
  const sw = (d, f, a) => [P(V(), d, Math.cos(a), f, Math.sin(a)), P(V(), f, Math.cos(a), d, -Math.sin(a))];
  const hipsOf = (pc, u, fw) => { const lf = N(u.clone().cross(fw)); return [P(pc, lf, BODY.hip), P(pc, lf, -BODY.hip)]; };
  /* chân theo góc: d0 = hướng đùi khi gập hông 0°, a0 = mặt trước đùi lúc đó; h = gập hông, f = gập gối */
  function legFK(hp, d0, a0, h, f) {
    a0 = N(a0.clone().addScaledVector(d0, -a0.dot(d0)));
    const [td, ta] = sw(d0, a0, h), [sd] = sw(td, ta.clone().negate(), f);
    const kn = P(hp, td, LEN.th);
    return { kn, an: P(kn, sd, LEN.sn), pole: ta };
  }
  const legErr = (J, tg) => Math.max(0, ...tg.map((t, i) => (t ? J.an[i].distanceTo(t) : 0)));
  /* mặt trước cẳng chân: ngược phía đùi gập vào; chân gần thẳng thì dùng ref */
  function shinFront(J, i, ref) {
    const s = N(J.an[i].clone().sub(J.kn[i])), q = J.hp[i].clone().sub(J.kn[i]); q.addScaledVector(s, -q.dot(s));
    const r = ref.clone().addScaledVector(s, -ref.dot(s)).normalize(), L = q.length();
    if (L < 1e-3) return r;
    const w = Math.min(1, L / 6); return r.multiplyScalar(1 - w).add(q.normalize().negate().multiplyScalar(w)).normalize();
  }
  /* bàn chân theo cẳng chân: p > 0 duỗi (mũi chân xuống), p < 0 gập mu */
  function footAt(J, i, p, ref) {
    const s = N(J.an[i].clone().sub(J.kn[i])), a = shinFront(J, i, ref || J.fw);
    const up0 = s.clone().negate(), ax = N(up0.clone().cross(a));
    const fd = a.clone().applyAxisAngle(ax, p), up = up0.applyAxisAngle(ax, p);
    J.fdir = J.fdir || []; J.fup = J.fup || [];
    J.fdir[i] = fd; J.fup[i] = up;
    /* gợi ý nằm ngang cho fig3d (bàn chân phẳng): mũi chân, không được thì ngược mu chân, không được thì hướng mặt */
    let hz = V(fd.x, 0, fd.z); if (hz.lengthSq() < .04) hz = V(-up.x, 0, -up.z); if (hz.lengthSq() < .04) hz = V(J.fw.x, 0, J.fw.z); if (hz.lengthSq() < 1e-4) hz = Z.clone();
    J.foot[i] = hz.normalize();
  }
  /* điểm gan bàn chân (đo từ khớp cổ chân của mô hình): ụ ngón cái và gót */
  const ball = (J, i) => P(J.an[i], J.fdir[i], 8.1, J.fup[i], -(ANK - 1.6));
  const toeTip = (J, i) => P(J.an[i], J.fdir[i], 13.5, J.fup[i], -3.2);
  const S2 = [1, -1];
  /* bàn tay không cầm gì: "tay cầm" ảo (không vẽ) để ngón khép tự nhiên quanh khoảng trống bán kính r */
  const openHand = (J, i, r) => { const fa = faOf(J, i), pp = proj(J.palm[i], fa); J.hold[i] = { c: P(J.wr[i], fa, HAND.len, pp, 1.6 + r), ax: N(across(fa, pp)), r }; };
  /* tư thế đứng chung */
  function stand(lean, pc, an, foot) {
    const { u, fw } = torso(lean);
    return body({ pc, u, fw }, { an, pole: an.map(a => N(V(Math.sign(a.x) * .2, 0, 1))), foot });
  }
  const FEET = [N(V(.12, 0, 1)), N(V(-.12, 0, 1))];

  /* ---------- máy / ghế (số đo dùng chung giữa tư thế và hình vẽ) ---------- */
  const INC = { lean: -35, seat: 36, hip: 11 };          /* ghế dốc 55°: thân ngả 35°, mặt ghế ngồi cao 36 */
  INC.pc = V(0, INC.seat + INC.hip, 0);
  const LP = { lean: -60, pc: V(0, 37.5, 0), D: N(V(0, 1, 1)), U: N(V(0, 1, -1)), seat: 26.5, plate: rad(28) }; /* máy đạp đùi 45°: lưng ngả, tựa lưng 30° so với sàn */
  const LE = { lean: -10, seat: 44, hip: 9.4 };  /* máy đá đùi */
  LE.pc = V(0, LE.seat + LE.hip, 0);
  const CC = { col: [0, 80], h: 192 };                      /* gập bụng cáp quỳ: cột cáp trước mặt */
  const BAR = { y: 205, z: 0, x: 22 };                      /* xà đơn */
  const WC = { col: [62, 4], h: 186 };                      /* gập xoay cáp: cột cáp bên trái người tập */
  const LC = { col: [10, 44], h: 7, hold: [0, 104, 37] };   /* móc đùi cáp: cột cáp trước mặt, ròng rọc thấp */

  let HANG = null; /* độ cao vai khi treo, giải một lần */
  const pose = {
    /* Tay trước a: cuốn tạ đơn ghế dốc — lưng áp ghế 55°, cánh tay buông thẳng đứng sau thân, khuỷu đứng yên, cuốn ngửa tay */
    curlInc(k) {
      const { u, fw } = torso(INC.lean), an = [V(15, ANK, 42), V(-15, ANK, 42)];
      const J = body({ pc: INC.pc.clone(), u, fw }, { an, pole: [N(V(.3, .3, 1)), N(V(-.3, .3, 1))], foot: FEET });
      arms(J);
      const th = rad(lerp(4, 128, k));
      S2.forEach((s, i) => armFK(J, i, V(.19 * s, -1, -.01), V(.12 * s * Math.cos(th), -Math.cos(th), Math.sin(th)), V(0, Math.sin(th), Math.cos(th)), 1.3));
      dbsOf(J);
      return J;
    },
    /* Tay trước b: cuốn búa — đứng thẳng, lòng bàn tay hướng vào nhau suốt bài, khuỷu sát sườn */
    hammer(k) {
      const J = stand(2, V(0, 70.2, -1), [V(10, ANK, 0), V(-10, ANK, 0)], FEET);
      arms(J);
      const th = rad(lerp(6, 136, k));
      S2.forEach((s, i) => armFK(J, i, V(.17 * s, -1, .03), V(.17 * s * Math.cos(th), -Math.cos(th), Math.sin(th)), V(-s, 0, 0), 1.3));
      dbsOf(J);
      return J;
    },
    /* Tay trước c: cuốn cáp úp tay — ròng rọc thấp trước mặt, thanh thẳng, cầm úp rộng bằng vai */
    revCurl(k) {
      const J = stand(2, V(0, 70.2, -1), [V(10, ANK, 0), V(-10, ANK, 0)], FEET);
      arms(J);
      const th = rad(lerp(20, 124, k));
      S2.forEach((s, i) => armFK(J, i, V(.06 * s, -1, .06), V(.05 * s * Math.cos(th), -Math.cos(th), Math.sin(th)), V(0, -Math.sin(th), -Math.cos(th)), 1.2, X));
      gripsOf(J);
      J.sbar = J.grip[0].clone().add(J.grip[1]).multiplyScalar(.5);
      return J;
    },
    /* Chân b: RDL tạ đơn — gối chùng nhẹ, đẩy hông ra sau, lưng phẳng, tạ đi thẳng đứng sát chân xuống giữa ống chân */
    rdl(k) {
      const lean = lerp(3, 82, k), { u, fw } = torso(lean);
      /* hông đi trên cung giữ khoảng hông–cổ chân gần như không đổi (gối chùng ~20°, giữ góc) */
      const dz = lerp(-1.5, -23, k), dd = lerp(64.6, 63.4, k), an = [V(10, ANK, 0), V(-10, ANK, 0)];
      const pc = V(0, ANK + Math.sqrt(dd * dd - 3.3 * 3.3 - dz * dz), dz);
      const J = body({ pc, u, fw }, { an, pole: [N(V(.25, 0, 1)), N(V(-.25, 0, 1))], foot: FEET });
      J.headFollow = true; /* cổ thẳng hàng lưng */
      arms(J);
      /* tay buông gần thẳng (khuỷu ~14°); tạ trượt sát mặt trước đùi/ống chân: z = mặt trước chân ở độ cao đó + bán kính đĩa tạ */
      const legZ = y => { const kn = J.kn[0], [a, b, ra, rb] = y > kn.y ? [J.hp[0], kn, 7.1, 6] : [kn, J.an[0], 6, -3], t = Math.max(0, Math.min(1, (a.y - y) / (a.y - b.y))); return a.z + (b.z - a.z) * t + ra + (rb - ra) * t; };
      S2.forEach((s, i) => {
        const put = y => { J.herr = 0; armIK(J, i, V(13 * s, y, legZ(y) + 4.6 + .7), V(0, -1, 0), N(V(.5 * s, 0, -1)), V(0, 0, -1), 1.3, X); };
        put(solve(y => { put(y); return bend(J, i) - 14; }, J.sh[i].y - 50, J.sh[i].y - 40));
      });
      dbsOf(J);
      return J;
    },
    /* Chân c: đạp đùi 45° — A gối về phía ngực, B gần thẳng; bàn chân áp bàn đạp, bàn đạp chạy theo ray 45° */
    legPress(k) {
      const { u, fw } = torso(LP.lean), pc = LP.pc.clone(), hp = hipsOf(pc, u, fw);
      /* A: gối về sát ngực (gập ~98°, thân–đùi ~55°), hông không rời đệm; bàn chân rộng bằng vai */
      const fkA = hp.map((h, i) => legFK(h, N(V(.1 * (i ? -1 : 1), 0, 1)), Y, rad(95), rad(98)));
      const anA = fkA.map(f => f.an);
      /* đẩy dọc ray tới khi hông–cổ chân dài 65 (gối còn chùng ~20°, không khoá) */
      const dist = s => anA[0].clone().addScaledVector(LP.D, s).distanceTo(hp[0]);
      let lo = 0, hi = 60; for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2; if (dist(m) < 65.2) lo = m; else hi = m; }
      const s = lo * k, an = anA.map(a => P(a, LP.D, s));
      const J = body({ pc, u, fw }, { an, pole: fkA.map(f => f.pole), foot: FEET });
      J.ferr = legErr(J, an);
      /* bàn đạp dựng hơn ray 17° (như máy thật) để cổ chân không gập quá ở đáy và không duỗi quá ở đỉnh */
      const n = V(0, Math.sin(LP.plate), Math.cos(LP.plate)), up = V(0, Math.cos(LP.plate), -Math.sin(LP.plate));
      [0, 1].forEach(i => { J.fdir = J.fdir || []; J.fup = J.fup || []; J.fup[i] = n.clone().negate(); J.fdir[i] = up.clone(); J.foot[i] = Z.clone().negate(); });
      const m = V(0, J.an[0].y, J.an[0].z);
      J.lp = { sig: +(anA[0].dot(LP.D) + s + ANK).toFixed(3), c: P(m, n, ANK + 1.5, up, 4), n, up };
      lpHands(J);
      return J;
    },
    /* Chân f: kiễng gót trên máy đạp đùi — gối gần thẳng cố định, ụ ngón chân ở mép dưới bàn đạp, gót hạ sâu rồi kiễng hết cỡ */
    calfPress(k) {
      const { u, fw } = torso(LP.lean), pc = LP.pc.clone(), hp = hipsOf(pc, u, fw);
      const fk = hp.map((h, i) => legFK(h, N(V(.12 * (i ? -1 : 1), 0, 1)), Y, rad(46), rad(10)));
      const an = fk.map(f => f.an);
      const J = body({ pc, u, fw }, { an, pole: fk.map(f => f.pole), foot: FEET });
      J.ferr = legErr(J, an);
      /* góc bàn chân so với cẳng chân: A gập mu 15° (gót hạ), B duỗi 32° */
      const p = rad(lerp(-15, 32, k));
      [0, 1].forEach(i => footAt(J, i, p, LP.U));
      /* bàn đạp tựa vào điểm gan chân xa nhất theo ray (ụ ngón cái hoặc đầu ngón khi duỗi hết) */
      const b = ball(J, 0), sig = Math.max(b.dot(LP.D) + .5, toeTip(J, 0).dot(LP.D) + 1.2);
      J.lp = { sig: +sig.toFixed(3), c: P(V(), LP.D, sig + 1.5, LP.U, b.dot(LP.U) + 21), n: LP.D, up: LP.U };
      lpHands(J);
      return J;
    },
    /* Chân d: móc đùi cáp đứng — mặt vào máy, tay vịn, chân trái đeo đai cổ chân; đùi yên, gót móc về mông */
    legCurl(k) {
      const { u, fw } = torso(14), pc = V(1.5, 69.4, -3), hp = hipsOf(pc, u, fw);
      const fk = legFK(hp[0], N(V(.04, -1, .02)), Z, 0, rad(lerp(36, 108, k)));
      const an = [fk.an, V(-10, ANK, 0)];
      const J = body({ pc, u, fw }, { an, pole: [Z, N(V(-.2, 0, 1))], foot: FEET });
      J.ferr = Math.max(legErr(J, an), Math.abs(J.an[1].y - ANK));
      footAt(J, 0, rad(lerp(-28, 0, k)), Z);
      arms(J);
      S2.forEach((s, i) => armIK(J, i, V(LC.hold[0] + 13 * s, LC.hold[1], LC.hold[2]), Z, N(V(.35 * s, -1, 0)), V(0, -1, 0), 1.4, X));
      gripsOf(J);
      return J;
    },
    /* Chân e: đá đùi máy — gối thẳng trục máy, đệm trên cổ chân, tay nắm tay cầm ghế; đá thẳng rồi hạ chậm */
    legExt(k) {
      const { u, fw } = torso(LE.lean), pc = LE.pc.clone(), hp = hipsOf(pc, u, fw);
      const f = rad(lerp(96, 6, k));
      const fk = hp.map((h, i) => legFK(h, N(V(.03 * (i ? -1 : 1), -.02, 1)), Y, 0, f));
      const an = fk.map(x => x.an);
      const J = body({ pc, u, fw }, { an, pole: fk.map(x => x.pole), foot: FEET });
      J.ferr = legErr(J, an);
      [0, 1].forEach(i => footAt(J, i, rad(-5), Z));
      arms(J);
      S2.forEach((s, i) => armIK(J, i, V(21 * s, LE.seat + 6, -4), V(0, -1, 0), N(V(.5 * s, 0, -1)), V(-s, -.3, 0), 1.4, Z));
      gripsOf(J);
      /* trục máy ngang khớp gối; đệm con lăn trên mặt trước cổ chân */
      const kn = J.kn[0], s = N(J.an[0].clone().sub(kn)), fr = N(rotX(s, -Math.PI / 2));
      J.le = { piv: V(0, kn.y, kn.z), pad: P(V(0, J.an[0].y, J.an[0].z), s, -4.5, fr, 8.2), s };
      return J;
    },
    /* Bụng a: bọ chết — nằm ngửa trên thảm; A tay thẳng lên trần, hông và gối 90°; B tay phải + chân trái duỗi ra sát sàn */
    deadBug(k) {
      const { u, fw } = torso(0, true), pc = V(0, MAT + BODY.back + .3, 0), hp = hipsOf(pc, u, fw);
      const fk = [legFK(hp[0], u.clone().negate(), fw, rad(lerp(90, 12, k)), rad(lerp(90, 7, k))), legFK(hp[1], u.clone().negate(), fw, rad(90), rad(90))];
      const an = fk.map(f => f.an);
      const J = body({ pc, u, fw, hfw: -1.3 }, { an, pole: fk.map(f => f.pole), foot: FEET });
      J.ferr = legErr(J, an);
      [0, 1].forEach(i => footAt(J, i, rad(8), fw));
      arms(J);
      S2.forEach((s, i) => {
        const a = i === 1 ? rad(lerp(80, 145, k)) : rad(80);
        const [ua] = sw(u.clone().negate(), fw, a), d = N(P(ua, J.lf, 0.3 * s));
        armFK(J, i, d, P(d, fw, .08), J.lf.clone().multiplyScalar(-s)); openHand(J, i, 3.4);
      });
      return J;
    },
    /* Bụng b: gập bụng cáp quỳ — hông đứng yên trên gối, thân cuộn xuống, tay giữ dây thừng cạnh đầu */
    crunch(k) {
      const { u, fw } = torso(lerp(4, 18, k)), spine = rad(lerp(4, 68, k)); /* xương chậu gần như yên, lồng ngực cuộn 64° về xương chậu */
      const ky = MAT + 5.4, pc = V(0, ky + 34.6, 0), hp = hipsOf(pc, u, fw);
      const an = hp.map((h, i) => { const s = i ? -1 : 1, kn = V(8.2 * s, ky, h.z + .6), ay = MAT + 5.2; return V(9.5 * s, ay, kn.z - Math.sqrt(LEN.sn ** 2 - (ky - ay) ** 2 - 1.3 ** 2)); });
      const J = body({ pc, u, fw, spine }, { an, pole: [N(V(.1, -1, 1)), N(V(-.1, -1, 1))], foot: FEET });
      J.ferr = legErr(J, an);
      [0, 1].forEach(i => footAt(J, i, rad(82), Z));
      J.headFollow = true; J.chin = rad(lerp(4, 24, k));
      arms(J);
      /* nắm hai đầu dây thừng cạnh trán, khuỷu hướng xuống giữa đùi; dây đi từ trên xuống qua phía ngón cái */
      const C = J.ch, hd = P(C.pc, C.u, 52, C.fw, -1).add(P(V(), C.u, 9.2, C.fw, 1.1).applyAxisAngle(J.lf, J.chin));
      const hu = C.u.clone().applyAxisAngle(J.lf, J.chin), hf = C.fw.clone().applyAxisAngle(J.lf, J.chin);
      J.knot = P(hd, hu, 21, hf, 11);
      S2.forEach((s, i) => { const c = P(hd, J.lf, 9.5 * s, hf, 8, hu, 0);
        armIK(J, i, c, C.u, N(P(V(), C.fw, 1, C.u, -1, J.lf, .3 * s)), P(V(), J.lf, -s, C.fw, -.2), 1.2, (fa, pp) => { const q = across(fa, pp), t = proj(N(J.knot.clone().sub(c)), pp); return q.multiplyScalar(q.dot(t) < 0 ? -1 : 1).lerp(t, .45); }); });
      gripsOf(J); J.grip[2] = J.knot;
      return J;
    },
    /* Bụng c: nâng gối treo xà — treo thẳng tay, vai siết; gối lên ngực, xương chậu cuộn lên (thân ngả nhẹ) */
    hangRaise(k) {
      /* cuộn xương chậu về phía ngực: chậu ngả sau 38°, cột sống gập 34° → lồng ngực gần như treo yên */
      const { u, fw } = torso(lerp(-15.5, -47.5, k)), spine = rad(lerp(3, 36, k)), gx = 28;
      const hang = y => {
        const C0 = body({ pc: V(), u, fw, spine }, { an: [V(6, -60, 0), V(-6, -60, 0)], pole: [Z, Z], foot: FEET }).ch;
        const pc = P(V(0, y, -8), C0.u, -BODY.sh.u).sub(C0.pc), hp = hipsOf(pc, u, fw);
        const fk = hp.map((h, i) => legFK(h, N(P(u.clone().negate(), latOf(u, fw), .05 * (i ? -1 : 1))), fw, rad(lerp(-7, 86, k)), rad(lerp(12, 100, k))));
        const J = body({ pc, u, fw, spine }, { an: fk.map(f => f.an), pole: fk.map(f => f.pole), foot: FEET }); J.fk = fk;
        arms(J); S2.forEach((s, i) => armIK(J, i, V(gx * s, BAR.y, BAR.z), Y, N(V(.3 * s, 0, 1)), Z, 1.6, X));
        return J;
      };
      if (HANG == null) { const k0 = k; HANG = k0; HANG = solve(y => bend(hang(y), 0) - 15, BAR.y - 54, BAR.y - 34); }
      const J = hang(HANG), fk = J.fk;
      J.ferr = legErr(J, fk.map(f => f.an));
      [0, 1].forEach(i => footAt(J, i, rad(28), fw));
      gripsOf(J);
      return J;
    },
    /* Bụng d: gập xoay cáp chéo cao xuống thấp — đứng nghiêng, cột cáp bên trái; hai tay một tay cầm, xoay ngực kéo chéo xuống hông phải */
    chop(k) {
      const yaw = rad(lerp(40, -34, k)), lean = lerp(4, 12, k);
      const t = torso(lean), u = rotY(t.u, yaw), fw = rotY(t.fw, yaw);
      const pc = V(lerp(4, -4, k), 66.5, 0);
      const an = [V(23, ANK, 1), V(-23, ANK, 1)];
      const foot = [N(rotY(V(.25, 0, 1), rad(lerp(0, -55, k)))), N(V(-.3, 0, 1))]; /* xoay trên bàn chân sau (trái) */
      const J = body({ pc, u, fw }, { an, pole: [N(P(foot[0], X, .2)), N(P(foot[1], X, -.2))], foot });
      /* tay gần thẳng: tay cầm đi trên cung trước ngực, từ trên cao phía cột cáp chéo xuống hông phải */
      const e = rad(lerp(20, -44, k)), mid = P(P(pc, u, BODY.sh.u), fw, lerp(46, 44.8, k) * Math.cos(e), u, lerp(46, 44.8, k) * Math.sin(e), J.lf, 2.5 * k); /* thân xoay mang tay chéo người */
      const L = J.lf.clone();
      /* tay cầm chữ D: hai bàn tay úp cạnh nhau trên cán, cán vuông góc với cáp */
      const pul = V(WC.col[0], WC.h, WC.col[1]), dir = N(pul.clone().sub(mid)), ax = N(proj(L, dir).lerp(L, .5));
      arms(J);
      S2.forEach((s, i) => armIK(J, i, P(mid, ax, 4.2 * s), fw, N(P(V(), Y, -1, fw, .2, L, .5 * s)), P(V(), u, -1, fw, -.3), 1.4, ax));
      gripsOf(J); J.grip[2] = P(mid, dir, 13);
      return J;
    },
    /* Bụng e: plank siết RKC — chống khuỷu ngay dưới vai, thân thẳng vai–gót, mũi chân chống thảm; B siết (cụp mông, chân duỗi hẳn) */
    plank(k) {
      const shY = MAT + 2.9 + Math.sqrt(LEN.ua ** 2 - (BODY.sh.lf * (1.2 - 1)) ** 2 - 3 ** 2), shZ = -40, ay = MAT + 15;
      const legL = lerp(65.5, 66.1, k), Ltot = BODY.sh.u + legL, ang = Math.asin((shY - ay) / Ltot) + rad(lerp(.8, 0, k));
      /* l = đường thẳng vai–gót (khung lồng ngực); B cụp mông: xương chậu xoay sau 7° so với lồng ngực */
      const l = V(0, Math.sin(ang), -Math.cos(ang)), lw = V(0, -Math.cos(ang), -Math.sin(ang)), spine = rad(lerp(0, 7, k));
      const u = P(V(), l, Math.cos(spine), lw, -Math.sin(spine)), fw = P(V(), lw, Math.cos(spine), l, Math.sin(spine));
      const o = body({ pc: V(), u, fw, spine }, { an: [V(6, 0, 60), V(-6, 0, 60)], pole: [fw, fw], foot: FEET }).ch.pc;
      const pc = P(V(0, shY, shZ), l, -BODY.sh.u).sub(o), hp = hipsOf(pc, u, fw);
      const an = hp.map(h => { const d = P(V(), l, -1); return P(h, d, legL, X, .9 * Math.sign(h.x)); });
      an.forEach(a => { a.y = ay; });
      const J = body({ pc, u, fw, spine, hfw: 0 }, { an, pole: [fw, fw], foot: FEET });
      J.ferr = legErr(J, an);
      [0, 1].forEach(i => footAt(J, i, rad(-26), lw));
      arms(J);
      [0, 1].forEach(i => {
        const s = Math.sign(J.sh[i].x), el = V(J.sh[i].x * 1.2, MAT + 2.9, J.sh[i].z + 3);
        J.el[i] = el; J.wr[i] = P(el, N(V(-.28 * s, .14, -1)), LEN.fa); J.palm[i] = V(-s, 0, 0); openHand(J, i, .9); /* nắm tay siết */
      });
      return J;
    },
  };
  /* trục ngang trong mặt phẳng thân (dùng khi cần lệch chân sang hai bên) */
  function latOf(u, fw) { return N(u.clone().cross(fw)); }
  /* tay nắm tay cầm hai bên ghế máy đạp đùi */
  function lpHands(J) {
    arms(J);
    S2.forEach((s, i) => armIK(J, i, V(21 * s, LP.seat + 9, -1), Z, N(V(.6 * s, -1, 0)), V(-s, 0, 0), 1.4, (fa, pp) => { const a = across(fa, pp); return a.y > 0 ? a.negate() : a; }));
    gripsOf(J);
  }

  /* ---------- dụng cụ: danh sách khối theo tư thế ----------
     { t:'box'|'cyl', c, s, rx?, ax?:'x', m: vật liệu, hit?: tên khối (kiểm tra lún) } hoặc đoạn { t, a, b, r | w,d, m } */
  const B = (c, s, rx, m, hit) => ({ t: 'box', c, s, rx: rx || 0, m: m || 'eq', hit });
  const C = (c, r, len, m) => ({ t: 'cyl', c, s: [r, len, r], ax: 'x', m: m || 'metal' });
  const S = (a, b, r, m, t) => ({ t: t || 'cyl', a, b, r, m: m || 'metal' });
  const arr = v => [v.x, v.y, v.z];
  /* hộp dọc mặt phẳng YZ từ a tới b (cùng x) */
  const bar = (a, b, w, d, m) => { const v = b.clone().sub(a); return B(arr(lerpV(a, b, .5)), [w, v.length(), d], Math.atan2(v.z, v.y), m); };
  const mat = (zc, len, w) => B([0, MAT / 2, zc], [w || 62, MAT, len], 0, 'pad');

  /* tay cầm hai bên ghế: cán nằm dọc (trùng J.hold), chân đỡ ở đầu trước, ngoài nắm tay */
  const sideH = (hold, y0) => hold.flatMap(h => [S(P(h.c, h.ax, -6), P(h.c, h.ax, 7), h.r), S(P(h.c, h.ax, 7), V(h.c.x, y0, P(h.c, h.ax, 7).z), 1.4, 'eq')]);
  const KIT = {
    inc() {
      const { u, fw } = torso(INC.lean), pc = INC.pc, b0 = BODY.back + .6;
      const backC = P(pc, fw, -(b0 + 3), u, 30), under = P(pc, fw, -(b0 + 6), u, 34);
      return [
        B(arr(backC), [17, 66, 6], rad(INC.lean), 'pad', 'tựa lưng'),
        B([0, INC.seat - 3, 1.5], [26, 6, 29], 0, 'pad', 'đệm ngồi'),
        B([0, (INC.seat - 6) / 2, 4], [5, INC.seat - 6, 5]), B([0, 1.5, 4], [32, 3, 6]), B([0, 1.5, -40], [32, 3, 6]), B([0, 1.5, -18], [5, 3, 44]),
        bar(V(0, 0, -40), under, 4.5, 4.5),
      ];
    },
    lp(J) {
      const { u, fw } = torso(LP.lean), pc = LP.pc, b0 = BODY.back + .6, D = LP.D, U = LP.U;
      const back = P(pc, fw, -(b0 + 3), u, 24);
      const at = (sig, uu) => P(V(), D, sig, U, uu);
      const { c: pl, n, up } = J.lp, rx = -Math.atan2(n.y, n.z), cr = P(pl, n, 5.5, up, -5);
      const rail = x => S(P(at(-2, 6), X, x), P(at(128, 6), X, x), 2.6, 'eq');
      const it = [
        B(arr(back), [26, 62, 6], rad(LP.lean), 'pad', 'tựa lưng'),
        B([0, LP.seat - 3, 3], [28, 6, 24], 0, 'pad', 'đệm ngồi'),
        B([0, (LP.seat - 6) / 2, 3], [8, LP.seat - 6, 8]), bar(V(0, 0, -44), P(back, fw, -4), 6, 6),
        B([0, 1.5, 30], [56, 3, 150]),
        /* bàn đạp + khung trượt + tạ */
        B(arr(pl), [62, 46, 3], rx, 'plate', 'bàn đạp'),
        B(arr(cr), [50, 34, 8], rx, 'eq'),
        rail(26), rail(-26),
        S(P(at(18, 6), X, 26), V(26, 0, P(at(18, 6), X, 0).z), 2.2, 'eq'), S(P(at(18, 6), X, -26), V(-26, 0, P(at(18, 6), X, 0).z), 2.2, 'eq'),
        S(P(at(118, 6), X, 26), V(26, 0, P(at(118, 6), X, 0).z), 2.2, 'eq'), S(P(at(118, 6), X, -26), V(-26, 0, P(at(118, 6), X, 0).z), 2.2, 'eq'),
        C(arr(P(cr, X, 34)), 2, 16), C(arr(P(cr, X, -34)), 2, 16),
        { ...C(arr(P(cr, X, 33)), 14, 4, 'plate'), main: 1 }, { ...C(arr(P(cr, X, -33)), 14, 4, 'plate'), main: 1 },
        /* tay cầm bên ghế */
        ...sideH(J.hold, 1.5),
      ];
      return it;
    },
    le(J) {
      const { u, fw } = torso(LE.lean), pc = LE.pc, b0 = BODY.back + .6;
      const back = P(pc, fw, -(b0 + 3), u, 26), { piv, pad, s } = J.le;
      return [
        B(arr(back), [30, 52, 6], rad(LE.lean), 'pad', 'tựa lưng'),
        B([0, LE.seat - 3, 7.5], [32, 6, 37], 0, 'pad', 'đệm ngồi'),
        B([0, (LE.seat - 6) / 2, 6], [8, LE.seat - 6, 10]), B([0, 1.5, 10], [40, 3, 60]),
        bar(V(0, 0, -16), P(back, fw, -4, u, -6), 6, 6),
        /* tay cầm hai bên ghế */
        ...sideH(J.hold, LE.seat - 6),
        /* trục, cần gạt (bên phải người tập) xoay theo gối, đệm con lăn */
        C(arr(P(piv, X, -22)), 3.4, 6, 'metal'), B([-22, piv.y / 2, piv.z - 4], [5, piv.y, 5], 0, 'eq'),
        S(P(piv, X, -24), P(pad, X, -24), 2, 'metal', 'box'), S(P(pad, X, -24), P(pad, X, 16), 1.1, 'metal'),
        { ...C(arr(P(pad, X, 7)), 3.6, 14, 'pad'), main: 1 }, C(arr(P(pad, X, -7)), 3.6, 14, 'pad'),
      ];
    },
    lc(J) {
      const [x, z] = LC.col, top = V(x, LC.h, z), an = J.an[0], hd = LC.hold;
      return [
        B([x, 105, z + 4], [6, 210, 6], 0, 'rack'), B([x, 1.5, z + 4], [30, 3, 30], 0, 'rack'),
        C([x, LC.h, z], 3.2, 3), S(top, an, .35),
        C(arr(an), 4.6, 6, 'pad'),
        S(V(hd[0] - 25, hd[1], hd[2]), V(hd[0] + 25, hd[1], hd[2]), 1.4), S(V(x, hd[1], hd[2]), V(x, hd[1], z + 4), 1.6, 'eq'),
      ];
    },
    sbar(J) {
      const c = J.sbar;
      return [S(P(c, X, -27), P(c, X, 27), 1.2), C(arr(c), 1.9, 4, 'metal')];
    },
    /* tay cầm chữ D bản rộng cho hai tay */
    dbar(J) {
      const [a, b] = J.hold, ax = a.ax, t = J.grip[2], m = lerpV(a.c, b.c, .5), e = P(m, ax, 11.5), f = P(m, ax, -11.5), d = N(t.clone().sub(m));
      return [S(e, f, a.r), S(e, P(e, d, 6), .9), S(f, P(f, d, 6), .9), S(P(e, d, 6), t, .9), S(P(f, d, 6), t, .9)];
    },
    mat(J, cfg) { return [mat(cfg.matZ || 0, cfg.matL || 150, cfg.matW)]; },
    rope(J, cfg) {
      /* mỗi nhánh dây: nút → cạnh ngón cái → xuyên nắm tay → cục chặn dưới ngón út */
      return [mat(cfg.matZ || 0, cfg.matL || 60, 50), ...J.hold.flatMap(h => {
        const a = h.ax.dot(J.knot.clone().sub(h.c)) > 0 ? h.ax : h.ax.clone().negate(), e = P(h.c, a, 4.5);
        return [S(J.knot, e, 1, 'plate'), S(e, P(h.c, a, -5.5), h.r, 'plate'), S(P(h.c, a, -5), P(h.c, a, -8), 2.1, 'plate')]; })];
    },
  };
  /* dụng cụ chung 'kit': dựng lưới theo danh sách khối ở pha 0, cập nhật theo tư thế */
  const eq = {
    kit({ scene, G, eqm, cfg }) {
      const f = KIT[cfg.kit], J0 = H.POSE[cfg.pose](0), list0 = f(J0, cfg);
      const ms = list0.map(it => { const m = eqm(it.t === 'box' ? G.box : G.cyl, it.m); scene.add(m); return m; });
      const place = (m, it) => {
        if (it.a) {
          const d = it.b.clone().sub(it.a), L = d.length() || 1e-3;
          m.position.copy(it.a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(Y, d.divideScalar(L));
          if (it.t === 'box') m.scale.set(it.r * 2, L, it.r * 2); else m.scale.set(it.r, L, it.r);
        } else {
          m.position.set(...it.c); m.scale.set(...it.s);
          if (it.ax === 'x') m.rotation.set(0, 0, Math.PI / 2); else m.rotation.set(it.rx || 0, 0, 0);
        }
      };
      list0.forEach((it, j) => place(ms[j], it));
      const moving = !!cfg.kitMove;
      return { update(J) { if (!moving) return; f(J, cfg).forEach((it, j) => ms[j] && place(ms[j], it)); } };
    },
  };

  /* ---------- cấu hình 13 bài ---------- */
  const cfg = {
    'taytruoc|a': { pose: 'curlInc', start: 's', side: 90, tgt: V(0, 45, 4), R: 78, eq: ['kit', 'db'], kit: 'inc',
      roles: { bi: 1, brach: 2, fore: 2 }, shadow: [0, 6, 34, 48], floor: 0 },
    'taytruoc|b': { pose: 'hammer', start: 's', side: 90, tgt: V(0, 70, 5), R: 86, eq: ['db'],
      roles: { brach: 1, fore: 1, bi: 2 }, shadow: [0, 2, 34, 22], floor: 0 },
    'taytruoc|c': { pose: 'revCurl', start: 's', side: 90, tgt: V(0, 70, 7), R: 86, eq: ['cable', 'kit'], kit: 'sbar', kitMove: true,
      cable: [{ at: [0, 44], h: 7, hand: 'mid' }], roles: { fore: 1, brach: 1, bi: 2 }, shadow: [0, 2, 34, 22], floor: 0 },
    'chan|b': { pose: 'rdl', start: 's', side: 90, tgt: V(0, 69, 7), R: 87, eq: ['db'],
      roles: { ham: 1, glute: 2, lowb: 2, add: 2 }, shadow: [0, 6, 34, 34], floor: 0 },
    'chan|c': { pose: 'legPress', start: 's', side: 90, front: [-55, 12], tgt: V(0, 58, 18), R: 80, eq: ['kit'], kit: 'lp', kitMove: true,
      roles: { quad: 1, glute: 2, add: 2 }, shadow: [0, 14, 40, 60], floor: 0 },
    'chan|d': { pose: 'legCurl', start: 's', side: 90, front: [75, 12], tgt: V(4, 70, 0), R: 84, eq: ['kit'], kit: 'lc', kitMove: true,
      one: 0, roles: { ham: 1, calf: 2 }, shadow: [0, 2, 34, 30], floor: 0 },
    'chan|e': { pose: 'legExt', start: 's', side: 90, tgt: V(0, 63, 16), R: 74, eq: ['kit'], kit: 'le', kitMove: true,
      roles: { quad: 1 }, shadow: [0, 10, 36, 40], floor: 0 },
    'chan|f': { pose: 'calfPress', start: 's', side: 90, front: [-50, 12], tgt: V(0, 60, 16), R: 82, eq: ['kit'], kit: 'lp', kitMove: true,
      roles: { calf: 1 }, shadow: [0, 14, 40, 60], floor: 0 },
    'bung|a': { pose: 'deadBug', start: 's', side: 90, front: [45, 12], tgt: V(0, 40, -6), R: 77, eq: ['kit'], kit: 'mat', matZ: -6, matL: 170,
      roles: { abs: 1, serr: 2 }, shadow: [0, -10, 30, 70], floor: MAT },
    'bung|b': { pose: 'crunch', start: 's', side: 90, tgt: V(0, 53, 20), R: 84, eq: ['cable', 'kit'], kit: 'rope', kitMove: true, matZ: -12, matL: 50,
      cable: [{ at: CC.col, h: CC.h, hand: 2 }], roles: { abs: 1, serr: 2 }, shadow: [0, -8, 30, 36], floor: MAT },
    'bung|c': { pose: 'hangRaise', start: 's', side: 90, tgt: V(0, 125, 19), R: 103, eq: ['pullbar'], barY: BAR.y, barZ: BAR.z,
      roles: { abs: 1, lats: 2, fore: 2 }, shadow: [0, 0, 26, 22], floor: 0 },
    'bung|d': { pose: 'chop', start: 'f', side: 90, tgt: V(4, 66, 7), R: 88, eq: ['cable', 'kit'], kit: 'dbar', kitMove: true,
      cable: [{ at: WC.col, h: WC.h, hand: 2 }], roles: { abs: 1, serr: 2 }, shadow: [0, 2, 44, 26], floor: 0 },
    'bung|e': { pose: 'plank', start: 's', side: 90, front: [45, 12], tgt: V(0, 26, 6), R: 72, eq: ['kit'], kit: 'mat', matZ: 8, matL: 170,
      roles: { abs: 1, glute: 2, quad: 2, serr: 2 }, shadow: [0, 12, 26, 70], floor: MAT },
  };

  /* dữ liệu cho test: tư thế, khối dụng cụ cần kiểm lún, mặt sàn/thảm */
  window.MFT3D_LEGS = {
    ids: Object.keys(cfg),
    J: (id, k) => H.POSE[cfg[id].pose](k),
    hits: (id, k) => { const c = cfg[id]; if (!c.kit) return []; return KIT[c.kit](H.POSE[c.pose](k), c).filter(it => it.hit).map(it => ({ n: it.hit, c: it.c, s: it.s, rx: it.rx || 0 })); },
    main: (id, k) => { const c = cfg[id], J = H.POSE[c.pose](k), its = c.kit ? KIT[c.kit](J, c).filter(it => it.hit || it.main) : [];
      return [...gearPts(J), ...its.flatMap(it => it.a ? [it.a, it.b] : boxPts(V(...it.c), it.ax === 'x' ? [Y, X, Z] : [X, V(0, Math.cos(it.rx || 0), Math.sin(it.rx || 0)), V(0, -Math.sin(it.rx || 0), Math.cos(it.rx || 0))], it.ax === 'x' ? [it.s[0] * .72, it.s[1] / 2, it.s[2] * .72] : it.s.map(v => v / 2)))].map(v => [v.x, v.y, v.z]); },
    floor: id => cfg[id].floor || 0,
    ready: true,
  };
  return { pose, cfg, eq };
});
