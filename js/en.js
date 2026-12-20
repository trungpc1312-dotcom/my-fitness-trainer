/* Tên tiếng Anh của bài tập (để tra cứu thêm). Hiện dưới tiêu đề thẻ bài và trong bảng "Đổi bài".
   Khoá là tên tiếng Việt đúng như trong js/app.js và js/alts.js, nên tự theo khi đổi bài.
   Nạp sau js/swap.js. */
(function () {
  const EN = {
    // Ngực
    'Khởi động vai và bả vai': 'Shoulder & scapula warm-up',
    'Ép ngực máy bướm (pec deck)': 'Pec deck fly',
    'Đẩy ngực tạ đòn, ghế phẳng': 'Barbell bench press',
    'Đẩy tạ đơn ghế dốc 30°': 'Incline dumbbell press (30°)',
    'Ép cáp từ thấp lên cao': 'Low-to-high cable fly',
    'Máy đẩy ngực ngồi + drop set': 'Seated machine chest press (drop set)',
    'Giãn ngực ở khung cửa': 'Doorway chest stretch',
    // Bụng
    'Bọ chết (dead bug)': 'Dead bug',
    'Gập bụng cáp quỳ': 'Kneeling cable crunch',
    'Nâng gối treo xà': 'Hanging knee raise',
    'Gập xoay cáp chéo (cao xuống thấp)': 'High-to-low cable woodchop',
    'Plank siết (RKC plank)': 'RKC plank',
    // Tay sau
    'Đẩy cáp xuống bằng dây thừng': 'Rope triceps pushdown',
    'Duỗi tay qua đầu với cáp': 'Overhead cable triceps extension',
    'Nằm duỗi tay với tạ đơn': 'Lying dumbbell triceps extension',
    'Giãn tay sau': 'Overhead triceps stretch',
    // Vai
    'Xoay vai ngoài với cáp': 'Cable external rotation',
    'Đẩy vai tạ đơn ngồi': 'Seated dumbbell shoulder press',
    'Nâng tạ đơn sang ngang': 'Dumbbell lateral raise',
    'Nâng ngang cáp một tay': 'Single-arm cable lateral raise',
    'Bay ngược máy (reverse pec deck)': 'Reverse pec deck',
    'Kéo cáp về mặt (face pull)': 'Face pull',
    'Nâng ngang tạ đơn, giảm tạ liên tục (drop set)': 'Dumbbell lateral raise (drop set)',
    'Giãn vai sau': 'Cross-body shoulder stretch',
    // Tay trước
    'Cuốn tạ đơn trên ghế dốc': 'Incline dumbbell curl',
    'Cuốn búa (hammer curl)': 'Hammer curl',
    'Cuốn cáp úp tay': 'Reverse-grip cable curl',
    'Giãn bắp tay': 'Biceps wall stretch',
    // Lưng
    'Kéo bả vai trên xà (scap pull-up)': 'Scapular pull-up',
    'Hít xà tay rộng (pull-up)': 'Wide-grip pull-up',
    'Gập người kéo tạ đòn': 'Barbell bent-over row',
    'Kéo xô tay cầm chữ V': 'V-grip lat pulldown',
    'Kéo cáp ngồi': 'Seated cable row',
    'Kéo cáp thẳng tay': 'Straight-arm cable pulldown',
    'Ưỡn lưng trên ghế La Mã': '45° back extension (Roman chair)',
    'Giãn xô': 'Lat stretch',
    // Chân
    'Squat tạ đơn trước ngực (goblet)': 'Goblet squat',
    'Squat tạ đòn': 'Barbell back squat',
    'RDL tạ đơn (gập hông chân thẳng)': 'Dumbbell Romanian deadlift (RDL)',
    'Đạp đùi (leg press)': 'Leg press',
    'Móc đùi cáp đứng': 'Standing cable leg curl',
    'Đá đùi máy (leg extension)': 'Leg extension',
    'Kiễng gót trên máy đạp đùi': 'Leg press calf raise',
    'Giãn đùi trước và đùi sau': 'Quad & hamstring stretch',
    // Bài thay (js/alts.js)
    'Ép cáp ngang ngực (cable fly)': 'Cable fly (mid-chest)',
    'Bay tạ đơn ghế phẳng': 'Flat dumbbell fly',
    'Đẩy ngực máy Smith, ghế phẳng': 'Smith machine bench press',
    'Đẩy tạ đơn ghế phẳng': 'Flat dumbbell press',
    'Bay tạ đơn ghế dốc 30°': 'Incline dumbbell fly (30°)',
    'Ép cáp thấp lên cao, một tay': 'Single-arm low-to-high cable fly',
    'Đẩy tạ đơn ghế phẳng + drop set': 'Flat dumbbell press (drop set)',
    'Đẩy ngực máy Smith + drop set': 'Smith machine bench press (drop set)',
    'Đẩy ngực cáp đứng + drop set': 'Standing cable chest press (drop set)',
    'Xoay vai ngoài với dây kháng lực': 'Band external rotation',
    'Xoay vai ngoài tạ đơn, nằm nghiêng': 'Side-lying dumbbell external rotation',
    'Nâng ngang tạ đơn một tay, nghiêng người': 'Leaning single-arm dumbbell lateral raise',
    'Nâng ngang nằm nghiêng trên ghế dốc': 'Side-lying incline lateral raise',
    'Bay ngược cáp chéo': 'Cable reverse fly',
    'Bay ngược tạ đơn gập người': 'Bent-over dumbbell reverse fly',
    'Bay ngược nằm sấp ghế dốc': 'Chest-supported incline reverse fly',
    'Kéo tạ đơn khuỷu cao, nằm sấp ghế dốc': 'Chest-supported high-elbow dumbbell row',
    'Nâng chữ Y nằm sấp ghế dốc': 'Prone incline Y-raise',
    'Đẩy cáp xuống thanh thẳng': 'Straight-bar triceps pushdown',
    'Duỗi tay sau tạ đơn gập người (kickback)': 'Dumbbell triceps kickback',
    'Đẩy ngực tay hẹp máy Smith': 'Smith machine close-grip bench press',
    'Duỗi tay qua đầu, một tạ đơn hai tay': 'Two-hand overhead dumbbell extension',
    'Duỗi tay qua đầu tạ đơn một tay': 'Single-arm overhead dumbbell extension',
    'Kéo tạ đơn một tay tì ghế': 'Single-arm dumbbell row',
    'Kéo tạ đơn nằm sấp ghế dốc': 'Chest-supported incline dumbbell row',
    'Gập người kéo thanh Smith': 'Smith machine bent-over row',
    'Kéo xô cáp một tay, quỳ một gối': 'Half-kneeling single-arm cable pulldown',
    'Kéo tạ đơn qua đầu (pullover)': 'Dumbbell pullover',
    'Kéo cáp thẳng tay một tay': 'Single-arm straight-arm cable pulldown',
    'Cuốn thanh đòn úp tay': 'Reverse barbell curl',
    'Cuốn tạ đơn úp tay': 'Reverse dumbbell curl',
    'Squat máy Smith': 'Smith machine squat',
    'Squat tách chân sau kê ghế (Bulgarian)': 'Bulgarian split squat',
    'Đạp đùi nặng (leg press)': 'Heavy leg press',
    'Squat Smith, chân đặt trước': 'Smith machine squat, feet forward',
    'Bước lùi tạ đơn (reverse lunge)': 'Dumbbell reverse lunge',
    'Móc đùi cáp nằm sấp trên ghế': 'Prone cable leg curl (on bench)',
    'RDL tạ đơn một chân': 'Single-leg dumbbell RDL',
    'Squat tạ đơn trước ngực, gót kê cao': 'Heel-elevated goblet squat',
    'Đạp đùi chân thấp, rộng bằng hông': 'Low, hip-width leg press',
    'Kiễng gót đứng máy Smith': 'Smith machine standing calf raise',
    'Kiễng gót một chân, cầm tạ đơn': 'Single-leg dumbbell calf raise',
    'Gập bụng cáp đứng': 'Standing cable crunch',
    'Gập bụng nằm sàn ôm tạ': 'Weighted floor crunch',
    'Gập xoay cáp chéo (thấp lên cao)': 'Low-to-high cable woodchop',
    'Gập xoay tạ đơn chéo': 'Dumbbell woodchop',
  };
  const M = window.MFT || (window.MFT = {});
  M.EN = EN;
  // Tên tiếng Việt từ h3: "A · Tên bài" hoặc "Tên bài"
  const viOf = h3 => h3.textContent.replace(/^[A-Z] · /, '').trim();
  const sync = (h3, p) => { const en = EN[viOf(h3)]; p.textContent = en || ''; p.hidden = !en; };
  document.querySelectorAll('article h3').forEach(h3 => {
    const p = document.createElement('p'); p.className = 'en'; p.lang = 'en';
    h3.after(p); sync(h3, p);
    new MutationObserver(() => sync(h3, p)).observe(h3, { childList: true, characterData: true, subtree: true });
  });
  // Bảng "Đổi bài": thêm tên tiếng Anh dưới tên từng lựa chọn
  document.querySelectorAll('button[data-alt] b').forEach(b => {
    const en = EN[b.textContent.trim()]; if (!en) return;
    const s = document.createElement('small'); s.className = 'en'; s.lang = 'en'; s.textContent = en; b.after(s);
  });
})();
