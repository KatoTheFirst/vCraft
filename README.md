# vCraft · Làng gốm Bát Tràng

Nền tảng cho triển lãm xưởng gốm, truy xuất lô sản xuất và điều phối đơn mua sỉ. Ba task 1.1–1.3 thiết lập kiến trúc, dữ liệu và định tuyến. Phạm vi từng lần phát triển theo sheet **Requirements Tracker** trong bảng chia task Nhóm 9.

## Chạy nhanh

Cần Git, Node.js 22.12+ và Docker đang chạy. Máy chưa cài gì: làm theo **[docs/SETUP.md](docs/SETUP.md)**.

```sh
npm ci
npm run setup     # tạo .env, chạy PostgreSQL, migration, dữ liệu demo
npm run build && npm start
```

Mở <http://localhost:3000>. Tài khoản demo: `admin.demo@`, `quy.lamgiang.demo@`, `tuan.quaviet.demo@` (đuôi `example.test`), mật khẩu là `DEMO_PASSWORD` trong `.env`. Gặp lỗi: `npm run doctor`.

Chạy tay (database riêng, không Docker): chép `.env.example` thành `.env`, đặt `DATABASE_URL`, rồi `npm ci`, `npm run db:migrate`, `npm run dev`.

Dữ liệu và kịch bản demo (xưởng, sản phẩm, lô, báo giá, tem QR in được): `npm run db:seed:demo` và `npm run demo:qr`, xem [docs/demo.md](docs/demo.md).

Truy cập `/artisan/xuong-gom-demo`, `/trace/BATCH-001` hoặc `/api/v1/villages/bat-trang`. Seed thêm dữ liệu minh họa trong transaction, giữ nguyên các bản ghi đã có. Ba tài khoản demo dùng cho liên kết dữ liệu. Để bật đăng nhập cho các tài khoản demo local, đặt DEMO_PASSWORD trước khi seed. Script chỉ đặt mật khẩu cho các tài khoản demo chưa có mật khẩu.

## Kiểm tra và triển khai

Chạy `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. Để kiểm tra tích hợp, trỏ `TEST_DATABASE_URL` tới PostgreSQL kiểm thử riêng đã migrate và seed rồi chạy lại `npm test`. Khi triển khai, cấp `DATABASE_URL` riêng cho từng môi trường, cài dependency, chạy migration trong release job, build và chạy `npm start`. Seed chỉ dành cho phát triển/kiểm thử.

Xem [kiến trúc và dữ liệu](docs/architecture.md) và [hợp đồng API](docs/api.md).

## Tài khoản và xưởng

Trước khi chạy ứng dụng, đặt SESSION_SECRET thành một giá trị ngẫu nhiên riêng cho môi trường, tối thiểu 32 ký tự (có thể sinh bằng lệnh bên dưới). Dùng HTTPS trong production. Trang /register nhận khách hàng hoặc nghệ nhân. Tài khoản quản trị chỉ được cấp qua quy trình quản trị. Trang /login dẫn đến dashboard theo vai trò. Xưởng mới chờ duyệt có thể hoàn thiện hồ sơ.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Mã QR của mỗi lô mang chữ ký HMAC (B.3). Đặt `QR_SIGNING_SECRET` thành một khóa ngẫu nhiên tối thiểu 32 byte, riêng cho từng môi trường, sinh bằng lệnh dưới đây. Thiếu khóa thì không tải được QR. Khi đổi khóa, chuyển khóa cũ sang `QR_SIGNING_SECRET_PREVIOUS` để tem đã in vẫn được xác thực, rồi bỏ đi khi không còn tem cũ. Đặt `PUBLIC_APP_URL` đúng địa chỉ công khai vì URL này được in vào QR.

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Ảnh được lưu bên ngoài public, metadata nằm trong PostgreSQL. Khi phát triển, mặc định dùng .vcraft-media. Khi triển khai, đặt MEDIA_STORAGE_DIR tới đường dẫn tuyệt đối của volume bền vững, có quyền ghi cho tiến trình ứng dụng. Các instance phải dùng chung volume và sao lưu cùng CSDL. Đặt giới hạn request ở reverse proxy đủ cho multipart tối đa 30 MiB cộng 64 KiB. Máy chủ serverless chỉ có ổ tạm cần backend lưu trữ bền vững trước khi bật upload.

Ảnh tải lên nhưng không gắn vào hồ sơ xưởng, sản phẩm hay mốc sản xuất nào sẽ nằm lại trong `MEDIA_STORAGE_DIR`. Dọn bằng:

```sh
npm run media:cleanup                     # chạy thử: chỉ liệt kê ảnh không dùng quá 7 ngày
npm run media:cleanup -- --days 30        # đổi ngưỡng tuổi ảnh
npm run media:cleanup -- --apply          # xóa thật: bản ghi MediaAsset và hai file web/thumb
```

Tuổi ảnh tính theo thời gian sửa file vì `MediaAsset` không lưu ngày tạo. Ảnh còn được tham chiếu trong `ArtisanProfile.images`, `ArtisanProfile.certificates`, `Product.images` hoặc `ProductionLog.images` không bao giờ bị xóa. Script dùng `DATABASE_URL` và `MEDIA_STORAGE_DIR` của môi trường hiện tại. Chỉ chạy khi thư mục ảnh thuộc đúng database đó; nếu nhiều database dùng chung một thư mục, ảnh của database kia sẽ bị coi là không dùng. Khi module mới thêm trường ảnh, cập nhật `referencedIds` trong `src/backend/services/media-cleanup.ts`.

Để chạy kiểm thử HTTP, khởi động app với database kiểm thử riêng, thư mục ảnh kiểm thử riêng và SESSION_SECRET, rồi chạy npm test với TEST_DATABASE_URL trỏ cùng database và TEST_BASE_URL trỏ tới app đó. Bài kiểm thử tạo tài khoản và ảnh riêng cho từng lần chạy.

## Giữ tiền trung gian và xử lý xưởng

Tiền chỉ là **mô phỏng**. Người mua chốt xưởng → thanh toán, hệ thống giữ → xưởng sản xuất và báo giao → người mua xác nhận → giải ngân. Khách im lặng quá 7 ngày thì tiền tự trả cho xưởng. Admin giải ngân hoặc hoàn tiền (có lý do) khi có khiếu nại hoặc xưởng bị cấm. Xưởng có bốn mức: đang hoạt động, hiện không nhận đơn, tạm khóa, cấm. Chi tiết: [docs/api.md](docs/api.md).

## Cơ sở dữ liệu Bát Tràng

Schema chính nằm trong [prisma/schema.prisma](prisma/schema.prisma). Chạy `npm run db:migrate` trên database cần cài đặt hoặc nâng cấp, sau đó chạy `npm run db:seed` cho môi trường phát triển. Lịch sử migration bao gồm khóa ngoại, index và các trigger kiểm soát tổng phân bổ khi nhiều xưởng cùng nhận một đơn.

| Phân hệ                   | Bảng và dữ liệu                                                                                                                                                   |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tài khoản                 | User, LoginSession, AuthAttempt lưu ba vai trò, phiên và bộ đếm giới hạn đăng nhập                                                                                |
| Xưởng, bản đồ, kiểm duyệt | CraftVillage, ArtisanProfile, MediaAsset lưu làng, vị trí ghim, trạng thái mở cửa, nội dung xưởng, ảnh, chứng nhận và quyết định duyệt gần nhất                   |
| Triển lãm và QR           | Product, ProductionBatch, ProductionLog lưu danh mục, mã lô duy nhất, ngày cấp QR, thời điểm và ảnh từng công đoạn                                                |
| Mua sỉ và điều phối       | QuoteRequest, QuoteRecipient, QuoteBid lưu quy cách, số lượng, ngân sách dự kiến (VND), thời hạn, hộ được mời, giá chào và số lượng nhận/sản xuất/đã giao theo hộ |
| Bảng tin                  | CommunityNews lưu tác giả, bài viết, thời điểm công khai và cờ ghim                                                                                               |

Mỗi ghim lấy tọa độ từ hồ sơ xưởng. Mỗi tem QR dùng mã lô; module QR ghi qrIssuedAt khi phát hành. Chữ ký QR có thể tính từ mã lô và khóa bí mật phía server. Dashboard thống kê trực tiếp từ các bảng nghiệp vụ. Dữ liệu cũ được gán thời gian migration cho các cột thời gian mới bắt buộc.

Khi chốt số lượng, cập nhật các QuoteBid của cùng đơn trong một transaction. PostgreSQL kiểm tra tổng phân bổ ≤ số lượng đặt và số đã giao ≤ số đã sản xuất ≤ số đã nhận ≤ năng lực chào. Trigger ghi version của đơn khi thêm bid hoặc cập nhật số lượng nhận. Service cần kiểm tra version trước khi ghi và lấy lại version sau transaction. Sáu bước chuyển trạng thái và quyền của người thao tác thuộc module báo giá.

Seed bổ sung một đơn mua sỉ 500 cốc, hai xưởng được mời, hai báo giá và một tin ghim. Tọa độ xưởng demo là dữ liệu minh họa.

## Sử dụng giao diện

### Giao diện quản lý xưởng và quản trị

Dashboard dùng sidebar trên desktop và lưới điều hướng hai cột phía trên nội dung trên mobile (không sticky). Mỗi mục có URL riêng:

| Vai trò   | Đường dẫn                     | Nội dung                                                  |
| --------- | ----------------------------- | --------------------------------------------------------- |
| Nghệ nhân | `/dashboard/artisan`          | Doanh số: giá trị đơn được chọn/đã giao, đơn theo trạng thái |
| Nghệ nhân | `/dashboard/artisan/profile`  | Hồ sơ và liên kết trang trưng bày                         |
| Nghệ nhân | `/dashboard/artisan/products` | Sản phẩm, lô, nhật ký và QR hiện có                       |
| Nghệ nhân | `/dashboard/artisan/quotes`   | Yêu cầu báo giá hiện có                                   |
| Quản trị  | `/admin`                      | Tổng quan                                                 |
| Quản trị  | `/admin/workshops`            | Chờ duyệt / đã đăng ký, tìm kiếm, lọc và phân trang       |
| Quản trị  | `/admin/orders`               | Xem đơn mua sỉ và tiến độ từng xưởng                      |
| Quản trị  | `/admin/news`                 | Đăng, sửa, xóa, ghim tin                                          |

`/dashboard/admin` chuyển tới `/admin`. Nghệ nhân truy cập `/dashboard/quotes` được chuyển sang mục báo giá mới, giữ số trang; khách hàng vẫn sử dụng trang cũ. Quyền tài khoản và điều kiện xưởng được duyệt vẫn được kiểm tra phía server. Quyết định duyệt/từ chối/khóa nằm trong trang chi tiết hồ sơ, không còn trên hàng danh sách. View đã đăng ký bao gồm các hồ sơ không ở trạng thái PENDING; API kiểm duyệt vẫn giữ hợp đồng lọc theo một trạng thái như trước.

Trang `/admin` hiển thị số hộ đang hoạt động, số lô đã cấp QR, đơn báo giá theo tình trạng và biểu đồ, tất cả đọc từ PostgreSQL qua `GET /api/v1/admin/stats`. Không có theo dõi lượt xem hay người đang trực tuyến.

Trang `/admin/news` đăng, sửa, hẹn giờ, ghim và xóa tin cộng đồng (xem [docs/api.md](docs/api.md)); ảnh bìa dùng dịch vụ upload 4.2.

### Tìm kiếm và chi tiết sản phẩm

Trang `/products` nhận `q` (tên sản phẩm hoặc xưởng), `category`, `min`, `max` (VND), `sort` và `page`. Các giá trị sắp xếp: `newest` (mặc định), `oldest`, `name-asc`, `name-desc`, `price-asc`, `price-desc`. Mỗi trang có 40 sản phẩm trên mọi kích thước màn hình. Bộ lọc được kiểm tra phía server; chỉ sản phẩm đã công khai của xưởng được duyệt với chủ tài khoản ARTISAN mới xuất hiện. Danh mục dùng chung tại `src/shared/lib/product-categories.ts`; không chuyển đổi dữ liệu danh mục cũ.

Trang `/products/[id]` có carousel, thông tin sản phẩm, câu chuyện, tối đa 20 nhật ký lô mới nhất và tối đa 10 sản phẩm mỗi nhóm cùng xưởng/cùng danh mục. Tham số `returnTo` giữ bộ lọc khi quay lại danh sách. Nút **Yêu cầu báo giá** mở form báo giá với phân loại của sản phẩm (chưa đăng nhập thì đăng nhập xong quay lại). Không có giỏ hàng, đánh giá hay tồn kho.

### Trang công khai của nghệ nhân

`/artisan/[slug]` chỉ hiển thị các xưởng đã được duyệt. Mục tác phẩm nổi bật sử dụng 10 sản phẩm mới nhất từ các xưởng đã xuất bản; mục sản phẩm mới hiển thị 5 sản phẩm mới nhất. Danh mục sản phẩm của xưởng hỗ trợ lọc theo danh mục và phân trang, mỗi trang 40 sản phẩm.

Ảnh bìa và ảnh đại diện trang xưởng là ảnh minh họa có sẵn trong dự án (được ghi trong phần mô tả ảnh). Nội dung xưởng chưa nhập thì hiện thông báo trống, không có nội dung giả. Bản đồ dùng OpenStreetMap: lọc xưởng đang mở cửa, lọc theo dòng sản phẩm, khoảng cách đường chim bay và chỉ đường qua Google Maps.

Không cần thay đổi lược đồ cơ sở dữ liệu hoặc thông tin xác thực bản đồ.

### Tin tức cộng đồng

/news hiển thị tin đã đăng (tin ghim đứng đầu) và ba mục Thông báo, Sự kiện, Giới thiệu theo phân loại; /news/[id] hiển thị bài viết. Bản nháp và bài hẹn giờ không công khai. Admin quản lý tại `/admin/news`.

GET /api/v1/news?q=... tìm kiếm không phân biệt chữ hoa chữ thường trong tiêu đề và nội dung, đồng thời trả về tối đa 10 kết quả dạng { id, title } theo cấu trúc phản hồi chuẩn { message, data }. Nếu truy vấn rỗng, API trả về danh sách rỗng; truy vấn dài hơn 120 ký tự sẽ bị từ chối với mã HTTP 400. Không cần di chuyển lược đồ cơ sở dữ liệu hoặc bổ sung biến môi trường.

### Bảng điều khiển khách hàng

Tài khoản BUYER sử dụng `/dashboard/buyer` để thay đổi tên, số điện thoại và mật khẩu; `/dashboard/buyer/orders` là trang giữ chỗ cho tính năng lịch sử mua hàng trong tương lai; còn `/dashboard/buyer/quotes` dùng cho các quy trình báo giá hiện có và theo dõi tiến độ.

Đường dẫn cũ `/dashboard/quotes` sẽ chuyển hướng theo vai trò của người dùng và giữ nguyên thông tin phân trang.

- `PATCH /api/v1/account`: yêu cầu người dùng đã đăng nhập với vai trò BUYER; nhận JSON `{ name, phone }`.
- `POST /api/v1/account/password`: yêu cầu người dùng đã đăng nhập với vai trò BUYER; nhận JSON `{ currentPassword, newPassword, confirmPassword }`. Giới hạn tối đa năm lần thử trong mỗi khoảng 15 phút. Sau khi đổi mật khẩu thành công, tất cả phiên đăng nhập sẽ bị thu hồi và người dùng cần đăng nhập lại.

Cả hai endpoint đều sử dụng định dạng phản hồi chuẩn và xác thực dữ liệu ở phía máy chủ. Danh tính tài khoản được lấy từ phiên đăng nhập. Không cần thay đổi lược đồ cơ sở dữ liệu hoặc biến môi trường.

Quotation lists use a compact, single-open accordion in both buyer and artisan
dashboards. Collapsed rows show the request description and current status;
expanded panels retain existing actions. Input validation appears under fields,
and request feedback stays inside the affected quotation or creation form.

### Bản đồ xưởng gốm

- Bản đồ dùng React Leaflet và ô bản đồ OpenStreetMap, không cần khóa API.
- `/map` hiển thị các xưởng đã duyệt với tài khoản nghệ nhân; tìm kiếm theo tên xưởng hoặc làng nghề. `/map?slug=<slug>` chọn xưởng và mở vị trí tương ứng.
- Tọa độ lấy từ `ArtisanProfile.latitude` và `longitude`. Xưởng thiếu tọa độ hợp lệ vẫn có trong danh sách nhưng không có điểm đánh dấu. Không tạo tọa độ minh họa.
- Trang chủ hiển thị các vị trí công khai; trang trưng bày chỉ hiển thị vị trí của xưởng đó. Dữ liệu được đọc phía máy chủ theo từng lô 200 bản ghi, không thêm API công khai mới.
- Giữ hiển thị ghi công OpenStreetMap, sử dụng bộ nhớ đệm mặc định của trình duyệt và không tải trước ô bản đồ để dùng ngoại tuyến.
- Kiểm tra thủ công: tìm kiếm/xóa tìm kiếm, chọn điểm đánh dấu để cuộn đến dòng tương ứng, mở trang xưởng, liên kết có `slug`, trường hợp thiếu tọa độ và bố cục điện thoại. Kiểm tra kết nối mạng nếu ô bản đồ không tải được.
