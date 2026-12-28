# Cấu trúc thư mục

Mã nguồn trong `src/` chia bốn phần:

| Thư mục        | Vai trò                                  | Được dùng                               |
| -------------- | ---------------------------------------- | --------------------------------------- |
| `src/app`      | Trang và API, URL theo tên thư mục       | `frontend`, `backend`, `shared`         |
| `src/frontend` | Giao diện                                | `shared`, và kiểu dữ liệu của `backend` |
| `src/backend`  | Máy chủ: nghiệp vụ, database, phân quyền | `shared`, Prisma                        |
| `src/shared`   | Quy tắc và hàm dùng ở cả hai phía        | Không phụ thuộc phần nào                |

vCraft là một ứng dụng Next.js nên giao diện và API chạy chung một tiến trình. Next.js bắt buộc trang và API nằm trong `src/app`, vì vậy API ở `src/app/api/v1` chứ không ở `src/backend`. File API chỉ nhận yêu cầu rồi gọi `src/backend/services`.

Hai component chạy trên máy chủ (`site-chrome.tsx`, `latest-news.tsx`) gọi thẳng `backend` để lấy người đang đăng nhập và tin mới.

## `src/app`: trang và API

| Đường dẫn                     | Ai dùng          | Nội dung                                                     |
| ----------------------------- | ---------------- | ------------------------------------------------------------ |
| `/`                           | Mọi người        | Trang chủ                                                    |
| `/products`, `/products/[id]` | Mọi người        | Danh sách, chi tiết sản phẩm                                 |
| `/artisan/[slug]`             | Mọi người        | Trang trưng bày của một xưởng                                |
| `/map`                        | Mọi người        | Bản đồ xưởng                                                 |
| `/news`, `/news/[id]`         | Mọi người        | Tin tức                                                      |
| `/trace/[code]/[signature]`   | Mọi người        | Trang mở ra khi quét tem                                     |
| `/cart`                       | Khách, người mua | Giỏ hàng mua lẻ                                              |
| `/dashboard/buyer/...`        | Người mua        | Tài khoản, yêu cầu báo giá, đơn hàng, thanh toán, đơn mua lẻ |
| `/dashboard/artisan/...`      | Xưởng            | Doanh số, hồ sơ, sản phẩm và nhật ký, báo giá, đơn mua lẻ    |
| `/admin/...`                  | Ban quản lý      | Tổng quan, duyệt xưởng, đơn hàng, đơn mua lẻ, tin tức        |
| `/api/v1/...`                 | Trình duyệt      | REST API, xem [api.md](api.md)                               |

Mỗi khu vực riêng có file `guard.ts` kiểm tra vai trò ở máy chủ trước khi hiện trang.

## `src/frontend`: giao diện

| Đường dẫn                                  | Nội dung                                                |
| ------------------------------------------ | ------------------------------------------------------- |
| `components/dashboard/`                    | Khung, menu và biểu đồ của các trang quản lý            |
| `components/maps/`                         | Bản đồ Leaflet và ô chọn vị trí                         |
| `components/retail/`                       | Hộp mua, giỏ hàng, thẻ đơn mua lẻ                       |
| `components/embla/`                        | Băng chuyền                                             |
| `components/*.tsx`                         | Form, đơn sỉ, tem, tin tức và thành phần nhỏ dùng chung |
| `hooks/`                                   | React hooks                                             |
| `lib/cart.ts`                              | Giỏ hàng trong trình duyệt                              |
| `lib/split-suggestion.ts`                  | Gợi ý chia đơn rẻ nhất, xong sớm nhất                   |
| `lib/form-errors.ts`, `lib/money-input.ts` | Lỗi của form, ô nhập tiền                               |
| `lib/image-upload.ts`, `lib/map-tiles.ts`  | Thu nhỏ ảnh trước khi gửi, nền bản đồ                   |
| `lib/dashboard-navigation.ts`              | Các mục trong menu quản lý                              |

## `src/backend`: máy chủ

| File trong `services/`                              | Phụ trách                                                    |
| --------------------------------------------------- | ------------------------------------------------------------ |
| `auth.ts`, `account.ts`, `rate-limit.ts`            | Đăng ký, đăng nhập, phiên, đổi mật khẩu, giới hạn số lần thử |
| `workshop.ts`, `moderation.ts`                      | Hồ sơ xưởng, duyệt, khóa, cấm và lịch sử xử lý               |
| `production.ts`, `qr.ts`                            | Sản phẩm, lô, nhật ký, ký và kiểm tra tem                    |
| `quotations.ts`                                     | Toàn bộ thao tác trên đơn sỉ, từ bản nháp tới xác nhận       |
| `escrow.ts`                                         | Giữ tiền, trả xưởng, hoàn tiền, tự trả sau 7 ngày            |
| `wholesale-minimum.ts`                              | Số lượng tối thiểu của đơn sỉ                                |
| `retail.ts`                                         | Giỏ hàng và đơn mua lẻ                                       |
| `admin-orders.ts`, `stats.ts`, `dashboard.ts`       | Theo dõi đơn, số liệu tổng quan                              |
| `media.ts`, `attachments.ts`, `media-cleanup.ts`    | Tải lên, thu nhỏ, kiểm tra chủ sở hữu và dọn ảnh             |
| `catalog.ts`, `visibility.ts`, `home.ts`, `maps.ts` | Dữ liệu các trang công khai                                  |
| `news.ts`, `news-admin.ts`                          | Đọc và quản trị tin tức                                      |

| Đường dẫn khác                                       | Phụ trách                                                     |
| ---------------------------------------------------- | ------------------------------------------------------------- |
| `repositories/`                                      | Truy vấn sản phẩm, tin tức, làng nghề                         |
| `lib/db.ts`, `lib/storage.ts`                        | Kết nối database, nơi lưu ảnh                                 |
| `lib/policy.ts`                                      | Vai trò nào làm được gì                                       |
| `lib/endpoint.ts`, `lib/http.ts`, `lib/multipart.ts` | Khung chung của API: đọc dữ liệu, kiểm tra nguồn gửi, trả lỗi |
| `lib/public-cache.ts`                                | Lưu tạm dữ liệu các trang công khai                           |

## `src/shared`: dùng chung

| Đường dẫn                                                     | Phụ trách                                                               |
| ------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `validations/`                                                | Schema Zod: form kiểm tra trước, máy chủ kiểm tra lại bằng cùng quy tắc |
| `lib/workshop-access.ts`                                      | Xưởng ở mức nào được làm gì                                             |
| `lib/quote-states.ts`, `lib/order-limits.ts`, `lib/retail.ts` | Tên trạng thái, giới hạn số lượng                                       |
| `lib/format.ts`, `lib/plain.ts`, `lib/review-format.ts`       | Định dạng ngày và tiền, bỏ dấu để tìm kiếm, tên mức duyệt               |
| `lib/bat-trang.ts`, `lib/map-types.ts`                        | Phạm vi làng, khoảng cách và link chỉ đường                             |
| `lib/product-categories.ts`, `lib/news.ts`                    | Danh mục sản phẩm, phân loại tin                                        |
| `lib/return-path.ts`, `lib/zod-vi.ts`                         | Đường dẫn quay lại, thông báo lỗi tiếng Việt                            |
| `config/`                                                     | Nguồn và giấy phép ảnh                                                  |

## Ngoài `src`

| Thư mục     | Nội dung                                                      |
| ----------- | ------------------------------------------------------------- |
| `prisma/`   | `schema.prisma`, `migrations/`, dữ liệu demo và ảnh demo      |
| `tests/`    | Kiểm thử Node ở gốc, `edge/`, `e2e/`; Playwright ở `browser/` |
| `scripts/`  | `setup.mjs`, `doctor.mjs`, tạo tem in, dọn ảnh, `deploy/`     |
| `supabase/` | File SQL chạy trong SQL Editor của Supabase                   |
| `docs/`     | Tài liệu, ảnh màn hình ở `screenshots/`                       |
