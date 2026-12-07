# vernissage-clone

Bản dựng lại trang chủ (desktop) của template Framer **Vernissage** (SoloFoundry), gồm UI và hiệu ứng chuyển động, bằng HTML/CSS/JS thuần.

- `site/` — trang chạy được. Xem thử: `cd site && python -m http.server 5180`, mở http://127.0.0.1:5180/
- `scripts/build.mjs` — script đã dùng để dựng `site/index.html` từ HTML gốc; cần `research/source/index.orig.html` (đã xoá khỏi repo) nên hiện không chạy được
- `img/` — ảnh banner gốc; bản đã resize nằm ở `site/assets/img/banner/`

Thiết kế, ảnh mẫu và nội dung mẫu thuộc template Vernissage của SoloFoundry. Tranh banner thuộc về tác giả của tranh.
Smooth scroll dùng [Lenis](https://github.com/darkroomengineering/lenis) (MIT).

## Trạng thái

Trang chỉ còn banner (hero, 2 tranh) — các section bên dưới và footer đã bỏ (2026-12-07).
Trong banner cũng đã bỏ: khung "Now on", thẻ thông tin tranh, con trỏ tròn VIEW (chuột thường).
Còn chạy: preloader, smooth scroll, header, slide 2 tranh, ảnh lệch nhẹ theo chuột.
Chỉ desktop, chưa làm mobile.
