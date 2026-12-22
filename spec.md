# Đặc tả My Fitness Trainer

Người dùng: một người, điện thoại, lưu trên máy, không đăng nhập. PWA cài lên màn hình chính, chạy offline. Tên đầy đủ "My Fitness Trainer", tên dưới icon "Fitness".

Giữ nguyên từ trang cũ: 7 tab, nội dung bài tập, hình chuyển động theo nhịp, mức tạ theo set, đồng hồ nghỉ như hiện tại, chế độ tập, lịch tuần. Không làm: màn Hôm nay, đồng hồ nâng cấp, lịch sử và biểu đồ, màn Cài đặt riêng.

## Giai đoạn 1

### A. PWA + màu + phóng to (builder A)
- `manifest.webmanifest`: name "My Fitness Trainer", short_name "Fitness", display standalone, theme/background #16181D, icon 192, 512, maskable 512, apple-touch-icon 180.
- `sw.js`: cache toàn bộ file app (kể cả font Google nếu tải được, có phương án dự phòng font hệ thống) để chạy offline; đổi phiên bản cache khi file đổi.
- Nút nhỏ trên thanh tab (cạnh "Chế độ tập") mở bảng chọn 3 màu: Đỏ cam #FF4D2E (mặc định), Vàng chanh #D4E600, Thép xám #64748B. Đổi biến `--hot`, `--hot2` và mọi điểm nhấn kể cả hình SVG và marker mũi tên. Với vàng chanh, chữ trên nền màu nhấn đổi sang tối (#16181D). Lưu lựa chọn (`MFT.save('theme')`).
- Chạm vào hình chuyển động → hình phóng to hết chiều ngang màn hình (lớp phủ trong luồng trang hoặc mở rộng tại chỗ), chạm lần nữa hoặc nút Đóng → thu lại. Hình vẫn chạy.

### B. Ghi kg × rep (builder B)
- Mỗi set có ô kg và ô rep nhỏ gọn (bấm vào nút set để mở hoặc hiện ngay cạnh); bấm Xong set như cũ thì lưu `{ngày, tab, bài, set, kg, rep}`.
- Lưu theo ngày (YYYY-MM-DD theo giờ máy). Lần tập sau, các ô điền sẵn số của lần gần nhất cho đúng bài và đúng set; nếu chưa có thì điền mức tạ đề xuất và rep thấp nhất của khoảng rep.
- Ô "Thực tế" cũ được thay bằng phần ghi này. Bài tạ đòn nhập kg mỗi bên giống nút set.
- Dữ liệu qua `MFT.load/MFT.save`, khoá `log`.

### C. Hình 3D mẫu (builder C)
- 3 bài: Ngực B (đẩy ngực tạ đòn), Vai B (nâng tạ sang ngang), Chân A (squat tạ đòn).
- Người 3D có khối (thân, ngực, vai, tay, đùi có độ dày), đổ bóng nhẹ, dụng cụ 3D (ghế, thanh đòn có đĩa, tạ đơn). Cơ chính tô màu nhấn đậm, cơ phụ nhạt; chạm vào cơ hiện tên cơ.
- Chuyển động theo đúng nhịp `tp` của bài; vuốt ngang để xoay, nút nhanh: Trước / Bên / Trên. Mở sẵn ở góc như hình 2D hiện tại.
- Chạy offline (thư viện để trong `vendor/`), ~30 khung/giây trên điện thoại tầm trung; khi không có WebGL hoặc bật giảm chuyển động thì giữ hình 2D cũ.
- Đổi được giữa 3D và 2D bằng một nút nhỏ trên hình.

## Tiêu chí nghiệm thu giai đoạn 1
1. Khi chọn "Thêm vào màn hình chính" thì có icon "Fitness", mở lên không còn thanh trình duyệt.
2. Khi tắt mạng rồi mở app thì 7 tab và hình chuyển động vẫn chạy.
3. Khi chạm nút màu và chọn vàng chanh thì mọi điểm nhấn đổi sang vàng chanh, chữ trên nút đổi sang màu tối; tắt và mở lại app vẫn giữ màu đó.
4. Khi nhập 15 kg × 8 rep cho set 1 bài đẩy ngực tạ đòn rồi bấm Xong, thì lần tập sau set 1 điền sẵn 15 kg × 8.
5. Khi bấm Xong một set thì đồng hồ nghỉ chạy như trang cũ.
6. Khi chạm vào hình chuyển động thì hình phóng to hết chiều ngang, chạm lần nữa thì thu lại.
7. Với 3 bài mẫu 3D: khi vuốt ngang trên hình thì hình xoay quanh người tập, dụng cụ xoay theo; chạy mượt trên điện thoại tầm trung.

## Giai đoạn 2 (chờ duyệt)

### D. Gợi ý tạ buổi sau
- Chỉ tính set làm việc (bỏ set khởi động K1, K2) của bài có ghi kg × rep.
- Tăng: 2 buổi liền, mọi set làm việc đạt rep trên của khoảng rep → buổi sau điền sẵn kg mới, rep về mức dưới.
- Bước tăng theo dụng cụ: tạ đòn +1,25 kg mỗi bên; tạ đơn +2 kg; máy/cáp +5 kg. Bài không tạ (hít xà, plank…) tăng rep/giây thay cho kg.
- Thiếu: 2 buổi liền có set dưới rep dưới → buổi sau giảm 10% (làm tròn theo bước dụng cụ). 1 buổi thiếu thì giữ tạ.
- Nhãn cạnh ô: "↑ tăng tạ", "↓ giảm tạ", "giữ tạ". Chạm nhãn hiện lý do một câu.
- Người dùng sửa ô thì dùng số người dùng nhập.

### E. Đổi bài thay thế
- Mỗi bài dùng máy, cáp hoặc tạ đòn có nút "Đổi bài" mở 2–3 bài thay cùng nhóm cơ, dùng dụng cụ phòng tập có (tạ đòn, ghế dốc, tạ đơn, cáp, máy).
- Bài thay có tên, form, hít thở, khoảng rep, mức tạ gợi ý; hình dùng hình bài gốc gần nhất nếu chưa có hình riêng.
- Chỉ đổi hôm nay; hôm sau quay lại bài gốc. kg × rep của bài thay lưu riêng, lần sau chọn lại bài đó thì điền sẵn số của bài đó.

## Tiêu chí nghiệm thu giai đoạn 2
8. Khi 2 buổi liền đẩy ngực tạ đòn cả 3 set đạt 8 rep (khoảng 6–8) ở 15 kg mỗi bên, thì buổi sau set làm việc điền sẵn 16,25 kg × 6 và nhãn "↑ tăng tạ".
9. Khi chỉ 1 buổi đạt rep trên, thì buổi sau vẫn 15 kg, nhãn "giữ tạ".
10. Khi 2 buổi liền có set dưới 6 rep ở 15 kg, thì buổi sau điền 13,75 kg, nhãn "↓ giảm tạ".
11. Khi bấm "Đổi bài" ở bài máy ép ngực và chọn bài thay, thì thẻ hiện bài thay với form, hít thở, ô kg × rep; hôm sau thẻ trở lại bài gốc.
12. Khi chọn lại bài thay đó vào buổi khác, thì ô điền sẵn số lần trước của bài thay.

### F. Hình 3D giải phẫu thật (người dùng chọn 06/12: kiểu B, dữ liệu miễn phí)
- Thay người khối của 3 bài mẫu 3D (Ngực B, Vai B, Chân A) bằng cơ thể giải phẫu từ BodyParts3D 4.0 (CC BY 4.0, ghi nguồn trong app).
- Tự dựng thêm cơ xô (bộ dữ liệu không có), bám từ cánh tay trên xuống cột sống ngực dưới, thắt lưng, mào chậu.
- Gắn khung xương theo engine tư thế hiện có: hình chạy đúng nhịp `tp`, tay cầm đúng tạ, chân trên sàn.
- Giảm chi tiết để chạy ~30 khung/giây trên điện thoại tầm trung; dữ liệu mô hình ≤ 3 MB khi nén, nằm trong `vendor/anat/` và được cache offline.
- Cơ chính tô màu nhấn, cơ phụ nhạt, chạm vào cơ hiện tên tiếng Việt. Giữ nút Trước/Bên/Trên, 2D/3D, vuốt xoay.
- Máy không đủ sức (không WebGL2, giảm chuyển động) thì giữ hình 2D như hiện tại.

Tiêu chí:
13. Khi mở 3 bài mẫu thì hình 3D là cơ thể giải phẫu, nhìn từ sau thấy rõ cơ thang, cơ xô, vai sau, cơ dựng sống, mông.
14. Khi hình chạy hết một lượt thì tay vẫn cầm tạ, chân không trôi khỏi sàn, cơ không bị rách hay kéo dài bất thường ở vai, hông, gối.
15. Khi chạm vào cơ chính thì hiện tên cơ tiếng Việt và "cơ chính".

### G. Nhân vật có da thịt kiểu hình mẫu (người dùng chốt 06/12)
- Da phủ toàn thân, bám theo lớp cơ: dáng săn chắc ít mỡ, bụng 6 múi, vai rộng eo gọn (chữ V). Nhân vật tự dựng, không sao chép nhân vật/thương hiệu có sẵn.
- Quần short tối màu, chân trần. Nền theo giao diện app (sáng/tối).
- Cơ chính tô đỏ có vân thớ trên da, cơ phụ đỏ nhạt; còn lại màu da. Chạm cơ vẫn hiện tên.
- Mặt, tóc như người thật; sửa vệt hồng ở mắt, môi nhô, ngón tay lộ xương.
- Làm trước cho 3 bài mẫu; dữ liệu mô hình tổng ≤ 2 MB khi nén; vẫn mượt trên điện thoại.

Tiêu chí:
16. Khi mở 3 bài mẫu thì nhân vật có da, quần short, không lộ xương hay thớ cơ xám; nhìn thấy rõ ngực, bụng, vai, lưng qua da.
17. Khi xem bài nào thì cơ chính của bài đó đỏ có vân thớ, cơ phụ đỏ nhạt; đổi màu nhấn app không làm đổi màu đỏ này.
18. Khi hình chạy hết một lượt thì da và quần không rách, không xuyên tạ/ghế, tay cầm đúng tạ.

### Chốt thêm 06/12 tối
- Smith: bước tăng như tạ đòn (+1,25 kg/bên).
- Cáp/máy nhẹ: nếu mức tạ hiện tại < 20 kg (mỗi bên hoặc tổng) thì bước tăng/giảm 2,5 kg; từ 20 kg trở lên giữ +5 kg.
- Sửa các lỗi nhỏ GĐ2 a–f: (a) đồng hồ nghỉ và dòng "tiếp theo" dùng tên bài thay khi đang đổi bài; (b) ép cáp thấp lên: thay bài máy bướm bằng bài thay nhắm ngực trên; (c) "đạp đùi hẹp": form thống nhất "chân rộng bằng hông"; (d) thanh Smith thống nhất trừ 15 kg; (e) đạp đùi nặng hạ còn 1,0 × cân nặng/bên; (f) khởi động xoay vai ngoài với cáp có nút đổi bài (thay bằng dây kháng lực/tạ đơn nằm nghiêng).
- Nhân vật có da: sửa mặt gãy khúc + tông da mặt + mép tóc; mảng trắng ở nách; màu đỏ thành khối cơ rõ (không loang); cơ chính nằm dưới quần (đùi trước, mông) thể hiện rõ; vải quần nhăn khi nằm ghế.

## Giai đoạn 3 (người dùng chốt 07/12)

### I. Sao lưu / khôi phục
- Nút "Xuất dữ liệu" tạo 1 file `my-fitness-trainer-YYYY-MM-DD.json` (mọi khoá lưu của app: log kg×rep, set đã xong, đổi bài, màu, cân nặng/1RM, cài đặt 3D). Trên điện thoại dùng chia sẻ/tải xuống.
- Nút "Nhập dữ liệu" chọn file; gộp với dữ liệu trên máy: trùng bài + ngày thì giữ bản ghi mới hơn (theo thời điểm ghi `t`), không mất buổi nào. File sai định dạng → báo lỗi, không đổi gì.
- Đặt ở chân trang (không thêm màn hình Cài đặt riêng). Chữ tiếng Việt, nút ≥44px.

### J. Hình 3D cho mọi bài chính
- 30 bài chính còn lại (bỏ khởi động `w`, giãn cơ `z` và nguc.f, taysau.d) có hình 3D nhân vật có da như 3 bài mẫu, đúng động tác, đúng nhịp `tp`, đúng cơ chính/phụ theo nội dung bài.
- Dụng cụ vẽ đơn giản, đúng hình dáng (cột cáp, máy, ghế dốc, xà đơn, ghế La Mã, máy đạp đùi…). Khai báo trong `js/pose3d/*.js` qua `window.MFT3D_Q` (xem chú thích trong js/fig3d.js và js/pose3d/eq.js).

Tiêu chí:
19. Khi bấm Xuất rồi xoá dữ liệu và Nhập lại file thì mọi số kg×rep, đổi bài, màu, cân nặng trở lại như cũ.
20. Khi Nhập file vào máy đã có buổi khác thì có đủ buổi của cả hai; trùng ngày thì giữ bản mới hơn.
21. Khi Nhập file hỏng thì hiện báo lỗi tiếng Việt, dữ liệu không đổi.
22. Khi mở bất kỳ bài chính nào thì có hình 3D chạy đúng động tác, tay cầm đúng dụng cụ, chân trên sàn/bệ, không xuyên ghế/máy, check() = 0.
23. Khi chạm cơ chính của bài thì hiện đúng tên + "cơ chính".

### K. Nhân vật 3D giống người thật — đợt 1 + 2 (người dùng chọn 13/12, chỉ 5 bài Ngực)
Đợt 1 — động tác, bàn tay, cơ:
1. Ép cáp (nguc|d) cuối động tác: tay gần duỗi (khuỷu hơi cong), hai tay gặp nhau ngang cằm–ngực trên, cách mặt ~35–45 cm; có tay cầm chữ D ở đầu cáp.
2. Máy bướm (nguc|a): khuỷu hơi cong cố định suốt động tác, hai tay gặp nhau trước ngực ở khoảng một sải tay (không ép sát bụng).
3. Đẩy ngực tạ đòn (nguc|b): đo lại độ rộng tay nắm, chuẩn ~1,5 lần bề rộng vai; cẳng tay gần thẳng đứng ở đáy.
4. Bàn tay nắm thật: ngón gập ôm quanh tay cầm/thanh, ngón cái khoá, tay cầm không xuyên lòng bàn tay (cả 5 bài).
5. Cơ ngực lớn hình quạt: thớ toả từ xương ức/xương đòn hội tụ về nách–đầu xương cánh tay; có ranh giới bó đòn/bó ức, rãnh giữa ngực, nếp dưới ngực; mép vùng tô mượt (không răng cưa).
6. Vân/màu vai trước không loang xuống bắp tay.
Đợt 2 — da, ánh sáng, mặt, tóc, quần:
7. Bóng đổ mềm trên người (tay đổ bóng lên ngực…) + bóng tối ở khe (nách, rãnh cơ, dưới ngực).
8. Da có sắc độ (má, môi, khớp ửng hơn), hơi bóng nhẹ như da thật.
9. Mặt dựng lại, biểu cảm tập trung (không hoảng hốt), cân đối.
10. Tóc có lớp, mép tóc mềm.
11. Quần là ống vải liền, có viền gấu, không lỗ hở, không tách khỏi da khi nằm ghế.
Ràng buộc: vẫn mượt trên điện thoại (tham chiếu: người dùng thấy bản hiện tại mượt); dữ liệu ≤ 2,5 MB gzip; nền sáng/tối đều đẹp.

Tiêu chí:
24. Khi xem 5 bài Ngực ở đầu và cuối động tác thì tư thế đúng các mục 1–3, bàn tay ôm tay cầm (mục 4).
25. Khi nhìn cận ngực thì cơ ngực có hình quạt, thớ hội tụ về nách, mép mượt, có rãnh giữa và nếp dưới.
26. Khi so ảnh trước/sau thì có bóng đổ trên người, da có sắc độ, mặt/tóc/quần sửa đủ mục 9–11.

## Đợt sửa sau review 23/12 (người dùng chọn: B, C, E và toàn bộ 3D; KHÔNG chọn A đồng hồ nghỉ theo giờ thật, D ô set, F set tiếp theo)

### L. Giao diện
- B: "Buổi mới" khi đã có set ghi hôm nay thì hỏi lại ngay tại chỗ (Xoá / Giữ lại), chưa có gì thì không hỏi.
- C: thanh tab thấy đủ 7 tab cùng lúc ở 360px, mỗi tab ≥ 44px. Mở app không kèm #tab: vào tab theo lịch (T2 Ngực, T3 Lưng, T4 Vai, T5 Chân, T6 Ngực, T7 Tay trước, CN tab dùng gần nhất); mở lại trong cùng ngày thì về tab đang xem.
- E: thẻ bài ngắn hơn, ô set gần hình hơn; nút hình gom một hàng; "Đổi bài" cùng hàng tiêu đề; không mất nội dung.

### M. Cơ thể cân đối + 3D
- M1 cân đối (cao 174 cm, mục tiêu chu vi cm): bắp tay giữa 35–37, cẳng tay lớn nhất 29–31, đùi lớn nhất 57–60, giữa đùi 51–54, bắp chân 37–39, cổ 38–40, ngực 102–106, eo 76–80, hông 95–99, rộng vai (bề ngang delta) 49–51. Dáng tự nhiên, không phồng như bong bóng.
- M2: móc đùi cáp chỉ tô chân đang móc. M3: vai trước thấy đỏ từ phía trước ở đẩy vai; nách không nếp sẫm. M4: nút "Trước" ở mọi bài phải thấy người và cơ chính (đổi sang chéo nếu máy che). M5: vai|b, chan|a dùng J.hold. M6: ghế dốc hai tạ ngang bằng. M7: 3D cho Tay sau a, b, c.
