# Kiểm thử biên và bảo mật đầu vào (8.2, phần 1)

Bộ test nằm ở `tests/edge/*.test.ts` và chạy cùng `npm test`. Mỗi phản hồi đi qua một helper chung. Helper này cho test fail nếu gặp mã 500, trang lỗi của khu quản trị, hoặc thông báo lộ stack trace / tên lớp Prisma. Phần 2 của 8.2 (dữ liệu demo, tài khoản demo, kịch bản vấn đáp) nằm ở `docs/demo.md`.

## Cách chạy

1. Dùng một PostgreSQL kiểm thử riêng đã `npm run db:migrate` và `npm run db:seed`.
2. Build và chạy app trỏ vào database đó, với thư mục ảnh riêng và `QR_SIGNING_SECRET`, ghi log ra file:
   `npm run build`, rồi `DATABASE_URL=<db test> MEDIA_STORAGE_DIR=<thư mục ảnh test> PUBLIC_CACHE_SECONDS=0 npx next start -p 3001 > server.log`
   (`PUBLIC_CACHE_SECONDS=0` tắt bộ đệm trang công khai, vì test ghi thẳng vào database)
3. Chạy test với cùng database và cùng thư mục ảnh:
   `TEST_DATABASE_URL=<db test> TEST_BASE_URL=http://localhost:3001 MEDIA_STORAGE_DIR=<thư mục ảnh test> npm test`
4. Quét log server: `grep -E "⨯|Error" server.log` phải không ra dòng nào.

Không có `TEST_DATABASE_URL` thì các test cần database tự skip.

## Kết quả (14/12/2026, PostgreSQL 17, app build production, sau khi gộp `main` mới)

| Lần chạy                       | Kết quả                                                                      |
| ------------------------------ | ---------------------------------------------------------------------------- |
| `npm test` có database         | 128 test: 127 pass, 0 fail, 1 skip (đã sửa Đ-7, không còn skip) |
| Log server sau toàn bộ bộ test | 0 dòng lỗi, không có lỗi chưa xử lý                                          |

Trên `main` ngay sau khi gộp (trước mọi bản sửa): không build được, `npm test` có database không chạy được; 8 test fail khi chỉ sửa dòng lỗi build, xem mục "Lỗi tìm được và đã sửa".

## 1. Upload (`upload.test.ts`)

| Ca                                                                                                             | Mong đợi                              |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| File .exe đổi đuôi .png, SVG (kể cả gửi dưới nhãn image/png), GIF và WebP động, PNG cắt đôi, JPEG gắn nhãn PNG | 415                                   |
| File 0 byte                                                                                                    | 413 (thông báo "từ 1 byte đến 5 MiB") |
| Ảnh > 5 MiB                                                                                                    | 413                                   |
| 7 file trong một lần, không có file, `purpose` lạ                                                              | 400                                   |
| Ảnh 30 megapixel nén còn ~100 KB (decompression bomb)                                                          | 415                                   |
| Body JSON, multipart thiếu boundary                                                                            | 415                                   |
| Multipart hỏng                                                                                                 | 400                                   |
| Một ảnh tốt lẫn một file hỏng                                                                                  | 415, không lưu ảnh nào                |

Sau các ca bị từ chối, xưởng không có `MediaAsset` nào và thư mục ảnh không có file rác. Rate limit (429 ở request thứ 21) và hạn mức (409) đã có trong `tests/upload-quota.test.ts`.

## 2. Truy cập trái quyền (`access.test.ts`)

Mã mong đợi theo vai trò. Cột: khách chưa đăng nhập, buyer, buyer khác, nghệ nhân PENDING, nghệ nhân SUSPENDED, xưởng khác (đã duyệt), chủ xưởng, admin. 307 là chuyển hướng (khách → `/login`, vai trò sai → dashboard của mình).

| Route                                           | Khách | Buyer            | Buyer khác | PENDING | SUSPENDED | Xưởng khác | Chủ xưởng | Admin |
| ----------------------------------------------- | ----- | ---------------- | ---------- | ------- | --------- | ---------- | --------- | ----- |
| GET /api/v1/workshop                            | 401   | 403              | 403        | 200     | 403       | 200        | 200       | 403   |
| PUT /api/v1/workshop (body rỗng)                | 401   | 403              | 403        | 400     | 403       | 400        | 400       | 403   |
| POST /api/v1/uploads (ảnh hỏng)                 | 401   | 403              | 403        | 415     | 403       | 415        | 415       | 403   |
| POST /api/v1/products (body rỗng)               | 401   | 403              | 403        | 403     | 403       | 400        | 400       | 403   |
| PUT /api/v1/products/{id của chủ xưởng}         | 401   | 403              | 403        | 403     | 403       | 404        | 200       | 403   |
| POST /api/v1/products/{id}/batches              | 401   | 403              | 403        | 403     | 403       | 404        | 201       | 403   |
| POST /api/v1/batches/{code}/logs                | 401   | 403              | 403        | 403     | 403       | 404        | 201       | 403   |
| PUT /api/v1/batches/{code}/logs/{id}            | 401   | 403              | 403        | 403     | 403       | 404        | 200       | 403   |
| GET, POST /api/v1/batches/{code}/qr             | 401   | 403              | 403        | 403     | 403       | 404        | 200       | 403   |
| GET /api/v1/quotes                              | 401   | 200              | 200        | 403     | 403       | 200        | 200       | 403   |
| POST /api/v1/quotes (body rỗng)                 | 401   | 400              | 400        | 403     | 403       | 403        | 403       | 403   |
| PATCH /api/v1/quotes/{đơn của buyer}            | 401   | 409 (version cũ) | 404        | 403     | 403       | 403        | 403       | 403   |
| GET /api/v1/admin/workshops và /{id}            | 401   | 403              | 403        | 403     | 403       | 403        | 403       | 200   |
| PATCH /api/v1/admin/workshops/{id} (version cũ) | 401   | 403              | 403        | 403     | 403       | 403        | 403       | 409   |
| POST /api/v1/admin/payments/{id không tồn tại}  | 401   | 403              | 403        | 403     | 403       | 403        | 403       | 404   |
| GET /media/{ảnh chưa gắn}                       | 404   | 404              | 404        | 404     | 404       | 404        | 200       | 404   |
| /dashboard/artisan                              | 307   | 307              | 307        | 200     | 200       | 200        | 200       | 307   |
| /dashboard/buyer                                | 307   | 200              | 200        | 307     | 307       | 307        | 307       | 307   |
| /dashboard/admin                                | 307   | 307              | 307        | 307     | 307       | 307        | 307       | 200   |
| /dashboard/quotes                               | 307   | 200              | 200        | 307     | 307       | 200        | 200       | 307   |
| /admin/workshops và /admin/workshops/{id}       | 307   | 307              | 307        | 307     | 307       | 307        | 307       | 200   |

Ngoài bảng trên:

- Tự đăng ký với `role: "ADMIN"` hoặc gửi kèm `approval`, `passwordHash`, `id` đều trả 400 và không tạo tài khoản.
- Gửi trường thừa (`approval`, `slug`, `artisanId`, `buyerId`, `state`, `role`) vào các API ghi trả 400, dữ liệu không đổi.
- Giữ tiền (`escrow.test.ts`): chỉ khiếu nại được phần chưa giao khi đã quá ngày hẹn của chính xưởng đó, không tự hoàn tiền; xưởng không giải ngân được (403), người mua khác không xác nhận được đơn (404), chạy đua nhiều vòng (xác nhận hai lần, xác nhận cùng lúc admin hoàn tiền, cấm cùng lúc báo giao, cấm cùng lúc thanh toán, admin hoàn tiền phần quá hẹn cùng lúc xưởng báo giao), sau mỗi vòng kiểm tra đang giữ + đã giải ngân + đã hoàn = tổng đã trả.
- Mức xử lý xưởng (`levels.test.ts`): RESTRICTED/BANNED, lý do không lộ, khóa đúng lúc người mua chốt, đua đổi mức với chốt và chia đơn.
- Origin lạ (`https://evil.example`, `null`, `http://localhost:3001.evil.example`) ở API ghi trả 403.
- Cookie phiên dùng lại sau khi đăng xuất trả 401.

## 3. Thao tác đồng thời (`concurrency.test.ts`)

Mỗi ca chạy 20 vòng bằng `Promise.all`. Mọi phản hồi phải là 2xx hoặc 409. Sau mỗi vòng, test kiểm tra trong database:

- trạng thái đơn hợp lệ theo state machine;
- tổng `acceptedQuantity` không vượt số lượng đơn;
- tiến độ của mỗi chào giá theo thứ tự: số đã giao ≤ số đã sản xuất ≤ số đã nhận ≤ năng lực chào;
- đơn đã chốt có đúng một chào giá được chọn.

| Ca                                                | Kết quả                                                                                       |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Buyer chốt 2 chào giá cùng lúc                    | 1 thành công, 1 nhận 409; đúng một chào giá được chọn                                         |
| Chốt cùng lúc với xưởng sửa chào giá              | 1 thành công; trạng thái cuối khớp bên thắng                                                  |
| Chốt cùng lúc với 2 xưởng chào giá lại            | 1 thành công                                                                                  |
| Bấm "bắt đầu sản xuất" / "đã giao" 2 lần cùng lúc | 1 thành công; đơn DELIVERED, đã giao = đã nhận                                                |
| Hai xưởng chào giá cùng lúc khi đơn đang mở       | Cả 20/20 vòng cả hai xưởng đều chào giá được (Đ-7 đã sửa; trước đó 20/20 vòng có một xưởng bị 409) |
| 4.3: 5 lô, 10 mốc tạo cùng lúc                    | Đều 201, mã lô không trùng, đủ 10 mốc                                                         |
| 4.3: 2 lần sửa sản phẩm cùng lúc                  | Đều 200, bản ghi cuối là một trong hai (sản phẩm không có cột version)                        |
| 7.1: duyệt và từ chối cùng lúc                    | 1 thành công, 1 nhận 409; version tăng đúng 1                                                 |

Không có thao tác "rút chào giá" trong module 6.x nên chưa kiểm được.

## 4. XSS (`xss.test.ts`, `trace.test.ts`)

Payload `<script>alert(1)</script>"><img src=x onerror=alert(1)></title><svg onload=alert(1)>` kèm emoji và ký tự Unicode đảo chiều được chèn vào:

- tên người dùng; tên, lịch sử, câu chuyện xưởng; tên, phân loại, câu chuyện sản phẩm; tên mốc chế tác;
- nội dung và phân loại yêu cầu báo giá; lý do kiểm duyệt; ô tìm kiếm admin;
- tham số URL (`q`, `status`, `page`, mã lô, id, chữ ký QR).

Test đọc toàn bộ HTML, kể cả dữ liệu RSC trong thẻ `<script>`: không thấy markup thô nào, và giá trị đã escape vẫn hiện trên trang. Trong code không có `dangerouslySetInnerHTML`. Mọi `href`/`src` lấy từ dữ liệu người dùng đều là URL ảnh `/media/{uuid}/web`, đã được kiểm tra khi ghi; `javascript:`, `data:` và URL ngoài đều bị từ chối với 400.

## 5. SQL injection và input lạ (`input.test.ts`)

- **SQL:** không có `$queryRawUnsafe`/`$executeRawUnsafe`. Hai chỗ `$queryRaw` dùng tagged template nên được tham số hóa. Các chuỗi `' OR 1=1 --`, `'; DROP TABLE`, `UNION SELECT` trong ô tìm kiếm trả 200 và 0 kết quả.
- **Ký tự đại diện:** `%`, `_`, `\` được tìm đúng nghĩa đen.
- **Ký tự NUL** trong JSON hoặc `%00` trên URL trả 400 "Dữ liệu chứa ký tự không hợp lệ."
- **ID lạ** (chuỗi SQL, 500 ký tự, emoji, `../`) trả 404.
- **Mã lô** sai định dạng trả 400.
- **Phân trang** `-1`, `0`, `1e9`, `abc`, `1.5`: trang HTML về trang 1; API báo giá trả 400.
- **Body:** JSON hỏng, body rỗng, mảng, `null`, sai kiểu, số âm, số quá lớn, số lẻ trả 400. Body dạng form-encoded trả 415.
- **Ngày:** ngày không tồn tại (30/02, tháng 13) và ngày tương lai trả 400.
- **Method** không hỗ trợ trả 405.

Mọi thông báo lỗi validate bằng tiếng Việt.

## 6. Module mới sau khi gộp `main` (14/12/2026)

| File                                                         | Nội dung kiểm                                                                                                                                                                                 |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `edge/access.test.ts`                                        | Bảng route × vai trò mở rộng cho mọi trang mới: `/dashboard/{artisan,buyer,admin}/*`, `/admin/*`, `/map`, `/news`, `/products`, `/api/v1/account`, `/api/v1/account/password`, `/api/v1/news` |
| `edge/products.test.ts`                                      | `/products/{id}` 404 cho sản phẩm không tồn tại, nháp, của xưởng bị khóa, id lạ; `returnTo` độc hại; thứ tự mốc theo thời gian                                                                |
| `edge/catalog.test.ts`                                       | Lọc phân loại gồm cả phân loại phụ; chỉ sản phẩm công khai; `%` `_` tìm đúng nghĩa đen; 36 tham số lạ; sắp xếp và khoảng giá                                                                  |
| `edge/payments.test.ts`                                      | Thanh toán mô phỏng: chỉ buyer chủ đơn, chỉ một lần (2 request cùng lúc đúng 1 thành công), số tiền rất lớn chính xác, đơn chưa chốt bị từ chối                                               |
| `edge/account.test.ts`, `news.test.ts`, `public-api.test.ts` | Hồ sơ buyer, đổi mật khẩu (thu hồi phiên cũ, giới hạn thử), tin tức, API công khai: không 500, không lộ dữ liệu                                                                               |
| `edge/dashboards.test.ts`                                    | Xưởng chờ duyệt, bị khóa, bị từ chối thấy thông báo thay vì form; chuyển hướng theo vai trò                                                                                                   |
| `edge/map.test.ts`, `maps.test.ts`                           | Bản đồ chỉ hiện xưởng công khai có tọa độ; `/map?slug=lạ` không lỗi; liên kết chỉ đường                                                                                                       |
| `edge/home.test.ts`                                          | Trang chủ không nêu sản phẩm của xưởng bị khóa hoặc chờ duyệt                                                                                                                                 |
| `edge/chrome.test.ts`                                        | 404 tiếng Việt, footer liên kết `/credits`, trang tem lỗi có lối thoát và không lộ mã lô có tồn tại hay không, số hồ sơ chờ duyệt ở Tổng quan admin                                           |
| `categories.test.ts`                                         | Phân loại cố định: server chỉ nhận 7 giá trị, markup trong phân loại bị từ chối                                                                                                               |

Bảng ở mục 2 là bản gốc; các hàng `/dashboard/*` hiện nay đã được test bằng các trang con tương ứng trong `access.test.ts`.

## Lỗi tìm được và đã sửa

| Commit             | Lỗi trước khi sửa                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `b191684` fix(3.1) | NUL trong JSON hoặc `%00` trên URL làm PostgreSQL báo lỗi 22021 và API trả 500 (đăng ký, sản phẩm, báo giá, admin) |
| `fe03121` fix(3.1) | Thông báo validate mặc định bằng tiếng Anh                                                                         |
| `556fd79` fix(7.1) | Tìm `%` hoặc `_` ra mọi hồ sơ; NUL trong ô tìm kiếm làm trang admin lỗi; id lạ chạm tới database                   |
| `71c4b70` fix(7.1) | Trang admin trả 200 cho hồ sơ không tồn tại và cho chuyển hướng `/admin`, do `loading.tsx` stream trước            |
| `c49a541` fix(6.2) | `main` không build: `money` khai báo hai lần trong `quote-board.tsx`                                               |
| `2d5424d` fix(5.1) | `/products/{id}` trả 200 (soft-404) cho sản phẩm không tồn tại, nháp, của xưởng khóa; id có NUL gây lỗi DB         |
| `0432b4a` fix(5.1) | Lọc phân loại, "sản phẩm tương tự", gian hàng xưởng bỏ qua phân loại phụ                                           |
| `980a2f9` fix(4.x) | Trang chủ nêu sản phẩm của xưởng bị khóa hoặc chờ duyệt (bỏ qua kiểm tra xưởng)                                    |
| `7f1bb68` fix(6.2) | Tổng thanh toán mô phỏng bị làm tròn khi vượt 20 chữ số và trả dạng khoa học                                       |

Mỗi bản sửa có test tái hiện, đã chạy và fail trên code trước đó.

## Giới hạn đã biết

- API ghi chặn Origin lạ. Request **không có** Origin vẫn được xử lý (client không phải trình duyệt); trình duyệt luôn gửi Origin khi gọi chéo site, và cookie `SameSite=Lax` chặn thêm một lớp.
- Sản phẩm không có cột version: hai người sửa cùng lúc thì bản lưu sau thắng.
- Chưa có thao tác rút chào giá nên chưa kiểm được ca đồng thời tương ứng.
- Mã QR có chữ ký (B.3) không chống được việc sao chép nguyên một tem thật.
