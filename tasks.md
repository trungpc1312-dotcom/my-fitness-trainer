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
