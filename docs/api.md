# API JSON v1

Các Route Handler đọc công khai nhận GET hoặc HEAD. GET trả JSON UTF-8. HEAD trả cùng mã trạng thái, không có body. OPTIONS trả 204 và header Allow. Các endpoint chi tiết không nhận query string.

| GET                     | data khi trả 200                                                                                                                                                |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| /api/v1/villages/{slug} | id, slug, name của làng                                                                                                                                         |
| /api/v1/artisans/{slug} | slug, name, story, isOpen, village.name của xưởng công khai                                                                                                     |
| /api/v1/batches/{code}  | code, quantity, qrIssuedAt, product (id, name, category, story, images, artisan.slug, artisan.name, artisan.village.name) và logs gồm title, occurredAt, images |

Slug gồm chữ thường ASCII, chữ số, phân tách bằng dấu gạch ngang. Mã lô chấp nhận chữ ASCII, số, gạch ngang và gạch dưới. Giới hạn 100 ký tự. Thời điểm nhật ký là ISO 8601 UTC.

```json
{
  "status": "success",
  "message": "Thành công",
  "data": { "id": "demo", "slug": "bat-trang", "name": "Làng gốm Bát Tràng" }
}
```

Lỗi dùng cùng ba trường với status bằng error và data bằng null. Tham số sai trả 400, bản ghi thiếu, chưa công khai hoặc URL API v1 không tồn tại trả 404. POST, PATCH, PUT và DELETE trả 405 kèm Allow. Lỗi nội bộ trả 500 với thông báo chung.

```js
const response = await fetch("/api/v1/batches/BATCH-001");
const result = await response.json();
if (!response.ok) throw new Error(result.message);
console.log(result.data.logs);
```

Các trang HTML tương ứng là /artisan/{slug} và /trace/{code}. Trang gọi trực tiếp service trên server.

## Xác thực, phân quyền và hồ sơ

| Phương thức và URL         | Đầu vào                                                                                | Kết quả                                                                                                                                     |
| -------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| POST /api/v1/auth/register | JSON name, email, phone, password, role (BUYER hoặc ARTISAN)                           | 201 và role. Nghệ nhân có xưởng PENDING                                                                                                     |
| POST /api/v1/auth/login    | JSON email, password                                                                   | 200 và role, đặt cookie phiên HttpOnly                                                                                                      |
| POST /api/v1/auth/logout   | Cookie phiên                                                                           | 200, thu hồi phiên trên server                                                                                                              |
| GET /api/v1/workshop       | Cookie nghệ nhân                                                                       | 200, hồ sơ của chính người dùng và version                                                                                                  |
| PUT /api/v1/workshop       | name, story, familyHistory, latitude, longitude, isOpen, images, certificates, version | 200, hồ sơ mới. Gửi hai tọa độ cùng nhau hoặc cả hai null; tọa độ phải quanh Bát Tràng (20,93–21,03 N; 105,86–105,97 E), ngoài vùng trả 400 |
| POST /api/v1/uploads       | multipart/form-data với purpose và trường files lặp lại                                | 201, mảng id, url, thumbnailUrl, width, height, bytes                                                                                       |
| GET /media/{id}/{variant}  | variant: web (tối đa 1600 px), card (640 px) hoặc thumb (320 px)                       | Ảnh WebP hoặc 404. Ảnh khách chưa đăng nhập xem được: `Cache-Control: public, max-age=3600`; ảnh khác: `private, no-store`                  |

Login và register giới hạn 10 lượt mỗi email mỗi thao tác trong cửa sổ 15 phút (429). Cookie hết hạn sau 7 ngày, SameSite=Lax, Secure ở production. API ghi từ trình duyệt kiểm tra Origin (khớp địa chỉ yêu cầu hoặc `PUBLIC_APP_URL`, hoặc trình duyệt gửi `Sec-Fetch-Site: same-origin` — cần cho dev tunnel vì nó đổi Origin). Xử lý lỗi theo hợp đồng JSON, gồm 400 dữ liệu sai, 401 thiếu phiên hoặc sai đăng nhập, 403 thiếu quyền, 409 trùng tài khoản hoặc hồ sơ đã thay đổi, 413 quá dung lượng và 415 sai loại nội dung.

Upload nhận 1–6 JPEG, PNG hoặc WebP tĩnh, tối đa 5 MiB và 24 megapixel mỗi ảnh. WebP hiển thị tối đa 1600 px, thumbnail 320 px, giữ tỷ lệ. Purpose nhận workshop, certificate, product hoặc production-log. Lưu url vào đúng trường ảnh của đối tượng sở hữu. Ảnh chưa gắn chỉ chủ xưởng xem được. Công khai ảnh khi gắn vào hồ sơ đã duyệt hoặc sản phẩm/lô công khai thuộc đúng xưởng.

Hạn mức upload theo xưởng (hằng số trong `src/backend/services/media.ts`):

| Hằng số                      | Giá trị | Ý nghĩa                                                                   |
| ---------------------------- | ------- | ------------------------------------------------------------------------- |
| `UPLOAD_REQUESTS_PER_15_MIN` | 20      | Số request POST /api/v1/uploads mỗi xưởng trong một cửa sổ 15 phút        |
| `MEDIA_QUOTA_PENDING`        | 30      | Tổng số ảnh một xưởng chờ duyệt được lưu (đủ cho ảnh xưởng và chứng nhận) |
| `MEDIA_QUOTA_APPROVED`       | 600     | Tổng số ảnh một xưởng đã duyệt được lưu                                   |

Vượt số request trả 429. Vượt tổng số ảnh trả 409 kèm số ảnh đang có, số còn lại và cách xử lý. Mã 409 được chọn thay vì 413 vì bản thân request hợp lệ; nó chỉ xung đột với số ảnh xưởng đang lưu, còn 413 vẫn dành cho từng ảnh quá 5 MiB hoặc body quá lớn. Server kiểm tra rate limit và hạn mức sơ bộ trước khi đọc body, nên request bị từ chối không làm server đọc tới 30 MiB. Hạn mức chính thức được kiểm tra lại trong transaction có khóa dòng `ArtisanProfile` (`SELECT ... FOR UPDATE`), nên nhiều request đồng thời không vượt được hạn mức. Request bị từ chối không để lại file trên đĩa. Xưởng chờ duyệt vẫn upload được ảnh `workshop` và `certificate` trong hạn mức.

Module sản phẩm và chào giá gọi workshopId(true) ngay trên server trước khi thực hiện thao tác nghiệp vụ, kiểm tra quyền sở hữu đối tượng trong transaction khi ghi. Module quản trị duyệt xưởng cập nhật ArtisanProfile.approval. Mỗi yêu cầu đọc lại vai trò và trạng thái duyệt từ PostgreSQL. API artisans/{slug} bổ sung familyHistory, latitude, longitude, images và certificates.

## Sản phẩm và nhật ký sản xuất (4.3)

Mọi endpoint ghi yêu cầu cookie của nghệ nhân có xưởng đã duyệt (APPROVED), body JSON và kiểm tra Origin như trên. Quyền sở hữu sản phẩm/lô/mốc được kiểm tra trong cùng transaction với thao tác ghi. Sản phẩm, lô hoặc mốc của xưởng khác trả 404 như bản ghi không tồn tại.

| Phương thức và URL                   | Đầu vào                                                                                                | Kết quả                                                  |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| POST /api/v1/products                | name, category, price (VND, số nguyên ≥ 0), story, images, published                                   | 201, id, name, category, price, story, images, published |
| PUT /api/v1/products/{id}            | Như POST, gửi đủ các trường; thêm `version` = `updatedAt` đã thấy (nếu gửi mà sản phẩm đã đổi thì 409) | 200, sản phẩm sau khi lưu                                |
| POST /api/v1/products/{id}/batches   | quantity (1–1.000.000)                                                                                 | 201, code, quantity, qrIssuedAt. Mã lô do server sinh    |
| POST /api/v1/batches/{code}/logs     | occurredAt (ISO 8601 có múi giờ, không ở tương lai), title, images                                     | 201, id, occurredAt, title, images                       |
| PUT /api/v1/batches/{code}/logs/{id} | Như POST; thêm `seen` = {occurredAt, title, images} đã thấy (nếu gửi mà mốc đã đổi thì 409)            | 200, mốc sau khi lưu                                     |

Giới hạn: name 2–120 ký tự, category 1–60, story tối đa 5000, title 2–120. images của sản phẩm tối đa 24 URL, của mốc tối đa 12; URL trùng được gộp. Mỗi URL phải có dạng `/media/{id}/web` lấy từ POST /api/v1/uploads của chính xưởng, với purpose `product` cho sản phẩm và `production-log` cho mốc; sai trả 400.

Mốc của một lô luôn được trả theo `occurredAt` tăng dần, cùng thời điểm thì theo id. Thứ tự này là thứ tự các bước chế tác trên trang chi tiết sản phẩm và trang truy xuất.

**Điều kiện công khai:** `published: true` chỉ được nhận khi sản phẩm có ít nhất một lô kèm một mốc nhật ký có ảnh, nếu không trả 409 kèm hướng dẫn. Vì vậy POST luôn tạo bản nháp (`published: false`); sau khi thêm lô và mốc có ảnh thì PUT với `published: true`. Sản phẩm đã công khai từ trước vẫn sửa được và không bị gỡ.

Trang danh mục `/products` nhận `q`, `category`, `min`, `max` (chấp nhận `2.000.000`), `sort`, `page`, `workshop` (slug xưởng) và `view=workshops` (liệt kê xưởng thay cho sản phẩm). Tìm kiếm ở mọi nơi không phân biệt dấu và chữ hoa.

Trang công khai `/products/{id}` hiện ảnh QR và link `/trace/...` của từng lô đã phát hành QR; file tem in vẫn chỉ dành cho chủ lô. Trang chỉ hiển thị sản phẩm `published` của xưởng đã duyệt, gồm 20 lô mới nhất và timeline từng lô. Ảnh sản phẩm và ảnh mốc trở thành công khai theo quy tắc ảnh ở trên.

## Mã QR theo lô và trang truy xuất (4.4)

Mỗi lô có một mã duy nhất do server sinh (`BT-` + 10 ký tự hex). Mọi sản phẩm cùng lô in chung một QR. Nội dung QR là `{PUBLIC_APP_URL}/trace/{code}`; thiếu hoặc sai `PUBLIC_APP_URL` thì endpoint tải QR trả 500. Tạo lô sẽ phát hành QR ngay và ghi `qrIssuedAt`.

| Phương thức và URL                            | Đầu vào                           | Kết quả                                                                           |
| --------------------------------------------- | --------------------------------- | --------------------------------------------------------------------------------- |
| GET /api/v1/batches/{code}/qr?format=png\|svg | Cookie nghệ nhân đã duyệt, chủ lô | 200 ảnh PNG 1024 px hoặc SVG để in (tải về). 409 nếu lô chưa phát hành QR         |
| POST /api/v1/batches/{code}/qr                | Cookie nghệ nhân đã duyệt, chủ lô | 200, code, qrIssuedAt, traceUrl. Phát hành QR cho lô cũ; gọi lại giữ mốc đầu tiên |

Lô của xưởng khác trả 404. `format` mặc định là png, giá trị khác trả 400.

Trang công khai `/trace/{code}` và GET /api/v1/batches/{code} dùng chung một truy vấn. Chỉ lô thuộc sản phẩm `published` của xưởng đã duyệt mới hiển thị, ngoài ra trả 404. Trang kể lại hành trình theo thứ tự `occurredAt` kèm ảnh minh chứng từng bước. Có thể thêm route ký `/trace/{code}/{signature}` sau này (B.3) bằng cách render cùng component `TraceView` và nối chữ ký trong `traceUrl`.

## Báo giá mua sỉ (6.1, 6.2)

Dashboard Buyer dùng `/dashboard/buyer/quotes`; Artisan dùng `/dashboard/artisan/quotes`. URL cũ `/dashboard/quotes` chuyển hướng theo vai trò và giữ tham số `page`. Tất cả endpoint báo giá yêu cầu cookie phiên. Dữ liệu trả về dùng hợp đồng JSON v1.

| Phương thức                | Ý nghĩa                                                                                                                                                                                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET /api/v1/quotes?page=1  | Trả items và hasNext, 10 yêu cầu mỗi trang. Buyer xem yêu cầu của mình cùng các báo giá. Nghệ nhân đã duyệt xem lời mời và báo giá của chính xưởng.                                                                                                    |
| POST /api/v1/quotes        | Buyer lưu nháp với category, description, quantity, budget (VND hoặc null), deadline (ISO 8601 có múi giờ, phải sau hôm nay theo giờ Việt Nam), workshop (slug của xưởng duy nhất nhận yêu cầu, hoặc null/bỏ trống để gửi mọi xưởng phù hợp). Trả 201. orderType: `READY` (hàng có sẵn hoặc trộn mẫu) hoặc `CUSTOM` (làm theo yêu cầu, in logo). Số lượng tối thiểu 10 với READY, 30 với CUSTOM, bỏ trống tính như 10; thiếu trả 400. Cùng quy tắc khi sửa bản nháp (action `edit`, bỏ trống thì giữ loại đã lưu); yêu cầu tạo cho phần thiếu (`replace`) được miễn. |
| PATCH /api/v1/quotes/{id}  | Gửi JSON gồm action, version hiện tại và dữ liệu bên dưới. Trả id, state, version mới.                                                                                                                                                                 |
| DELETE /api/v1/quotes/{id} | Khách xóa bản nháp của mình. 409 nếu đã gửi.                                                                                                                                                                                                           |

| action   | Người thực hiện và dữ liệu                                                                                                                                                                                                                                                                                                                                                                 |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| edit     | Buyer sở hữu đơn, gửi lại các trường bản nháp.                                                                                                                                                                                                                                                                                                                                             |
| send     | Buyer gửi nháp còn hạn. Hệ thống xác định xưởng đã duyệt có sản phẩm công khai cùng phân loại, so khớp chính xác và bỏ qua hoa thường. Nếu chưa có xưởng phù hợp, giữ đơn ở bản nháp.                                                                                                                                                                                                      |
| bid      | Xưởng được mời tạo/sửa đơn giá VND unitPrice, năng lực quantity và ngày hoàn thành completionDate. Lần đầu chuyển đơn sang ARTISANS_BIDDING.                                                                                                                                                                                                                                               |
| reselect | Buyer sở hữu đơn, đơn ở BUYER_ACCEPTED và một xưởng được chọn đang SUSPENDED (kể cả đã thanh toán). Tiền đang giữ được hoàn toàn bộ, đơn quay về ARTISANS_BIDDING; `canReselect` cho biết khi nào dùng được. Phần đã bị hủy không được chia lại.                                                                                                                                           |
| pay      | Buyer trả cho các phần chưa trả (BUYER_ACCEPTED, IN_PRODUCTION hoặc DELIVERED). Server tính tiền và giữ theo từng phần. Xưởng trong phần cần trả đang SUSPENDED thì 409.                                                                                                                                                                                                                   |
| confirm  | Buyer gửi `bidId`: đã nhận hàng, giải ngân phần đó. Chỉ khi xưởng đã báo giao đủ, tiền đang giữ và xưởng không SUSPENDED.                                                                                                                                                                                                                                                                  |
| complain | Buyer gửi `bidId`, `note` (5–1000 ký tự): chưa nhận được hàng. Được gửi khi xưởng đã báo giao, hoặc đã quá ngày hoàn thành trong chào giá của chính xưởng đó mà chưa giao xong; phần đó phải đang giữ tiền. Không tự hoàn: Admin xem rồi quyết định. Xưởng vẫn báo giao được, khiếu nại còn mở tới khi người mua xác nhận hoặc Admin quyết định.                                           |
| split    | B.1: Buyer chia đơn cho nhiều xưởng khi đơn ở ARTISANS_BIDDING: `allocations` gồm 2–20 phần `{bidId, quantity}`, bidId không trùng. Tổng `quantity` phải đúng bằng số lượng đơn (sai trả 400); mỗi phần không vượt năng lực xưởng đã chào, xưởng còn APPROVED và chào giá còn hiệu lực (sai trả 409). Thành công: đơn sang BUYER_ACCEPTED, `acceptedQuantity` từng xưởng = phần được giao. |
| cancel   | Buyer hủy yêu cầu khi chưa chọn xưởng (SENT_TO_ARTISANS, ARTISANS_BIDDING), hoặc đơn đã chốt (BUYER_ACCEPTED) khi không có khoản tiền nào đang giữ hay đã giải ngân: phần đã chốt về 0 → CANCELLED; đã có tiền thì 409. Xưởng thấy "Yêu cầu đã hủy".                                                                                                                                       |
| replace  | Buyer tạo bản nháp mới cho phần đã bị hủy của đơn, chỉ một lần mỗi đơn (`replacesId` là duy nhất); lần hai 409.                                                                                                                                                                                                                                                                            |
| accept   | Buyer gửi bidId để chọn một chào giá còn hiệu lực, đủ số lượng của đơn.                                                                                                                                                                                                                                                                                                                    |
| start    | Xưởng được chọn chuyển BUYER_ACCEPTED sang IN_PRODUCTION, **chỉ khi mọi phần đã thanh toán** và không xưởng nào cùng đơn bị khóa.                                                                                                                                                                                                                                                          |
| deliver  | Xưởng xác nhận đã giao phần được nhận. Đơn chuyển DELIVERED khi tất cả phần đã nhận đều giao đủ.                                                                                                                                                                                                                                                                                           |

Trên giao diện, người mua chia đơn ở mục "Chia đơn cho nhiều xưởng" của đơn đang chào giá; Admin xem đơn, tiến độ, xử lý tiền tại `/admin/orders`.

Đơn chia nhiều xưởng (B.1): xưởng được chọn đầu tiên bấm `start` đưa cả đơn sang IN_PRODUCTION; mỗi xưởng `deliver` phần của mình (không bắt `version` khớp, vì xưởng khác giao cũng làm `version` tăng; giao lần hai bị 409); đơn chỉ sang DELIVERED khi mọi xưởng đã giao đủ. `pay` cộng đơn giá × phần nhận của từng xưởng. `reselect` khi bất kỳ xưởng được chọn bị khóa sẽ trả các phần còn hiệu lực về 0 để người mua chia lại.

Riêng `bid` không bắt `version` của đơn khớp (chào giá của xưởng khác cũng làm `version` tăng, nên hai xưởng chào cùng lúc đều được nhận). Khi xưởng sửa chào giá đã có, gửi thêm `bidUpdatedAt` (trường `updatedAt` của `bid` trong GET /api/v1/quotes); nếu chào giá đã đổi từ lúc đó thì trả 409, không ghi đè. Không gửi `bidUpdatedAt` thì server so `version` của đơn như cũ. Sau mỗi chào giá, `version` của đơn vẫn tăng, nên người mua đang xem bản cũ mà chốt sẽ nhận 409.

Mỗi thay đổi chạy trong transaction và khóa dòng QuoteRequest trước khi đọc trạng thái. Phiên bản cũ hoặc thao tác sai trạng thái trả 409. Client tải lại danh sách để lấy phiên bản mới. Dữ liệu không hợp lệ trả 400, thiếu phiên trả 401, sai quyền trả 403 và đơn không thuộc Buyer trả 404.

## Kiểm duyệt hộ gia đình (7.1, Admin)

Trang `/admin/workshops` (danh sách) và `/admin/workshops/{id}` (chi tiết) chỉ dành cho ADMIN. Chưa đăng nhập bị chuyển về `/login`, vai trò khác về dashboard của mình. Điều hướng chung của khu quản trị nằm ở `src/app/admin/layout.tsx`. Task 7.2 và B.4 thêm link vào đó.

| Phương thức và URL                 | Đầu vào                                                                                                                  | Kết quả                                                                                                                     |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| GET /api/v1/admin/workshops        | Query `status` (PENDING mặc định, APPROVED, RESTRICTED, SUSPENDED, BANNED, REJECTED), `q` (tên xưởng hoặc email), `page` | 200, status, q, page, hasNext, items (20 hồ sơ mỗi trang, cũ nhất trước)                                                    |
| GET /api/v1/admin/workshops/{id}   | —                                                                                                                        | 200, hồ sơ đầy đủ: chủ hộ, email, SĐT, làng, lịch sử, câu chuyện, tọa độ, ảnh, chứng nhận, ngày đăng ký, lần duyệt gần nhất |
| PATCH /api/v1/admin/workshops/{id} | JSON `approval`, `version` (đang xem), `reviewNote`, `confirmName` (chỉ khi BANNED)                                      | 200, hồ sơ sau khi cập nhật, version mới                                                                                    |

Bảng chuyển trạng thái (ngoài bảng trả 409):

| Từ         | Sang được                     |
| ---------- | ----------------------------- |
| PENDING    | APPROVED, REJECTED            |
| APPROVED   | RESTRICTED, SUSPENDED, BANNED |
| RESTRICTED | APPROVED, SUSPENDED, BANNED   |
| SUSPENDED  | APPROVED, RESTRICTED, BANNED  |
| BANNED     | (trạng thái cuối)             |
| REJECTED   | PENDING ("Mở lại hồ sơ")      |

Mọi chuyển trạng thái trừ sang APPROVED (gồm REJECTED, RESTRICTED, SUSPENDED, BANNED và REJECTED → PENDING) bắt buộc `reviewNote` từ 5 đến 1000 ký tự, thiếu trả 400. Mở lại hồ sơ đưa xưởng về chờ duyệt: nghệ nhân sửa được hồ sơ và tải chứng nhận bổ sung nhưng chưa được đăng bán, sau đó admin duyệt hoặc từ chối lại. Mỗi lần đổi trạng thái ghi `reviewedById`, `reviewedAt`, `reviewNote` và tăng `version`. Cập nhật chỉ thành công khi hồ sơ vẫn đúng trạng thái và `version` mà admin đang xem. Nếu nghệ nhân vừa lưu hồ sơ (PUT /api/v1/workshop cũng tăng `version`) hoặc admin khác vừa quyết định, API trả 409 và admin cần tải lại. Chỉ hồ sơ thuộc tài khoản ARTISAN được kiểm duyệt. API không đổi vai trò người dùng và không chạm tài khoản Admin. Lỗi: 401 chưa đăng nhập, 403 không phải Admin hoặc Origin lạ, 404 không có hồ sơ.

Mỗi hồ sơ trong danh sách, chi tiết và kết quả PATCH có thêm `openOrders`: số đơn sỉ xưởng được chọn (QuoteBid có `acceptedQuantity` > 0) mà đơn đang ở BUYER_ACCEPTED hoặc IN_PRODUCTION. Trang chi tiết và các dialog xử lý hiện số đơn này; xưởng RESTRICTED không còn đơn nào thì trang chi tiết ghi “Đã hết đơn dở dang”. Không có chuyển trạng thái tự động. Trường này chỉ đọc, không đổi đơn sỉ.

Quyết định có hiệu lực ở request kế tiếp vì mỗi request đọc lại trạng thái duyệt từ PostgreSQL. BANNED cần `confirmName` đúng tên xưởng, sai trả 400.

Ba mức xử lý:

| Mức                                | Nhận đơn mới                                                                  | Đơn đang làm                                               | Trang công khai                                           |
| ---------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------- |
| RESTRICTED (“Hiện không nhận đơn”) | Không (không mời, không chào giá, không bị chốt/chia, không tạo sản phẩm mới) | Sản xuất, giao, ghi nhật ký bình thường                    | Vẫn hiện, ghi “Xưởng hiện không nhận đơn”, không lộ lý do |
| SUSPENDED                          | Không                                                                         | Đứng yên                                                   | 404                                                       |
| BANNED                             | Không                                                                         | Đứng yên (hủy và hoàn tiền thuộc bước giữ tiền trung gian) | 404                                                       |

Xưởng SUSPENDED/BANNED/REJECTED không tạo hay sửa sản phẩm, lô, mốc, không chào giá; trang `/artisan/{slug}`, `/products/{id}`, `/trace/{code}` và ảnh công khai của xưởng trả 404. Tem có chữ ký `/trace/{code}/{signature}` hiện trang "Tem hợp lệ, nhưng thông tin này không còn được công khai". Mỗi lần đổi trạng thái thêm một dòng vào `WorkshopStatusChange` (từ, sang, lý do, admin, thời điểm); bảng chỉ cho thêm (trigger chặn UPDATE/DELETE) và hiện ở trang chi tiết xưởng.

Admin xem được ảnh đã gắn vào `images` hoặc `certificates` của mọi hồ sơ xưởng, kể cả xưởng chưa duyệt, qua `GET /media/{id}/{variant}`, để kiểm tra chứng nhận trước khi duyệt. Ảnh chưa gắn vào hồ sơ vẫn chỉ chủ xưởng xem được. Quy tắc cho người dùng khác giữ nguyên.

## Chữ ký mã QR truy xuất (B.3)

URL trong mã QR có dạng `{PUBLIC_APP_URL}/trace/{code}/{signature}`. `signature` là HMAC-SHA256 của thông điệp `vcraft-trace:v1:{code}` bằng khóa `QR_SIGNING_SECRET`, mã hóa base64url và cắt còn 22 ký tự (128 bit). 128 bit đủ để không thể đoán chữ ký, và URL vẫn ngắn nên QR in nhỏ vẫn quét được. Tiền tố `v1` cho phép đổi thuật toán sau này mà không nhầm với chữ ký cũ.

| Trang                              | Hiển thị                                                                                                                                                                                                        |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/trace/{code}/{signature}` đúng   | Huy hiệu "Đã xác thực bởi BQL Làng nghề" và toàn bộ hành trình. Lô không tồn tại hoặc không còn công khai: trang "Tem hợp lệ, nhưng thông tin này không còn được công khai" (200, không có tên xưởng hay lý do) |
| `/trace/{code}/{signature}` sai    | "Tem không hợp lệ hoặc đã bị chỉnh sửa": không huy hiệu, không timeline, không liên kết sang trang chưa xác thực. Áp dụng khi sửa mã lô, sửa/cắt chữ ký, đổi hoa/thường                                         |
| `/trace/{code}` (tem in trước B.3) | Hành trình như cũ kèm nhãn trung tính "Tem chưa có chữ ký xác thực", không huy hiệu                                                                                                                             |

Chữ ký được kiểm tra trước khi đọc database, nên mọi tem sai nhận cùng một cảnh báo; trang không cho biết sai mã lô hay sai chữ ký, cũng không cho biết lô có tồn tại hay không. So sánh dùng `timingSafeEqual` trên chuỗi đã mã hóa, sau khi kiểm tra độ dài.

Khóa: `QR_SIGNING_SECRET` (ít nhất 32 byte ngẫu nhiên, chỉ ở server) dùng để ký. Thiếu hoặc quá ngắn thì `GET|POST /api/v1/batches/{code}/qr` trả 500 "Máy chủ chưa cấu hình khóa ký mã QR", trước khi ghi `qrIssuedAt`; không có khóa mặc định. Khi đổi khóa, đặt khóa cũ vào `QR_SIGNING_SECRET_PREVIOUS`: khóa này chỉ dùng để kiểm tra, nên tem đã in vẫn hợp lệ trong thời gian chuyển tiếp. Bỏ biến này khi không còn tem cũ. Thiếu khóa thì mọi tem có chữ ký đều hiện cảnh báo, không bao giờ hiện huy hiệu.

Giới hạn: chữ ký chống làm giả tem cho mã lô bịa ra hoặc bị sửa. Nó **không** chống sao chép nguyên một tem thật (chụp hoặc in lại QR) để dán lên hàng giả, vì bản sao có cùng URL hợp lệ. Trang có huy hiệu cũng ghi rõ điều này. `GET /api/v1/batches/{code}` giữ nguyên hợp đồng, không cần chữ ký.

Sản phẩm có một category chính và danh sách extraCategories tùy chọn (tối đa 19 mục). Form xưởng nhận các tên phân cách bằng dấu phẩy. Phân phối báo giá xét cả phân loại chính lẫn phụ.

PATCH /api/v1/quotes/{id} với action `pay`, `confirm`, `complain` điều khiển tiền **mô phỏng** (không có cổng thanh toán, ví hay phí sàn).

- Mỗi phần của mỗi xưởng là một `PaymentHold`: HELD → RELEASED hoặc REFUNDED, kết thúc đúng một lần (unique index và trigger). Xưởng báo giao không giải ngân.
- `mockPaidAmount` là tổng đã trả (cộng dồn, kể cả đã hoàn). Với mọi đơn: đang giữ + đã giải ngân + đã hoàn = tổng đã trả. GET /api/v1/quotes trả thêm `code` (`VC-000123`), `onlyArtisan`, `replacement`, `paid`, `due` (chỉ người mua) và `bid.holds`; xưởng chỉ thấy phần của mình.
- Cấm xưởng (BANNED) hủy và hoàn ngay phần chưa giao trong cùng transaction; phần đã giao vẫn giữ. Đơn mà mọi phần bị hủy chuyển CANCELLED.
- "Hoàn tất" là DELIVERED, đã trả và không còn khoản HELD.

`POST /api/v1/admin/payments/{id}` (chỉ ADMIN), body `{ "action": "release" | "refund", "reason": "5–1000 ký tự", "seen": { "deliveredQuantity": 0, "disputed": true } }`. `seen` là trạng thái phần đơn như trang admin đang hiện; nếu giao hàng, khiếu nại hoặc khoản tiền đã đổi (kiểm trong cùng khóa với thao tác ghi) thì trả 409 “Đơn vừa thay đổi. Tải lại để xem trạng thái mới.” `release`: xưởng đã giao và (có khiếu nại, xưởng BANNED, hoặc quá 7 ngày; trường hợp cuối bình thường đã tự giải ngân). `refund`: có khiếu nại hoặc xưởng BANNED; phần được hoàn bị hủy khỏi đơn. Xưởng SUSPENDED: 409 cả hai. Mã lỗi: 400, 401, 403, 404, 409.

**Tự giải ngân sau 7 ngày.** Phần đã giao đủ, tiền đang giữ, không khiếu nại, xưởng còn hoạt động (APPROVED hoặc RESTRICTED) và đã quá 7 ngày kể từ lúc giao hoặc lúc giữ tiền (lấy mốc muộn hơn) thì tự chuyển RELEASED, lý do "Tự động giải ngân sau 7 ngày", `settledById` để trống. Không có tiến trình chạy nền: việc này chạy khi khách, xưởng hoặc admin mở trang đơn hàng, báo giá, doanh số, tổng quan hoặc gọi GET /api/v1/quotes; mỗi lần tối đa 20 khoản trong phạm vi người xem (admin: tất cả). `bid.holds[].autoReleaseAt` cho biết thời điểm dự kiến.

**Trang `/admin/orders`** nhận `q` (mã đơn, tên xưởng, tên khách, không phân biệt dấu), `state`, `min`, `max` (số lượng), `filter=short|waiting|disputed` (thiếu xưởng, chờ khách xác nhận, có khiếu nại) và `page`. Giá trị không hợp lệ được bỏ qua.

`POST /api/v1/admin/quotes/{id}/invitations` (chỉ ADMIN), body `{ "artisanIds": ["…"] }` (1–50): mời thêm xưởng APPROVED, kể cả khác phân loại, vào yêu cầu đang mở. Trả 201 `{ "invited": n }`. 404 nếu là bản nháp hoặc không tồn tại; 409 nếu đã đóng chào giá, khách chỉ gửi một xưởng, xưởng không nhận đơn hoặc đã được mời. Admin không chọn xưởng thay khách.

## Quản lý tài khoản khách hàng

Các endpoint dưới đây chỉ dành cho tài khoản `BUYER` đã đăng nhập. Gửi `Content-Type: application/json` và cookie phiên. Server lấy ID tài khoản từ phiên, không nhận ID do client cung cấp. Body không được chứa trường ngoài hợp đồng. Kiểm tra Origin và định dạng lỗi dùng cơ chế chung của API v1.

| Phương thức và URL            | Đầu vào JSON                                        | Kết quả                                                                     |
| ----------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------- |
| PATCH /api/v1/account         | `name`, `phone`                                     | 200, `data` gồm `name`, `email`, `phone` sau cập nhật                       |
| POST /api/v1/account/password | `currentPassword`, `newPassword`, `confirmPassword` | 200, `data: null`; thu hồi mọi phiên đăng nhập và xóa cookie phiên hiện tại |

### Cập nhật tên và số điện thoại

`PATCH /api/v1/account` yêu cầu đủ cả hai trường:

- `name`: chuỗi, bỏ khoảng trắng đầu/cuối, dài 2–100 ký tự.
- `phone`: số điện thoại Việt Nam khớp `^(?:0|\+84)[1-9]\d{8}$`, ví dụ `0912345678` hoặc `+84912345678`. Không chứa dấu cách.

Email chỉ được trả về để hiển thị, không thể sửa qua endpoint này. Không nhận `role`, `id` hoặc `passwordHash`.

```json
{
  "name": "Nguyễn Văn An",
  "phone": "0912345678"
}
```

Phản hồi thành công:

```json
{
  "status": "success",
  "message": "Đã lưu thông tin tài khoản.",
  "data": {
    "name": "Nguyễn Văn An",
    "email": "an@example.com",
    "phone": "0912345678"
  }
}
```

### Đổi mật khẩu

- `currentPassword`: chuỗi 1–128 ký tự; phải khớp mật khẩu hiện tại. Giá trị vượt giới hạn 72 byte của bcrypt bị từ chối.
- `newPassword`: ít nhất 10 ký tự, có chữ và số, tối đa 72 byte UTF-8.
- `confirmPassword`: chuỗi tối đa 128 ký tự, phải trùng chính xác với `newPassword`.
- Giới hạn 5 lần thử mỗi tài khoản trong một cửa sổ cố định 15 phút; vượt giới hạn trả 429. Lần thử có mật khẩu sai hoặc JSON đúng cú pháp nhưng không đạt validation cũng được tính.
- Mật khẩu mới được băm bằng bcrypt. Cập nhật mật khẩu và thu hồi mọi phiên được thực hiện trong cùng transaction; nếu mật khẩu đã bị đổi bởi thao tác khác, trả 409.
- Thành công kết thúc cả phiên hiện tại. Client cần chuyển người dùng về `/login`.

```json
{
  "currentPassword": "OldPassword123",
  "newPassword": "NewPassword456",
  "confirmPassword": "NewPassword456"
}
```

Phản hồi thành công:

```json
{
  "status": "success",
  "message": "Đã đổi mật khẩu. Vui lòng đăng nhập lại.",
  "data": null
}
```

| Mã lỗi | Ý nghĩa                                                                                                             |
| ------ | ------------------------------------------------------------------------------------------------------------------- |
| 400    | JSON hoặc trường không hợp lệ; mật khẩu xác nhận không khớp; mật khẩu hiện tại sai hoặc tài khoản không có mật khẩu |
| 401    | Chưa đăng nhập hoặc phiên đã hết hiệu lực                                                                           |
| 403    | Không phải BUYER hoặc Origin không hợp lệ                                                                           |
| 409    | Mật khẩu đã thay đổi đồng thời (endpoint đổi mật khẩu)                                                              |
| 413    | Body vượt 32 KiB                                                                                                    |
| 415    | Content-Type không phải application/json                                                                            |
| 429    | Vượt giới hạn đổi mật khẩu                                                                                          |
| 500    | Lỗi nội bộ, trả thông báo chung                                                                                     |

Trang `/dashboard/buyer` đọc thông tin tài khoản trực tiếp từ service trên server; chưa có `GET /api/v1/account`. Trang `/dashboard/buyer/orders` liệt kê các đơn đã chọn xưởng, đọc trực tiếp từ service trên server.

## Tìm kiếm tin tức cộng đồng

`GET /api/v1/news?q=...` là endpoint công khai, không yêu cầu đăng nhập, trả tối đa 10 tin cho ô gợi ý. Trang `/news?q=...&page=` liệt kê mọi tin khớp, 10 tin mỗi trang.

| Tham số | Quy tắc                                                                    |
| ------- | -------------------------------------------------------------------------- |
| `q`     | Tùy chọn; bỏ khoảng trắng đầu/cuối, tối đa 120 ký tự, không chứa ký tự NUL |

Tìm chuỗi con trong `title` hoặc `content`, không phân biệt hoa/thường. Các ký tự `%`, `_` và `\` được xử lý như ký tự thường, không phải wildcard. Không cam kết tìm kiếm bỏ dấu tiếng Việt.

Chỉ trả bài có `publishedAt` khác null và không ở tương lai. Kết quả sắp xếp theo `publishedAt` giảm dần, sau đó `id` tăng dần; tối đa 10 bài, không phân trang. Mỗi bài chỉ trả `id` và `title`. Thiếu `q`, từ khóa rỗng hoặc không có kết quả đều trả 200 với `data: []`.

Ví dụ: `GET /api/v1/news?q=g%E1%BB%91m`

```json
{
  "status": "success",
  "message": "Thành công",
  "data": [
    { "id": "example-news-id", "title": "Sự kiện giới thiệu gốm Bát Tràng" }
  ]
}
```

Từ khóa sai trả 400; lỗi nội bộ trả 500 với thông báo chung. Phản hồi lỗi giữ hợp đồng `{ status: "error", message, data: null }`.

Các trang HTML `/news` và `/news/{id}` đọc service trực tiếp trên server. Chưa có endpoint JSON `GET /api/v1/news/{id}`. Trang đọc bài hiển thị tác giả, nội dung và thời điểm muộn hơn giữa `createdAt`/`updatedAt` theo giờ Việt Nam; bài thiếu, nháp hoặc hẹn xuất bản trong tương lai trả 404. Tin ghim đứng đầu. Mỗi mục Thông báo, Sự kiện, Giới thiệu trên `/news` chỉ hiện bài thuộc loại đó; mục không có bài thì ẩn.

## Quản trị tin tức (7.2)

Chỉ ADMIN; yêu cầu ghi kiểm tra Origin như các API khác.

| Method và URL                  | Body                                                                                                                                                                                        | Kết quả                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| GET /api/v1/admin/news?page=   | —                                                                                                                                                                                           | 200, page, hasNext, items (20 bài, gồm cả nháp và hẹn giờ) |
| POST /api/v1/admin/news        | title (2–160), content (1–10000), category (`NOTICE`/`EVENT`/`INTRO`), imageUrl (hoặc null), status (`draft`/`publish`/`schedule`), publishAt (ISO, bắt buộc khi hẹn giờ, phải ở tương lai) | 201                                                        |
| GET /api/v1/admin/news/{id}    | —                                                                                                                                                                                           | 200                                                        |
| PUT /api/v1/admin/news/{id}    | như POST, thêm `version` = updatedAt đang xem                                                                                                                                               | 200; 409 nếu bài đã đổi                                    |
| PATCH /api/v1/admin/news/{id}  | `{ "pinned": true }`                                                                                                                                                                        | 200; không đổi updatedAt                                   |
| DELETE /api/v1/admin/news/{id} | `{ "version": "..." }`                                                                                                                                                                      | 200; 409 nếu bài đã đổi                                    |
| POST /api/v1/admin/news/images | multipart, đúng 1 trường `files`                                                                                                                                                            | 201, như /api/v1/uploads                                   |

`imageUrl` chỉ nhận ảnh do admin tải lên hoặc đường dẫn nội bộ `/images/...`. Ảnh tải lên chỉ công khai khi có bài đã đăng dùng nó. Nội dung hiển thị dạng văn bản, giữ xuống dòng, không dựng HTML. Sửa bài đã đăng giữ nguyên thời điểm đăng đầu tiên.

Sản phẩm có một category chính và danh sách extraCategories tùy chọn (tối đa 19 mục). Form xưởng nhận các tên phân cách bằng dấu phẩy. Phân phối báo giá xét cả phân loại chính lẫn phụ.

Thanh toán mô phỏng: xem phần giữ tiền trung gian ở mục báo giá phía trên.

## Gợi ý tìm kiếm (2.2)

`GET /api/v1/suggestions?q=` (công khai, tối đa 120 ký tự): tối đa 5 sản phẩm và 5 xưởng đang công khai, khớp theo tên sản phẩm, tên xưởng hoặc tên làng nghề. `data` là mảng `{ href, label }`. Giới hạn 300 lần/15 phút mỗi địa chỉ (`x-forwarded-for`) và 5000 lần/15 phút cho tất cả, quá thì 429; ô tìm kiếm vẫn tìm bình thường.

## Số liệu quản trị (B.4)

`GET /api/v1/admin/stats` (chỉ ADMIN, không cache): `activeWorkshops`, `pending`, `artisans`, `buyers`, `qrBatches`, `money` (`held`, `released`, `refunded`, chuỗi VND; chỉ `released` là doanh thu) và ba chuỗi `{ key, label, value }`: `workshops` (theo trạng thái duyệt), `quotes` (theo trạng thái đơn), `qrByMonth` (6 tháng gần nhất, giờ Việt Nam).

## Mua lẻ (giỏ hàng)

Mỗi sản phẩm mua lẻ từ 1 đến 9 chiếc, trả tiền khi nhận hàng (mô phỏng), không liên quan tới giữ tiền và doanh số đơn sỉ. Giỏ nằm trong `localStorage` của trình duyệt.

| URL | Nội dung |
| --- | --- |
| GET /api/v1/cart?ids=a,b | Công khai, không cache. Với mỗi id: `name`, `price` (chuỗi VND), `image`, `workshop`, `available`. Sản phẩm không còn công khai chỉ trả `id` và `available: false`. |
| POST /api/v1/retail-orders | Chỉ người mua. `key` (mã lần đặt, 16–64 ký tự), `recipientName`, `phone`, `address`, `note`, `items: [{productId, quantity 1–9, price}]`. Mỗi xưởng một đơn trong cùng transaction. Gửi lại cùng `key` trả đúng các đơn đã tạo. 409 nếu sản phẩm ẩn, giá 0, xưởng không nhận đơn hoặc giá đã đổi. |
| PATCH /api/v1/retail-orders/{id} | `{action}`: người mua `cancel` (khi PLACED), `receive` (khi SHIPPING); xưởng `ship`, `reject` kèm `reason` (khi PLACED). Đơn của người khác trả 404, sai trạng thái trả 409. |

Trạng thái: PLACED (Đã đặt) → SHIPPING (Đang giao) → RECEIVED (Đã nhận), hoặc CANCELLED. Cấm xưởng thì đơn PLACED của xưởng đó chuyển CANCELLED trong cùng transaction. Mã hiển thị `ML-000001`.
