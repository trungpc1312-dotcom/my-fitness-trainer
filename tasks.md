# Việc

## Giai đoạn 1 (đang làm)
- [x] Bước 0: khung repo, tách file, test smoke, CI (agent chính)
- [ ] A. PWA + nút 3 màu + phóng to hình — builder A — vùng file: `manifest.webmanifest`, `sw.js`, `icons/`, `js/theme.js`, `js/zoom.js`, thêm CSS cuối `css/app.css` khối `/* A */`, thẻ trong `<head>` + nút trong `.tbi` của `index.html`
- [ ] B. Ghi kg × rep, điền sẵn lần trước — builder B — vùng file: `js/log.js`, khối CSS `/* B */`, chỉnh phần dựng nút set/ô "Thực tế" trong `js/app.js`
- [ ] C. Hình 3D mẫu 3 bài — builder C — vùng file: `js/fig3d.js`, `vendor/`, khối CSS `/* C */`
- [ ] Tester: Playwright 360/390px theo tiêu chí 1–7
- [ ] Reviewer: đối chiếu spec, xếp lỗi

## Giai đoạn 2
- [ ] D (builder D, nhánh feat/d-progress): gợi ý tạ buổi sau — spec mục D, tiêu chí 8–10. Vùng file: `js/log.js` (logic điền sẵn + nhãn), khối CSS `/* D */`, `tests/progress.spec.js`.
- [ ] E (builder E, nhánh feat/e-swap): đổi bài thay thế — spec mục E, tiêu chí 11–12. Vùng file: `js/alts.js` (dữ liệu bài thay), `js/swap.js`, khối CSS `/* E */`, thêm 2 thẻ script trong `index.html`, `sw.js` (ASSETS), `tests/swap.spec.js`. Dùng `MFT.log.rekey[view](exId, key2, e2, L)`, không sửa `js/log.js`.
## Giai đoạn 3
- Sao lưu/xuất/nhập; 3D toàn bộ 44 bài.
## Giai đoạn 4
- Icon chính thức, thử trên điện thoại thật, sửa góp ý.

## Giai đoạn 3
- [x] I (builder I, feat/i-backup): sao lưu/khôi phục — js/backup.js, khối CSS /* I */, chân trang index.html, tests/backup.spec.js.
- [ ] J1 (feat/j1-push): Ngực a,c,d,e + Tay sau a,b,c → js/pose3d/push.js, tests/pose-push.spec.js.
- [ ] J2 (feat/j2-pull): Vai a,c,d,e,f + Lưng a,b,c,d,e,f → js/pose3d/pull.js, tests/pose-pull.spec.js.
- [ ] J3 (feat/j3-legs): Tay trước a,b,c + Chân b,c,d,e,f + Bụng a,b,c,d,e → js/pose3d/legs.js, tests/pose-legs.spec.js.
- [ ] G3 (feat/g3-face): dựng lại khuôn mặt.

## Thứ tự tiếp theo (người dùng đồng ý 22/12)
1. [ ] K2 (feat/k2-look): cơ ngực hình quạt, tóc, mép cổ, gấu quần, khớp ngón tay → ghép integrate, lên link.
2. [ ] Ghép 24 bài Vai/Lưng/Tay trước/Chân/Bụng (nhánh feat/all3d, đã ghép J2+J3 và test tư thế xanh) sau K2. Trước khi lên link sửa:
   - vai|a: cuối động tác tay chưa duỗi hẳn qua đầu; lung/chan/bung dùng J.hold để bàn tay nắm thật.
   - bung|b: đang gập ở hông, nội dung bài yêu cầu cuộn cột sống; chan|b: tạ mới xuống ngang gối; chan|c: hành trình bàn đạp ngắn.
   - taytruoc|b, taytruoc|c, chan|b, chan|e: đầu sát/chạm mép khung hình.
3. [ ] Tay sau a, b, c: sửa da vai trong fig3d.js trước.
4. [ ] Máy tập giống thật hơn. 5. [ ] Giai đoạn 4.
