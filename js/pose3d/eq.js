/* Dụng cụ 3D dùng chung cho các bài mở rộng (nạp trước js/fig3d.js).
   cfg.eq gồm:
   - 'cable': cột cáp. cfg.cable = [{ at:[x,z], h: độ cao ròng rọc, hand: 0|1|'both'|'mid' }]
     Mỗi cột vẽ khung + ròng rọc; dây nối ròng rọc → tay (J.grip[i] nếu có, không thì J.wr[i]), 'mid' = giữa 2 tay (dây thừng/tay cầm đôi).
   - 'pullbar': xà đơn ngang ở độ cao cfg.barY (mặc định 205), dài 110, dọc trục X, tại z = cfg.barZ || 0.
   - 'seat': ghế/đệm hộp cfg.seat = [{ at:[x,y,z], s:[w,h,d], rx?: độ nghiêng (độ) quanh X }] */
(window.MFT3D_Q = window.MFT3D_Q || []).push(H => {
  const { V } = H;
  const handOf = (J, i) => (J.grip && J.grip[i]) || J.wr[i];
  return { eq: {
    cable({ scene, G, eqm, cfg, THREE }) {
      const cols = (cfg.cable || []).map(c => {
        const g = new THREE.Group(), [x, z] = c.at, h = c.h;
        const post = eqm(G.box, 'rack'); post.scale.set(6, 210, 6); post.position.set(x, 105, z); g.add(post);
        const base = eqm(G.box, 'rack'); base.scale.set(30, 3, 30); base.position.set(x, 1.5, z); g.add(base);
        const pul = eqm(G.cyl, 'metal'); pul.scale.set(3.2, 3, 3.2); pul.position.set(x, h, z); g.add(pul);
        const line = eqm(G.cyl, 'metal'); g.add(line);
        const hd = eqm(G.box, 'plate'); hd.scale.set(5, 2, 2); g.add(hd);
        scene.add(g);
        return { c, line, hd, top: V(x, h, z) };
      });
      const up = V(0, 1, 0);
      return { update(J) {
        cols.forEach(({ c, line, hd, top }) => {
          const end = c.hand === 'mid' || c.hand === 'both' ? handOf(J, 0).clone().add(handOf(J, 1)).multiplyScalar(.5) : handOf(J, c.hand || 0).clone();
          const d = end.clone().sub(top), L = d.length() || 1;
          line.scale.set(.35, L, .35); line.position.copy(top).addScaledVector(d, .5); line.quaternion.setFromUnitVectors(up, d.clone().normalize());
          hd.position.copy(end);
        });
      } };
    },
    pullbar({ scene, G, eqm, cfg }) {
      const y = cfg.barY || 205, z = cfg.barZ || 0;
      const b = eqm(G.cyl, 'metal'); b.scale.set(1.6, 110, 1.6); b.rotation.z = Math.PI / 2; b.position.set(0, y, z); scene.add(b);
      [-55, 55].forEach(x => { const p = eqm(G.box, 'rack'); p.scale.set(5, y + 10, 5); p.position.set(x, (y + 10) / 2, z); scene.add(p); });
    },
    seat({ scene, G, eqm, cfg }) {
      (cfg.seat || []).forEach(q => { const m = eqm(G.box, 'pad'); m.scale.set(...q.s); m.position.set(...q.at); if (q.rx) m.rotation.x = q.rx * Math.PI / 180; scene.add(m); });
    },
  } };
});
