# My Fitness Trainer — luật làm việc

PWA hướng dẫn tập gym cho một người (Trung), dùng trên điện thoại, tiếng Việt. Không framework, không bước build: HTML + CSS + JS thuần, mở `index.html` là chạy.

## Cấu trúc
- `index.html` — khung trang, 7 tab (Ngực, Vai, Tay sau, Lưng, Tay trước, Chân, Bụng).
- `css/app.css` — giao diện. Màu nhấn qua biến `--hot` (và `--hot2` nền nhạt).
- `js/app.js` — dữ liệu bài tập, engine hình 2D, đồng hồ nghỉ, chế độ tập. Hết file có `window.MFT` và sự kiện:
  - `mft:ready` khi trang dựng xong.
  - `mft:set` khi bấm một nút set: `detail = {view, ex, i, done, btn}`.
- Module mới để file riêng trong `js/` và nạp sau `js/app.js` trong `index.html`.

## Luật
- Mọi dữ liệu lưu qua `MFT.load/MFT.save` (tự thêm tiền tố `test:` khi URL có `?test`). Test luôn mở `/?test`, không bao giờ chạm dữ liệu thật.
- Chữ trên giao diện tiếng Việt có dấu, câu ngắn. Nút ≥ 44px. Không có lỗi JS trong console.
- Không đổi nội dung bài tập (set, rep, nhịp, mức tạ) nếu đặc tả không yêu cầu.
- Viết test trước (Playwright, `tests/*.spec.js`), rồi mới sửa. `npm test` xanh mới nộp.
- Mỗi agent chạy test trên cổng riêng: `PW_PORT=43xx npm test`.
- Không đẩy lên nhánh `main` khi người dùng chưa nói "đồng ý".

## Lệnh
- `npm test` — chạy toàn bộ test (khổ 360px và 390px; CI thêm iPhone Safari).
- `npm run serve` — chạy thử ở http://127.0.0.1:4173

## Mức lỗi
- **Nặng**: sai dữ liệu, mất dữ liệu, app không mở được, lỗi JS, sai so với tiêu chí nghiệm thu.
- **Vừa**: tính năng chạy nhưng khó dùng trên điện thoại, chữ/nút che nhau, thiếu trạng thái.
- **Nhẹ**: câu chữ, khoảng cách, màu chưa đẹp.
Agent tự sửa Nặng + Vừa. Nhẹ thì liệt kê cho người dùng chọn.

## Điều kiện "Xong"
Test xanh ở 360px và 390px, đối chiếu đủ tiêu chí "Khi… thì…" trong `spec.md`, reviewer không còn lỗi Nặng/Vừa.

## Bài học
- Firestore không lưu mảng lồng mảng (từ dự án trước; app này chưa dùng Firestore).
- Không đổi khổ màn hình trong test iPhone Safari giả lập.
- Trước khi đẩy lên `main`: fetch lại `main`, ghép, chạy lại test rồi mới đẩy.
- Ghép xung đột kiểu "nối thêm" (giữ cả hai bên) có thể làm sống lại dòng CSS cũ đã xoá — ghép xong phải rà lại diff.
- Cảm ứng không bắn `click` sau khi vuốt: cờ chặn click phải tự xoá ở lần `pointerdown` kế tiếp.
- Bộ test đầy đủ ~20 phút với 1 worker: chạy nền phải đặt timeout dài (hoặc `--workers=3`). Test `explore.spec.js:315` (thanh đồng hồ) chập chờn khi chạy song song nặng; chạy riêng thì xanh.
- Mô hình giải phẫu dựng lại bằng `node tools/anat/build.mjs <thư mục BodyParts3D>`; dữ liệu thô không commit.
- Trình duyệt chỉ giữ một số khung WebGL (Chrome 16): mọi hình 3D dùng chung kho khung trong `js/fig3d.js` (`setup/release`), không tạo renderer riêng cho từng hình.
