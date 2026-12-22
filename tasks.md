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

## Thứ tự tiếp theo (cập nhật 23/12)
1. [x] K2: cơ ngực, tóc, cổ, quần, khớp ngón tay (SW v16).
2. [x] 24 bài 3D Vai/Lưng/Tay trước/Chân/Bụng + kho khung WebGL dùng chung (SW v17).
3. [ ] Da vai khi tay quá đầu (fig3d.js: khung vai) — vai|a vai trước không thấy đỏ từ phía trước, nách có nếp sẫm; làm trước Tay sau.
4. [ ] Tay sau a, b, c. 5. [ ] vai|b, chan|a dùng J.hold như các bài khác. 6. [ ] Máy tập giống thật hơn. 7. [ ] Giai đoạn 4.
