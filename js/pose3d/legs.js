/* J3: hình 3D cho Tay trước a–c, Chân b–f, Bụng a–e (script thường, nạp sau js/pose3d/eq.js, trước js/fig3d.js).
   Toạ độ như js/fig3d.js: Y lên, Z hướng mặt người khi đứng, X bên trái người tập; 1 đv ≈ 1,22 cm.
   Bàn chân: J.foot[i] = hướng mũi chân trên mặt sàn (fig3d hiện dùng), J.fdir[i]/J.fup[i] = hướng mũi chân và mu bàn chân
   thật (bàn chân nghiêng: đạp đùi, kiễng gót, quỳ, treo, plank) — fig3d dùng khi có móc bàn chân nghiêng.
   Dụng cụ riêng vẽ qua eq 'kit' (khối hộp/trụ khai báo theo tư thế); khối có hit:true là ghế/đệm/máy người không được lún vào. */
(window.MFT3D_Q = window.MFT3D_Q || []).push(H => {
  const { V, P, N, lerpV, rad, torso, body, gripIK, LEN, BODY, HAND, ANK } = H;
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
  /* tay theo góc (FK), tâm nắm tay, tạ đơn */
  function arms0(J) { J.el = []; J.wr = []; J.palm = []; J.herr = 0; }
  function armFK(J, i, ua, fa, palm) { J.el[i] = P(J.sh[i], ua, LEN.ua); J.wr[i] = P(J.el[i], fa, LEN.fa); J.palm[i] = palm; }
  function handPt(J, i) {
    const fa = N(J.wr[i].clone().sub(J.el[i])), pd = J.palm[i], pp = pd.clone().addScaledVector(fa, -pd.dot(fa)).normalize();
    return { c: P(J.wr[i], fa, HAND.len, pp, HAND.palm), fa, pp };
  }
  const dbOf = (J, i) => { const h = handPt(J, i); return { c: h.c, ax: N(h.fa.clone().cross(h.pp)) }; };
  /* tư thế đứng chung */
  function stand(lean, pc, an, foot) {
    const { u, fw } = torso(lean);
    return body({ pc, u, fw }, { an, pole: an.map(a => N(V(Math.sign(a.x) * .2, 0, 1))), foot });
  }
  const FEET = [N(V(.12, 0, 1)), N(V(-.12, 0, 1))];

  /* ---------- máy / ghế (số đo dùng chung giữa tư thế và hình vẽ) ---------- */
  const INC = { lean: -35, seat: 37, hip: 10 };          /* ghế dốc 55°: thân ngả 35°, mặt ghế ngồi cao 37 */
  INC.pc = V(0, INC.seat + INC.hip, 0);
  const LP = { lean: -60, pc: V(0, 37.5, 0), D: N(V(0, 1, 1)), U: N(V(0, 1, -1)), seat: 26.5 }; /* máy đạp đùi 45°: lưng ngả, tựa lưng 30° so với sàn */
  const LE = { lean: -10, seat: 44, hip: 9.4 };  /* máy đá đùi */
  LE.pc = V(0, LE.seat + LE.hip, 0);
  const CC = { col: [0, 66], h: 192 };                      /* gập bụng cáp quỳ: cột cáp trước mặt */
  const BAR = { y: 205, z: 0, x: 22 };                      /* xà đơn */
  const WC = { col: [62, 4], h: 186 };                      /* gập xoay cáp: cột cáp bên trái người tập */
  const LC = { col: [10, 44], h: 7, hold: [0, 104, 37] };   /* móc đùi cáp: cột cáp trước mặt, ròng rọc thấp */

  const pose = {
    /* Tay trước a: cuốn tạ đơn ghế dốc — lưng áp ghế 55°, cánh tay buông thẳng đứng sau thân, khuỷu đứng yên, cuốn ngửa tay */
    curlInc(k) {
      const { u, fw } = torso(INC.lean), an = [V(15, ANK, 42), V(-15, ANK, 42)];
      const J = body({ pc: INC.pc.clone(), u, fw }, { an, pole: [N(V(.3, .3, 1)), N(V(-.3, .3, 1))], foot: FEET });
      arms0(J); J.db = [];
      const th = rad(lerp(4, 128, k));
      [1, -1].forEach((s, i) => {
        const ua = N(V(.19 * s, -1, -.01));
        armFK(J, i, ua, N(V(.12 * s * Math.cos(th), -Math.cos(th), Math.sin(th))), N(V(0, Math.sin(th), Math.cos(th))));
        J.db[i] = dbOf(J, i);
      });
      return J;
    },
    /* Tay trước b: cuốn búa — đứng thẳng, lòng bàn tay hướng vào nhau suốt bài, khuỷu sát sườn */
    hammer(k) {
      const J = stand(2, V(0, 70.2, -1), [V(10, ANK, 0), V(-10, ANK, 0)], FEET);
      arms0(J); J.db = [];
      const th = rad(lerp(6, 136, k));
      [1, -1].forEach((s, i) => {
        armFK(J, i, N(V(.17 * s, -1, .03)), N(V(.17 * s * Math.cos(th), -Math.cos(th), Math.sin(th))), V(-s, 0, 0));
        J.db[i] = dbOf(J, i);
      });
      return J;
    },
    /* Tay trước c: cuốn cáp úp tay — ròng rọc thấp trước mặt, thanh thẳng, cầm úp rộng bằng vai */
    revCurl(k) {
      const J = stand(2, V(0, 70.2, -1), [V(10, ANK, 0), V(-10, ANK, 0)], FEET);
      arms0(J);
      const th = rad(lerp(20, 124, k));
      [1, -1].forEach((s, i) => armFK(J, i, N(V(.06 * s, -1, .14)), N(V(.05 * s * Math.cos(th), -Math.cos(th), Math.sin(th))), N(V(0, -Math.sin(th), -Math.cos(th)))));
      J.grip = [0, 1].map(i => handPt(J, i).c);
      J.sbar = J.grip[0].clone().add(J.grip[1]).multiplyScalar(.5);
      return J;
    },
    /* Chân b: RDL tạ đơn — gối chùng nhẹ, đẩy hông ra sau, lưng phẳng, tạ đi thẳng đứng sát chân xuống giữa ống chân */
    rdl(k) {
      const lean = lerp(4, 66, k), { u, fw } = torso(lean); /* < 72° để đầu không giật (fig3d đổi cách giữ đầu khi thân gần nằm ngang) */
      /* hông đi trên cung giữ khoảng hông–cổ chân gần như không đổi (gối giữ góc) */
      const dz = lerp(-1.5, -21, k), dd = lerp(64.6, 62.4, k), an = [V(10, ANK, 0), V(-10, ANK, 0)];
      const pc = V(0, ANK + Math.sqrt(dd * dd - 3.3 * 3.3 - dz * dz), dz);
      const J = body({ pc, u, fw }, { an, pole: [N(V(.25, 0, 1)), N(V(-.25, 0, 1))], foot: FEET });
      J.palm = [Z.clone().negate(), Z.clone().negate()];
      const R = ARM + HAND.len - 2.2, gz = lerp(13, 15, k);
      const grips = J.sh.map((sh, i) => { const x = 12 * (i ? -1 : 1), q = R * R - (x - sh.x) ** 2 - (gz - sh.z) ** 2; return V(x, sh.y - Math.sqrt(Math.max(1, q)), gz); });
      gripIK(J, grips, Y.clone().negate(), [N(V(.5, 0, -1)), N(V(-.5, 0, -1))]);
      J.db = grips.map(c => ({ c, ax: X.clone() }));
      return J;
    },
    /* Chân c: đạp đùi 45° — A gối về phía ngực, B gần thẳng; bàn chân áp bàn đạp, bàn đạp chạy theo ray 45° */
    legPress(k) {
      const { u, fw } = torso(LP.lean), pc = LP.pc.clone(), hp = hipsOf(pc, u, fw);
      /* A: đùi gần thẳng đứng, cẳng chân gần nằm ngang; mũi chân rộng bằng vai */
      const fkA = hp.map((h, i) => legFK(h, N(V(.1 * (i ? -1 : 1), 0, 1)), Y, rad(82), rad(82)));
      const anA = fkA.map(f => f.an);
      /* đẩy dọc ray tới khi hông–cổ chân dài 65 (gối còn chùng ~20°, không khoá) */
      const dist = s => anA[0].clone().addScaledVector(LP.D, s).distanceTo(hp[0]);
      let lo = 0, hi = 60; for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2; if (dist(m) < 65) lo = m; else hi = m; }
      const s = lo * k, an = anA.map(a => P(a, LP.D, s));
      const J = body({ pc, u, fw }, { an, pole: fkA.map(f => f.pole), foot: FEET });
      J.ferr = legErr(J, an);
      [0, 1].forEach(i => { J.fdir = J.fdir || []; J.fup = J.fup || []; J.fup[i] = LP.D.clone().negate(); J.fdir[i] = LP.U.clone(); J.foot[i] = Z.clone().negate(); });
      J.lp = { sig: +(anA[0].dot(LP.D) + s + ANK).toFixed(3), uc: anA[0].dot(LP.U) + 4 };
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
      J.lp = { sig: +sig.toFixed(3), uc: b.dot(LP.U) - 2 + 23 };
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
      J.palm = [Y.clone().negate(), Y.clone().negate()];
      const g = [V(LC.hold[0] + 15, LC.hold[1], LC.hold[2]), V(LC.hold[0] - 15, LC.hold[1], LC.hold[2])];
      gripIK(J, g, Z, [N(V(.6, -1, 0)), N(V(-.6, -1, 0))]);
      J.grip = g;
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
      J.palm = [N(V(-1, -1, 0)), N(V(1, -1, 0))];
      const g = [V(21, LE.seat + 8, 0), V(-21, LE.seat + 8, 0)];
      gripIK(J, g, Y.clone().negate(), [N(V(.5, 0, -1)), N(V(-.5, 0, -1))]);
      J.grip = g;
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
      arms0(J);
      [1, -1].forEach((s, i) => {
        const a = i === 1 ? rad(lerp(80, 145, k)) : rad(80);
        const [ua] = sw(u.clone().negate(), fw, a), d = N(P(ua, J.lf, 0.3 * s));
        armFK(J, i, d, N(P(d, fw, .08)), J.lf.clone().multiplyScalar(-s));
      });
      return J;
    },
    /* Bụng b: gập bụng cáp quỳ — hông đứng yên trên gối, thân cuộn xuống, tay giữ dây thừng cạnh đầu */
    crunch(k) {
      const lean = lerp(10, 56, k), { u, fw } = torso(lean);
      const ky = MAT + 5.4, pc = V(0, ky + 34.6, 0), hp = hipsOf(pc, u, fw);
      const an = hp.map((h, i) => { const s = i ? -1 : 1, kn = V(8.2 * s, ky, h.z + .6), ay = MAT + 5.2; return V(9.5 * s, ay, kn.z - Math.sqrt(LEN.sn ** 2 - (ky - ay) ** 2 - 1.3 ** 2)); });
      const J = body({ pc, u, fw }, { an, pole: [N(V(.1, -1, 1)), N(V(-.1, -1, 1))], foot: FEET });
      J.ferr = legErr(J, an);
      [0, 1].forEach(i => footAt(J, i, rad(82), Z));
      J.palm = [J.lf.clone().negate(), J.lf.clone()];
      const g = [1, -1].map(s => P(J.head, J.lf, 7.6 * s, fw, 5, u, -5));
      gripIK(J, g, u, [1, -1].map(s => N(P(V(), fw, 1, u, -1.2, J.lf, .35 * s))));
      J.grip = g;
      return J;
    },
    /* Bụng c: nâng gối treo xà — treo thẳng tay, vai siết; gối lên ngực, xương chậu cuộn lên (thân ngả nhẹ) */
    hangRaise(k) {
      const lean = lerp(0, -16, k), { u, fw } = torso(lean);
      const gx = 26, g = [V(gx, BAR.y, BAR.z), V(-gx, BAR.y, BAR.z)];
      /* vai đặt sao cho tay gần duỗi thẳng tới cổ tay (cổ tay = chỗ cầm − bàn tay) */
      const wr = V(gx, BAR.y - HAND.len, BAR.z - HAND.palm), dx = wr.x - BODY.sh.lf, dz = 6;
      const shc = V(0, wr.y - Math.sqrt((ARM - 0.9) ** 2 - dx * dx - dz * dz), BAR.z - dz);
      const pc = P(shc, u, -BODY.sh.u), hp = hipsOf(pc, u, fw);
      const fk = hp.map((h, i) => legFK(h, N(P(u.clone().negate(), latOf(u, fw), .05 * (i ? -1 : 1))), fw, rad(lerp(6, 104, k)), rad(lerp(12, 100, k))));
      const an = fk.map(f => f.an);
      const J = body({ pc, u, fw }, { an, pole: fk.map(f => f.pole), foot: FEET });
      J.ferr = legErr(J, an);
      [0, 1].forEach(i => footAt(J, i, rad(28), fw));
      J.palm = [Z.clone(), Z.clone()];
      gripIK(J, g, Y, [N(V(.7, 0, 0.3)), N(V(-.7, 0, 0.3))]);
      J.grip = g;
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
      const e = rad(lerp(20, -44, k)), mid = P(P(pc, u, BODY.sh.u), fw, 45.3 * Math.cos(e), u, 45.3 * Math.sin(e)); /* thân xoay mang tay chéo người */
      const L = J.lf.clone();
      J.palm = [L.clone().negate(), L.clone()];
      const g = [P(mid, L, 3.4), P(mid, L, -3.4)];
      const dir = N(V(WC.col[0], WC.h, WC.col[1]).sub(mid));
      gripIK(J, g, dir, [N(P(V(), Y, -1, fw, .2, L, .5)), N(P(V(), Y, -1, fw, .2, L, -.5))]);
      J.grip = g;
      return J;
    },
    /* Bụng e: plank siết RKC — chống khuỷu ngay dưới vai, thân thẳng vai–gót, mũi chân chống thảm; B siết (cụp mông, chân duỗi hẳn) */
    plank(k) {
      const shY = MAT + 2.9 + Math.sqrt(LEN.ua ** 2 - (BODY.sh.lf * (1.2 - 1)) ** 2 - 3 ** 2), shZ = -40, ay = MAT + 15;
      const legL = lerp(65.5, 66.1, k), Ltot = BODY.sh.u + legL, ang = Math.asin((shY - ay) / Ltot) + rad(lerp(.8, 0, k));
      const u = V(0, Math.sin(ang), -Math.cos(ang)), fw = V(0, -Math.cos(ang), -Math.sin(ang));
      const pc = P(V(0, shY, shZ), u, -BODY.sh.u), hp = hipsOf(pc, u, fw);
      const an = hp.map(h => { const d = P(V(), u, -1); return P(h, d, legL, X, .9 * Math.sign(h.x)); });
      an.forEach(a => { a.y = ay; });
      const J = body({ pc, u, fw, hfw: 0 }, { an, pole: [fw, fw], foot: FEET });
      J.ferr = legErr(J, an);
      [0, 1].forEach(i => footAt(J, i, rad(-26), fw));
      arms0(J);
      [0, 1].forEach(i => {
        const s = Math.sign(J.sh[i].x), el = V(J.sh[i].x * 1.2, MAT + 2.9, J.sh[i].z + 3);
        J.el[i] = el; J.wr[i] = P(el, N(V(-.28 * s, .14, -1)), LEN.fa); J.palm[i] = V(-s, 0, 0);
      });
      return J;
    },
  };
  /* trục ngang trong mặt phẳng thân (dùng khi cần lệch chân sang hai bên) */
  function latOf(u, fw) { return N(u.clone().cross(fw)); }
  /* tay nắm tay cầm hai bên ghế máy đạp đùi */
  function lpHands(J) {
    J.palm = [V(-1, 0, 0), V(1, 0, 0)];
    const g = [V(21, LP.seat + 9, -1), V(-21, LP.seat + 9, -1)];
    gripIK(J, g, Z, [N(V(.6, -1, 0)), N(V(-.6, -1, 0))]);
    J.grip = g;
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
      const { sig, uc } = J.lp, pl = at(sig + 1.5, uc), cr = at(sig + 7, uc - 6);
      const rail = x => S(P(at(-2, 6), X, x), P(at(128, 6), X, x), 2.6, 'eq');
      const it = [
        B(arr(back), [26, 62, 6], rad(LP.lean), 'pad', 'tựa lưng'),
        B([0, LP.seat - 3, 3], [28, 6, 24], 0, 'pad', 'đệm ngồi'),
        B([0, (LP.seat - 6) / 2, 3], [8, LP.seat - 6, 8]), bar(V(0, 0, -44), P(back, fw, -4), 6, 6),
        B([0, 1.5, 30], [56, 3, 150]),
        /* bàn đạp + khung trượt + tạ */
        B(arr(pl), [62, 46, 3], -Math.PI / 4, 'plate', 'bàn đạp'),
        B(arr(cr), [50, 34, 8], -Math.PI / 4, 'eq'),
        rail(26), rail(-26),
        S(P(at(18, 6), X, 26), V(26, 0, P(at(18, 6), X, 0).z), 2.2, 'eq'), S(P(at(18, 6), X, -26), V(-26, 0, P(at(18, 6), X, 0).z), 2.2, 'eq'),
        S(P(at(118, 6), X, 26), V(26, 0, P(at(118, 6), X, 0).z), 2.2, 'eq'), S(P(at(118, 6), X, -26), V(-26, 0, P(at(118, 6), X, 0).z), 2.2, 'eq'),
        C(arr(P(cr, X, 34)), 2, 16), C(arr(P(cr, X, -34)), 2, 16),
        { ...C(arr(P(cr, X, 33)), 14, 4, 'plate') }, { ...C(arr(P(cr, X, -33)), 14, 4, 'plate') },
        /* tay cầm bên ghế */
        B([21, LP.seat + 9, -1], [3, 3, 11], 0, 'metal'), B([-21, LP.seat + 9, -1], [3, 3, 11], 0, 'metal'),
        S(V(21, 0, -1), V(21, LP.seat + 8, -1), 1.5, 'eq'), S(V(-21, 0, -1), V(-21, LP.seat + 8, -1), 1.5, 'eq'),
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
        B([21, LE.seat + 8, 0], [3, 3, 12], 0, 'metal'), B([-21, LE.seat + 8, 0], [3, 3, 12], 0, 'metal'),
        S(V(21, LE.seat - 6, 0), V(21, LE.seat + 8, 0), 1.4, 'eq'), S(V(-21, LE.seat - 6, 0), V(-21, LE.seat + 8, 0), 1.4, 'eq'),
        /* trục, cần gạt (bên phải người tập) xoay theo gối, đệm con lăn */
        C(arr(P(piv, X, -22)), 3.4, 6, 'metal'), B([-22, piv.y / 2, piv.z - 4], [5, piv.y, 5], 0, 'eq'),
        S(P(piv, X, -24), P(pad, X, -24), 2, 'metal', 'box'), S(P(pad, X, -24), P(pad, X, 16), 1.1, 'metal'),
        C(arr(P(pad, X, 7)), 3.6, 14, 'pad'), C(arr(P(pad, X, -7)), 3.6, 14, 'pad'),
      ];
    },
    lc(J) {
      const [x, z] = LC.col, top = V(x, LC.h, z), an = J.an[0], hd = LC.hold;
      return [
        B([x, 105, z + 4], [6, 210, 6], 0, 'rack'), B([x, 1.5, z + 4], [30, 3, 30], 0, 'rack'),
        C([x, LC.h, z], 3.2, 3), S(top, an, .35),
        C(arr(an), 4.6, 6, 'pad'),
        S(V(hd[0] - 22, hd[1], hd[2]), V(hd[0] + 22, hd[1], hd[2]), 1.4), S(V(x, hd[1], hd[2]), V(x, hd[1], z + 4), 1.6, 'eq'),
      ];
    },
    sbar(J) {
      const c = J.sbar;
      return [S(P(c, X, -27), P(c, X, 27), 1.2), C(arr(c), 1.9, 4, 'metal')];
    },
    mat(J, cfg) { return [mat(cfg.matZ || 0, cfg.matL || 150, cfg.matW)]; },
    rope(J, cfg) {
      const m = J.grip[0].clone().add(J.grip[1]).multiplyScalar(.5), top = V(CC.col[0], CC.h, CC.col[1]), d = N(top.clone().sub(m)), k = P(m, d, 7);
      return [mat(cfg.matZ || 0, cfg.matL || 60, 50), S(k, J.grip[0], .9, 'plate'), S(k, J.grip[1], .9, 'plate')];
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
    'taytruoc|a': { pose: 'curlInc', start: 's', side: 90, tgt: V(0, 52, -6), R: 70, eq: ['kit', 'db'], kit: 'inc',
      roles: { bi: 1, brach: 2, fore: 2 }, shadow: [0, 6, 34, 48], floor: 0 },
    'taytruoc|b': { pose: 'hammer', start: 's', side: 90, tgt: V(0, 72, 0), R: 76, eq: ['db'],
      roles: { brach: 1, fore: 1, bi: 2 }, shadow: [0, 2, 34, 22], floor: 0 },
    'taytruoc|c': { pose: 'revCurl', start: 's', side: 90, tgt: V(0, 72, 10), R: 78, eq: ['cable', 'kit'], kit: 'sbar', kitMove: true,
      cable: [{ at: [0, 44], h: 7, hand: 'mid' }], roles: { fore: 1, brach: 1, bi: 2 }, shadow: [0, 2, 34, 22], floor: 0 },
    'chan|b': { pose: 'rdl', start: 's', side: 90, tgt: V(0, 62, 0), R: 76, eq: ['db'],
      roles: { ham: 1, glute: 2, lowb: 2, add: 2 }, shadow: [0, 6, 34, 34], floor: 0 },
    'chan|c': { pose: 'legPress', start: 's', side: 90, tgt: V(0, 52, 18), R: 92, eq: ['kit'], kit: 'lp', kitMove: true,
      roles: { quad: 1, glute: 2, add: 2 }, shadow: [0, 14, 40, 60], floor: 0 },
    'chan|d': { pose: 'legCurl', start: 's', side: 90, tgt: V(0, 70, 4), R: 80, eq: ['kit'], kit: 'lc', kitMove: true,
      roles: { ham: 1, calf: 2 }, shadow: [0, 2, 34, 30], floor: 0 },
    'chan|e': { pose: 'legExt', start: 's', side: 90, tgt: V(0, 56, 18), R: 72, eq: ['kit'], kit: 'le', kitMove: true,
      roles: { quad: 1 }, shadow: [0, 10, 36, 40], floor: 0 },
    'chan|f': { pose: 'calfPress', start: 's', side: 90, tgt: V(0, 52, 18), R: 92, eq: ['kit'], kit: 'lp', kitMove: true,
      roles: { calf: 1 }, shadow: [0, 14, 40, 60], floor: 0 },
    'bung|a': { pose: 'deadBug', start: 's', side: 90, tgt: V(0, 30, -6), R: 72, eq: ['kit'], kit: 'mat', matZ: -6, matL: 170,
      roles: { abs: 1, serr: 2 }, shadow: [0, -10, 30, 70], floor: MAT },
    'bung|b': { pose: 'crunch', start: 's', side: 90, tgt: V(0, 62, 12), R: 82, eq: ['cable', 'kit'], kit: 'rope', kitMove: true, matZ: -12, matL: 50,
      cable: [{ at: CC.col, h: CC.h, hand: 'mid' }], roles: { abs: 1, serr: 2 }, shadow: [0, -8, 30, 36], floor: MAT },
    'bung|c': { pose: 'hangRaise', start: 's', side: 90, tgt: V(0, 132, 4), R: 98, eq: ['pullbar'], barY: BAR.y, barZ: BAR.z,
      roles: { abs: 1, lats: 2, fore: 2 }, shadow: [0, 0, 26, 22], floor: 0 },
    'bung|d': { pose: 'chop', start: 'f', side: 90, tgt: V(14, 84, 0), R: 92, eq: ['cable'],
      cable: [{ at: WC.col, h: WC.h, hand: 'mid' }], roles: { abs: 1, serr: 2 }, shadow: [0, 2, 44, 26], floor: 0 },
    'bung|e': { pose: 'plank', start: 's', side: 90, tgt: V(0, 22, 6), R: 76, eq: ['kit'], kit: 'mat', matZ: 8, matL: 170,
      roles: { abs: 1, glute: 2, quad: 2, serr: 2 }, shadow: [0, 12, 26, 70], floor: MAT },
  };

  /* dữ liệu cho test: tư thế, khối dụng cụ cần kiểm lún, mặt sàn/thảm */
  window.MFT3D_LEGS = {
    ids: Object.keys(cfg),
    J: (id, k) => H.POSE[cfg[id].pose](k),
    hits: (id, k) => { const c = cfg[id]; if (!c.kit) return []; return KIT[c.kit](H.POSE[c.pose](k), c).filter(it => it.hit).map(it => ({ n: it.hit, c: it.c, s: it.s, rx: it.rx || 0 })); },
    floor: id => cfg[id].floor || 0,
    ready: true,
  };
  return { pose, cfg, eq };
});

/* Khoá cơ có trong mô hình nhưng chưa gắn vai trò (abs, serr, add, brach, fore…): gắn vai trò = khoá nhóm để tô màu và chạm hiện tên.
   Chỉ ảnh hưởng bài có khoá đó trong roles. Nên chuyển vào dữ liệu mô hình / js/fig3d.js khi ghép. */
(function roleShim() {
  let n = 0;
  const tick = () => {
    const A = window.MFT && window.MFT.fig3d, d = A && A._d && A._d();
    if (!d) { if (++n < 600 && !(A && (A.anat === 'fail' || A.supported === false && A.ready))) setTimeout(tick, 100); return; }
    let changed = false;
    d.groups.forEach(g => { if (!g.role && g.mat === 'm') { g.role = g.k; changed = true; } });
    if (changed) for (const id in A.figs) { const F = A.figs[id]; if (F.g && F.g.setColors) { F.g.setColors(); F.dirty = true; } }
  };
  tick();
}());
