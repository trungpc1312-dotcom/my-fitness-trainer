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
