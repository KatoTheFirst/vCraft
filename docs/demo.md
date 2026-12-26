# Kịch bản demo / vấn đáp

Dữ liệu demo do `npm run db:seed:demo` tạo (xưởng, người dùng, tên công ty đều **hư cấu**). Ảnh và giấy phép: `docs/demo-photo-credits.md`.

## Chuẩn bị

1. PostgreSQL chạy, `.env` có `DATABASE_URL`, `SESSION_SECRET`, `DEMO_PASSWORD`, `QR_SIGNING_SECRET` (≥ 32 byte), `PUBLIC_APP_URL`, `MEDIA_STORAGE_DIR` (đường dẫn tuyệt đối).
2. DB sạch: `npm run db:migrate` rồi `npm run db:seed:demo`. Không chạy `db:seed` cùng lúc (sẽ thêm 2 xưởng minh họa khác). Chạy lại `db:seed:demo` an toàn, không tạo trùng; để về trạng thái ban đầu thì tạo lại DB. Mọi mốc ngày tính từ lúc seed, nên tạo lại DB ngay trước buổi demo.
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

Đơn báo giá có sẵn: `demo-bg-1` đang chào giá (2 xưởng), `demo-bg-2` đã chốt chưa thanh toán (thử thanh toán), `demo-bg-3` đang sản xuất (đã thanh toán mô phỏng), `demo-bg-4` đã giao, `demo-bg-5` 150 lọ gốm trang trí chờ **chia cho hai xưởng** (mỗi xưởng chỉ nhận được 100 và 80).

**Thứ tự diễn:** 1 → 2 → 3 → 5 → 4. Kịch bản 4 **cấm vĩnh viễn** Lam Giang: trang xưởng thành "không tìm thấy", tem QR đã in chỉ còn báo "Tem hợp lệ, nhưng thông tin này không còn được công khai", đơn `demo-bg-10` bị hủy, nên quét tem (kịch bản 2) và diễn kịch bản 5 phải làm trước.

## Kịch bản 1 — Ban quản lý duyệt xưởng

1. Đăng nhập admin → **Quản lý nghệ nhân**, tab "Chờ duyệt": Đồng Xanh. Mở chi tiết, xem ảnh chứng nhận.
2. Bấm **Duyệt**: dòng đổi trạng thái không tải lại trang. Mở `/artisan/dong-xanh` (khi chưa duyệt là 404, sau duyệt là 200).
3. Tab "Đã đăng ký" → lọc trạng thái **Đã khóa** → Nhà Tre: trang công khai `/artisan/nha-tre` đang 404; bấm **Mở khóa** thì xem được. (Muốn cho thấy xưởng bị khóa không tạo được sản phẩm thì đăng nhập Nhà Tre **trước** bước này.)
4. **Tin tức**: menu **Tin tức** của Admin có 9 bài đã đăng (3 bài ghim), 1 bản nháp và 1 bài hẹn giờ. **Viết bài mới** → chọn phân loại, tải ảnh, **Xem trước**, chọn đăng ngay → **Lưu bài viết**; mở `/news` thấy bài. Bản nháp và bài hẹn giờ không hiện ở `/news`.

## Kịch bản 2 — Nghệ nhân tạo lô, in QR; người mua quét

1. Đăng nhập Lam Giang → **Sản phẩm & nhật ký** → chọn "Ấm trà men lam vẽ tay" → tạo lô (số lượng 30) → thêm mốc (có thể kèm ảnh) → **Tải QR PNG/SVG**.
2. Quét QR (hoặc dùng tem in sẵn từ `demo:qr`): trang `/trace/{mã}/{chữ ký}` có huy hiệu "Đã xác thực bởi BQL Làng nghề" và timeline có ảnh.
3. Mở `/products/demo-sp-am-men-lam` để thấy cùng nhật ký trên trang sản phẩm.

## Kịch bản 3 — Người mua: bản đồ, chỉ đường, báo giá, thanh toán

1. `/map`: 4 xưởng đang công khai (Gió Nồm ghi “Hiện không nhận đơn”) (thêm Đồng Xanh và Nhà Tre nếu đã duyệt, mở khóa ở kịch bản 1); chọn xưởng → nút chỉ đường mở Google Maps.
2. Đăng nhập Tuấn → **Yêu cầu báo giá**: tạo yêu cầu mới (chọn phân loại trong danh sách) hoặc mở đơn `demo-bg-1` đang có 2 chào giá, bấm **Chọn xưởng** ở một chào giá.
3. **Thanh toán mô phỏng** (không có tiền thật). Đơn `demo-bg-2` của Hà dùng để thử thanh toán riêng.
4. **Chia đơn (B.1):** đơn 150 lọ gốm trang trí → khối chia đơn: nhập 90 cho Lam Giang, 60 cho men ngọc Sông Hồng → xác nhận. Hai xưởng lần lượt giao phần của mình; Admin xem tiến độ từng xưởng ở **Đơn hàng**.

## Kịch bản 4 — Giữ tiền trung gian và xử lý xưởng (mô phỏng)

Dùng hai xưởng Lam Giang (A) và men ngọc Sông Hồng (B) với đơn `demo-bg-5` (150 lọ, chờ chia). Tiền chỉ là mô phỏng.

1. **Đặt đơn chia:** đăng nhập Tuấn → đơn 150 lọ → bấm **Rẻ nhất** để điền sẵn, sửa lại 90 cho Lam Giang, 60 cho Sông Hồng → **Đặt theo cách chia này**.
2. **Thanh toán:** bấm **Thanh toán …**, chọn cách trả, rồi **Tôi đã thanh toán (mô phỏng)**. Mỗi xưởng có một khoản "Hệ thống đang giữ"; đăng nhập xưởng thấy "Khách đã thanh toán…".
3. **Nghi ngờ xưởng A:** Admin → hồ sơ Lam Giang → **Ngừng nhận đơn** (ghi lý do). Trang công khai của xưởng ghi "Xưởng hiện không nhận đơn", không có lý do.
4. **Cấm xưởng A:** **Cấm**, gõ lại tên xưởng. Phần của A được hoàn ngay; trang hồ sơ có "Lịch sử xử lý".
5. **Xưởng B vẫn làm:** Sông Hồng **Bắt đầu sản xuất** → **Xác nhận đã giao hàng**. Đơn hiện "Đã giao, chờ xác nhận", tiền vẫn giữ.
6. **Người mua xác nhận:** Tuấn bấm **Đã nhận hàng** → hộp xác nhận ghi tên xưởng và số tiền → B nhận tiền, đơn "Hoàn tất một phần". **Tạo yêu cầu mới cho phần thiếu** tạo bản nháp 90 lọ (chỉ một lần).
7. Xưởng B → **Doanh số** chỉ tính tiền đã giải ngân; Admin → **Tổng quan** mục "Tiền mô phỏng".

Cấm là không mở lại được: muốn diễn lại thì tạo lại DB demo.

**Đơn dựng sẵn cho trang Đơn hàng của Admin:** `demo-bg-7` đã giao quá 7 ngày nên tự giải ngân khi có người mở trang đơn hàng, `demo-bg-8` có khiếu nại, `demo-bg-9` đơn chia đang giữ tiền, `demo-bg-10` quá hẹn chưa giao (kịch bản 5), `demo-bg-11` mới giao hôm qua, chờ xác nhận, `demo-bg-12` giao đã 5 ngày, còn 2 ngày thì tự giải ngân (dòng đếm ngày hiện ở cả ba vai), `demo-bg-6` thuộc xưởng Gió Nồm (`nam.gionom.demo@example.test`, hiện không nhận đơn).

Kịch bản này có test trình duyệt: `tests/browser/escrow.spec.ts`.

## Kịch bản 5 — Quá hẹn chưa giao (mô phỏng)

Quy tắc tự giải ngân: đủ 7 ngày từ lúc xưởng báo giao (hoặc từ lúc trả tiền, nếu trả sau khi giao), khách không xác nhận và không khiếu nại. Hệ thống không có tác vụ chạy nền: việc này xảy ra khi có người mở trang đơn hàng hoặc doanh số.

Dùng đơn dựng sẵn `demo-bg-10` (30 chậu men rạn, Lam Giang, đã trả, quá ngày hẹn 3 ngày).

1. **Người mua khiếu nại:** đăng nhập Hà → **Yêu cầu báo giá** → mở đơn 30 chậu men rạn: thấy "Đã quá ngày xưởng hẹn hoàn thành". Mở **Báo chưa nhận hàng**, ghi chú, gửi. Tiền vẫn giữ, không tự hoàn.
2. **Xưởng thấy:** đăng nhập Lam Giang → **Yêu cầu báo giá** → cùng đơn: có ghi chú khiếu nại, vẫn báo giao được (đừng bấm nếu muốn diễn bước 3 là hoàn tiền cho hàng chưa giao).
3. **Admin quyết định:** **Đơn hàng** → lọc **Có khiếu nại** → ghi lý do → **Hoàn tiền cho người mua** → **Xác nhận hoàn tiền** trong hộp hỏi lại. Đơn chuyển "Đã hủy", người mua thấy khoản đã hoàn.

Nếu trạng thái đổi sau khi admin mở trang (ví dụ xưởng vừa báo giao), lệnh bị từ chối "Đơn vừa thay đổi"; bấm **Tải lại** rồi quyết định.

## Ca biên nên cho thấy

- **Tem giả:** sửa một ký tự cuối URL của QR → "Tem không hợp lệ hoặc đã bị chỉnh sửa", không huy hiệu. `/trace/{mã}` không chữ ký → "Tem chưa có chữ ký xác thực".
- **Trái quyền:** đăng nhập người mua rồi mở `/admin/workshops` → bị chuyển về dashboard; gọi `PATCH /api/v1/admin/workshops/{id}` → 403. Xưởng Đồng Xanh (chờ duyệt) hoặc Nhà Tre (khóa) tạo sản phẩm → 403 (làm trước khi duyệt/mở khóa ở kịch bản 1).
- **Upload độc hại:** đổi đuôi `.exe` thành `.jpg` hoặc tải SVG → 415; ảnh > 5 MiB → 413.
- **XSS:** nhập `<script>alert(1)</script>` vào tên sản phẩm hoặc mô tả báo giá; trang hiển thị dạng chữ, không chạy mã. Phân loại ngoài danh sách bị từ chối.
- Toàn bộ ca biên tự động: `docs/edge-testing.md`.

## Giới hạn đã biết (nói trước)

- **B.1:** Người mua tự chia; **Rẻ nhất** và **Xong sớm nhất** chỉ điền sẵn. Admin không chia thay, chỉ **Mời thêm xưởng** khi các xưởng đã chào chưa đủ số lượng, và xử lý khiếu nại.
- **Xử lý xưởng:** “Hiện không nhận đơn” vẫn làm đơn cũ; “Tạm khóa” thì đơn đứng yên và tiền giữ nguyên (chưa sản xuất thì người mua **Chọn lại xưởng** được, kể cả đã trả); “Cấm” là vĩnh viễn, phần chưa giao được hoàn.
- **Giữ tiền:** xưởng không giao thì người mua chỉ khiếu nại được sau ngày xưởng hẹn hoàn thành, và Ban quản lý quyết định; không tự hoàn. Không có cọc, giải ngân theo giai đoạn, phí sàn.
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
