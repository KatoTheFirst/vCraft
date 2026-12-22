# Kịch bản demo / vấn đáp

Dữ liệu demo do `npm run db:seed:demo` tạo (xưởng, người dùng, tên công ty đều **hư cấu**). Ảnh và giấy phép: `docs/demo-photo-credits.md`.

## Chuẩn bị

1. PostgreSQL chạy, `.env` có `DATABASE_URL`, `SESSION_SECRET`, `DEMO_PASSWORD`, `QR_SIGNING_SECRET` (≥ 32 byte), `PUBLIC_APP_URL`, `MEDIA_STORAGE_DIR` (đường dẫn tuyệt đối).
2. DB sạch: `npm run db:migrate` rồi `npm run db:seed:demo`. Không chạy `db:seed` cùng lúc (sẽ thêm 2 xưởng minh họa khác). Chạy lại `db:seed:demo` an toàn, không tạo trùng; để về trạng thái ban đầu thì tạo lại DB.
3. `npm run build` rồi `npm start`.
4. In tem: `npm run demo:qr`, mở `demo-output/qr-sheet.html`, in A4. QR mã hóa `PUBLIC_APP_URL`; muốn quét bằng điện thoại thì đặt URL điện thoại truy cập được (IP LAN) **rồi chạy lại** `demo:qr`. Đăng nhập qua `http://localhost:3000` trên máy chủ (cookie `Secure` ở chế độ production không giữ phiên qua `http://<IP>`).

## Tài khoản (mật khẩu lấy từ biến `DEMO_PASSWORD`)

| Vai trò   | Email                            | Ghi chú                                                          |
| --------- | -------------------------------- | ---------------------------------------------------------------- |
| Admin     | `admin.demo@example.test`        | Ban quản lý                                                      |
| Nghệ nhân | `quy.lamgiang.demo@example.test` | Xưởng gốm Lam Giang, đã duyệt, đang mở                           |
| Nghệ nhân | `thu.mengoc.demo@example.test`   | Xưởng men ngọc Sông Hồng, đã duyệt, đang mở                      |
| Nghệ nhân | `duc.cucvang.demo@example.test`  | Xưởng gốm Cúc Vàng, đã duyệt, đang nghỉ                          |
| Nghệ nhân | `mai.dongxanh.demo@example.test` | Xưởng gốm Đồng Xanh, **chờ duyệt**, có chứng nhận (ảnh minh họa) |
| Nghệ nhân | `long.nhatre.demo@example.test`  | Xưởng gốm Nhà Tre, **bị khóa**                                   |
| Người mua | `tuan.quaviet.demo@example.test` | Hoàng Minh Tuấn                                                  |
| Người mua | `ha.traquan.demo@example.test`   | Nguyễn Thu Hà                                                    |

Tọa độ xưởng là điểm OpenStreetMap thật trên đường/khu vực Bát Tràng (Đường Chợ Gốm, Đường Giang Cao, cổng làng Kim Lan, cụm công nghiệp làng nghề), không phải địa chỉ cơ sở thật.

Đơn báo giá có sẵn: `demo-bg-1` đang chào giá (2 xưởng), `demo-bg-2` đã chốt chưa thanh toán, `demo-bg-3` đang sản xuất (đã thanh toán mô phỏng), `demo-bg-4` đã giao, `demo-bg-5` 150 lọ gốm trang trí chờ **chia cho hai xưởng** (mỗi xưởng chỉ nhận được 100 và 80).

## Kịch bản 1 — Ban quản lý duyệt xưởng

1. Đăng nhập admin → **Quản lý nghệ nhân**, tab "Chờ duyệt": Đồng Xanh. Mở chi tiết, xem ảnh chứng nhận.
2. Bấm **Duyệt**: dòng đổi trạng thái không tải lại trang. Mở `/artisan/dong-xanh` (khi chưa duyệt là 404, sau duyệt là 200).
3. Tab "Đã đăng ký" → lọc trạng thái tạm khóa → Nhà Tre: trang công khai `/artisan/nha-tre` đang 404; bấm **Mở khóa** thì xem được. (Muốn cho thấy xưởng bị khóa không tạo được sản phẩm thì đăng nhập Nhà Tre **trước** bước này.)
4. **Tin tức**: menu **Tin tức** của Admin có 4 bài đã đăng (1 bài ghim), 1 bản nháp và 1 bài hẹn giờ. **Viết bài mới** → chọn phân loại, tải ảnh, **Xem trước**, chọn đăng ngay → **Lưu bài viết**; mở `/news` thấy bài. Bản nháp và bài hẹn giờ không hiện ở `/news`.

## Kịch bản 2 — Nghệ nhân tạo lô, in QR; người mua quét

1. Đăng nhập Lam Giang → **Sản phẩm & nhật ký** → chọn "Ấm trà men lam vẽ tay" → tạo lô (số lượng 30) → thêm mốc (có thể kèm ảnh) → **Tải QR PNG/SVG**.
2. Quét QR (hoặc dùng tem in sẵn từ `demo:qr`): trang `/trace/{mã}/{chữ ký}` có huy hiệu "Đã xác thực bởi BQL Làng nghề" và timeline có ảnh.
3. Mở `/products/demo-sp-am-men-lam` để thấy cùng nhật ký trên trang sản phẩm.

## Kịch bản 3 — Người mua: bản đồ, chỉ đường, báo giá, thanh toán

1. `/map`: 3 xưởng đang công khai (thêm Đồng Xanh và Nhà Tre nếu đã duyệt, mở khóa ở kịch bản 1); chọn xưởng → nút chỉ đường mở Google Maps.
2. Đăng nhập Tuấn → **Yêu cầu báo giá**: tạo yêu cầu mới (chọn phân loại trong danh sách) hoặc mở đơn `demo-bg-1` đang có 2 chào giá, bấm **Chọn xưởng** ở một chào giá.
3. **Thanh toán mô phỏng** (không có tiền thật). Đơn `demo-bg-2` của Hà dùng để thử thanh toán riêng.
4. **Chia đơn (B.1):** đơn 150 lọ gốm trang trí → khối chia đơn: nhập 90 cho Lam Giang, 60 cho men ngọc Sông Hồng → xác nhận. Hai xưởng lần lượt giao phần của mình; Admin xem tiến độ từng xưởng ở **Đơn hàng**.

## Ca biên nên cho thấy

- **Tem giả:** sửa một ký tự cuối URL của QR → "Tem không hợp lệ hoặc đã bị chỉnh sửa", không huy hiệu. `/trace/{mã}` không chữ ký → "Tem chưa có chữ ký xác thực".
- **Trái quyền:** đăng nhập người mua rồi mở `/admin/workshops` → bị chuyển về dashboard; gọi `PATCH /api/v1/admin/workshops/{id}` → 403. Xưởng Đồng Xanh (chờ duyệt) hoặc Nhà Tre (khóa) tạo sản phẩm → 403 (làm trước khi duyệt/mở khóa ở kịch bản 1).
- **Upload độc hại:** đổi đuôi `.exe` thành `.jpg` hoặc tải SVG → 415; ảnh > 5 MiB → 413.
- **XSS:** nhập `<script>alert(1)</script>` vào tên sản phẩm hoặc mô tả báo giá; trang hiển thị dạng chữ, không chạy mã. Phân loại ngoài danh sách bị từ chối.
- Toàn bộ ca biên tự động: `docs/edge-testing.md`.

## Giới hạn đã biết (nói trước)

- **B.1:** Admin chỉ xem đơn và tiến độ, không chia thay người mua.
- **Đ-3:** nếu xưởng đã được chốt bị khóa khi đơn mới ở "Đã chốt xưởng" (chưa sản xuất, chưa thanh toán mô phỏng), người mua bấm **Chọn lại xưởng** để mở lại chào giá. Đơn đã ở "Đang sản xuất" hoặc đã thanh toán mô phỏng (kể cả phần của một xưởng trong đơn chia) thì vẫn dừng cho tới khi xưởng được mở khóa; trang kiểm duyệt cảnh báo số đơn dở dang trước khi khóa.
- Chữ ký HMAC chống tem làm giả/sửa mã, **không chống sao chép nguyên một tem thật** dán lên hàng khác.
- Thanh toán chỉ mô phỏng.
- Ảnh hiện vật bảo tàng dùng minh họa sản phẩm (xem credits), không phải hàng của xưởng hư cấu.

## Danh sách kiểm trước buổi vấn đáp

- [ ] `.env` đủ biến (mục Chuẩn bị); `QR_SIGNING_SECRET` giữ nguyên giữa lúc in tem và lúc demo.
- [ ] Tạo lại DB, `db:migrate`, `db:seed:demo`; đăng nhập thử 3 vai trò.
- [ ] `npm run build`, `npm start`; mở `/`, `/map`, `/products`.
- [ ] `PUBLIC_APP_URL` đúng địa chỉ điện thoại truy cập được; chạy `npm run demo:qr`, in `demo-output/qr-sheet.html`.
- [ ] Điện thoại và máy cùng Wi-Fi, mở cổng 3000 trên tường lửa (hướng dẫn trong `.hoangan/PROGRESS.md`, phiên 5); quét thử 1 tem.
- [ ] Có Internet (bản đồ OpenStreetMap tải từ mạng).
- [ ] Mở sẵn tab: admin, nghệ nhân, người mua (trình duyệt riêng hoặc ẩn danh để khỏi lẫn phiên).
