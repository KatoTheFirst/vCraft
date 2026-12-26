# Kiểm thử end-to-end (8.1)

Ghép nối các module và chạy 3 kịch bản đầu-cuối theo đề bài 8.1. Có hai mức:

| Mức | Thư mục | Chạy | Khi nào |
| --- | --- | --- | --- |
| API và HTML (bắt buộc) | `tests/e2e/*.test.ts` | nằm trong `npm test` | tự skip nếu không có `TEST_DATABASE_URL` + `TEST_BASE_URL` hoặc DB không kết nối được |
| Trình duyệt thật (Playwright) | `tests/browser/*.spec.ts` | `npm run test:e2e:browser` | chạy riêng, cần app đang chạy |

## Cách chạy

```bash
# DB test đã migrate + seed (npm run db:migrate && npm run db:seed trên vcraft_test)
npm run build
DATABASE_URL=$TEST_DATABASE_URL MEDIA_STORAGE_DIR=... PUBLIC_CACHE_SECONDS=0 npx next start -p 3001
TEST_BASE_URL=http://localhost:3001 npm test                 # gồm tests/e2e
TEST_BASE_URL=http://localhost:3001 npm run test:e2e:browser # trình duyệt
HEADED=1 ... npm run test:e2e:browser                        # có giao diện
BROWSER_CHANNEL=chrome ... npm run test:e2e:browser          # mặc định msedge
```

Trình duyệt dùng Edge hoặc Chrome đã cài trên máy (`channel`), không tải trình duyệt riêng. `@playwright/test` và `jsqr` (giải mã QR như camera điện thoại) là devDependency, chỉ dùng cho kiểm thử.

Mỗi kịch bản tự tạo tài khoản riêng (đăng ký qua API). Mỗi file test dùng một phân loại riêng (kịch bản 3 dùng "Gốm trang trí", bộ trình duyệt dùng "Đồ bàn ăn") vì `send` mời mọi xưởng đã duyệt có sản phẩm cùng phân loại; `tests/quotation.test.ts` giả định phân loại "Đồ gia dụng" chưa có xưởng nào. Phân loại mới nên chọn thứ chưa file nào dùng.

## Kịch bản 1 — Admin duyệt xưởng (`tests/e2e/admin-approval.test.ts`)

1. Nghệ nhân đăng ký (PENDING): tạo sản phẩm bị 403.
2. Tải ảnh chứng nhận, lưu hồ sơ kèm tọa độ.
3. Admin tìm trong danh sách chờ duyệt (API và trang HTML), mở chi tiết, xem ảnh chứng nhận (admin 200, khách 404).
4. Admin duyệt.
5. Nghệ nhân đăng sản phẩm và tạo lô; trang sản phẩm, trang xưởng, trang truy xuất, bản đồ đều hiện.
6. Admin khóa (có lý do): sản phẩm, xưởng 404, tem đã in chỉ báo "không còn được công khai", xưởng biến khỏi bản đồ, tạo sản phẩm 403.
7. Mở khóa: mọi thứ hiện lại.
8. **Bỏ qua (`chờ 7.2`):** admin đăng tin, tin hiện ở trang chủ và `/news`. Đã viết sẵn khung test với `skip`, bật lại khi 7.2 của Hùng xong.

## Kịch bản 2 — Lô, nhật ký, QR (`tests/e2e/batch-trace.test.ts`)

1. Tạo sản phẩm kèm 2 ảnh, tạo lô (mã `BT-` + 10 hex).
2. Thêm 6 mốc có ảnh, nhập lệch thứ tự ngày; API trả đúng thứ tự thời gian.
3. Tải QR PNG và SVG (chỉ chủ xưởng; khách 401); giải mã PNG ra URL `/trace/{mã}/{chữ ký 22 ký tự}`, khớp URL do `POST …/qr` trả.
4. Mở URL đó: có huy hiệu "Đã xác thực bởi BQL Làng nghề", 6 bước đúng thứ tự, mỗi bước có ảnh mở được; trang sản phẩm cũng đúng thứ tự.
5. Đổi 1 ký tự của chữ ký: hiện "Tem không hợp lệ hoặc đã bị chỉnh sửa", không có huy hiệu và không có timeline.
6. Chuyển sản phẩm sang Nháp: trang sản phẩm 404, tem đã in chỉ báo "không còn được công khai"; công khai lại thì mở lại.

## Kịch bản 3 — Báo giá đến giao hàng (`tests/e2e/wholesale-order.test.ts`)

1. Người mua mở `/map`: thấy 2 xưởng; liên kết chỉ đường dựng từ tọa độ hợp lệ (`directionsUrl`).
2. Tạo yêu cầu với phân loại cố định (phân loại lạ bị 400), gửi đi.
3. Cả 2 xưởng được mời thấy đơn; **chào giá cùng lúc, cả hai đều thành công** (Đ-7).
4. Người mua tải lại, thấy 2 chào giá; chốt bằng phiên bản cũ bị 409; chốt xưởng rẻ hơn bằng phiên bản mới thì được.
5. Xưởng không được chọn thấy "Đã chốt xưởng khác" và không bắt đầu sản xuất được (403).
6. Người mua thanh toán mô phỏng (tiền được giữ) → xưởng được chọn bắt đầu sản xuất → giao hàng.
7. Trạng thái `DELIVERED` nhất quán ở người mua, cả 2 xưởng và trong DB; trang người mua hiện "Đã giao, chờ xác nhận", người mua xác nhận thì "Hoàn tất".

## Kịch bản B.1 — Chia đơn cho nhiều xưởng (`tests/e2e/shared-order.test.ts`)

1. Đơn 120 sản phẩm; hai xưởng mỗi xưởng chỉ chào được 80. Chốt một xưởng nhận hết bị 409.
2. Chia 70/50: tổng sai (110) bị 400; đúng thì đơn sang BUYER_ACCEPTED, mỗi xưởng thấy đúng phần của mình, người mua thấy cả hai.
3. Một xưởng bắt đầu → IN_PRODUCTION; xưởng A giao phần của mình, đơn vẫn IN_PRODUCTION (người mua thấy "Đã giao 70"); xưởng B giao → DELIVERED.
4. Số tiền đã trả = 70 × 50.000 + 50 × 45.000 (trả trước khi sản xuất).

(Bất biến, kiểm tra tổng/vượt năng lực/đồng thời nằm trong `tests/edge/concurrency.test.ts`, các ca "B.1".)

## Mức trình duyệt (`tests/browser/scenarios.spec.ts`)

- Kịch bản 1: admin đăng nhập bằng form, bấm Khóa (hộp thoại + lý do) và Mở khóa; trang cập nhật không tải lại, trang công khai 404 rồi 200.
- Kịch bản 2: mở URL của QR, thấy huy hiệu và 3 mốc đúng thứ tự; sửa 1 ký tự thì thấy cảnh báo. Chụp màn hình vào `test-results/` (đã loại khỏi git) để xem dấu tiếng Việt.
- Kịch bản 3: tìm xưởng trên bản đồ, thấy liên kết "Xem đường đi" tới Google Maps; người mua bấm "Chọn xưởng"; xưởng còn lại thấy "Đã chốt xưởng khác".

`tests/browser/map-tiles.spec.ts`: ảnh nền vẫn nhận Referer khi proxy đặt `Referrer-Policy: same-origin`; máy chủ ảnh trả 403 kèm ảnh hoặc không kết nối được thì hiện thông báo, ghim vẫn dùng được. Mọi test trình duyệt dùng `test` từ `tests/browser/tiles.ts`: request tới máy chủ bản đồ được trả ảnh giả, không tải ảnh thật.

## Kịch bản giữ tiền trung gian (`tests/browser/escrow.spec.ts`)

Đơn chia hai xưởng → thanh toán → xưởng A "Hiện không nhận đơn" → cấm A → phần A được hoàn → xưởng B giao → người mua xác nhận → B nhận tiền. Đặt `SHOTS=<thư mục>` để lưu ảnh từng bước.

## Kết quả thực tế (22/12/2026)

| Lệnh | Kết quả |
| --- | --- |
| `npm test` có DB | 192 đạt, 0 lỗi, 0 skip |
| `HEADED=1 npm run test:e2e:browser` (Edge có giao diện) | 11/11 đạt |

## Kết quả cũ (21/12/2026)

| Lệnh | Kết quả |
| --- | --- |
| `npm test` có DB | 151 test: 150 đạt, 0 lỗi, 1 skip (kịch bản 1 phần tin tức, `chờ 7.2`) |
| `npm run test:e2e:browser` (Edge, ẩn) | 3/3 đạt |
| `HEADED=1 … test:e2e:browser` (Edge có giao diện) | 3/3 đạt; ảnh trang truy xuất hiển thị đúng dấu ("Hành trình chế tác", "Nhào đất", "Đã xác thực bởi BQL Làng nghề") |
| `BROWSER_CHANNEL=chrome … test:e2e:browser` | 3/3 đạt |

Giới hạn: bộ trình duyệt dùng Edge/Chrome trên Windows; chưa chạy trên Firefox/Safari hay điện thoại thật. Quét QR bằng camera điện thoại vẫn là bước tay (xem PROGRESS.md).
