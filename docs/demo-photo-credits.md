# Ảnh demo — nguồn và giấy phép

Ảnh trong `prisma/demo-assets/` chỉ dùng cho dữ liệu demo (`npm run db:seed:demo`). Tất cả lấy từ Wikimedia Commons, đã thu nhỏ còn 1200 px ở cạnh dài và nén JPEG (tổng dưới 3 MiB). Seed đọc từ đây rồi đưa qua đường xử lý upload 4.2.

Ảnh tĩnh của web nằm trong `public/images/`: `san-pham/` (36 ảnh cho 12 loại sản phẩm mẫu × 3 nhóm màu men, và 6 ảnh `demo-*` cho sản phẩm demo), `cong-doan/` (6 công đoạn), `news/`, ảnh bìa và ảnh mặc định. Dữ liệu mẫu trỏ tới các ảnh này theo [prisma/sample-images.ts](../prisma/sample-images.ts). `chung-nhan/` là giấy chứng nhận minh họa do nhóm tự vẽ.

## Ghi chú trung thực

- Ảnh trong `prisma/demo-assets/`: 7 ảnh CC0, 17 ảnh CC BY-SA. Không tìm được ảnh quy trình làm gốm ở Bát Tràng theo CC0 hoặc CC BY, nên ảnh các bước chế tác phải dùng CC BY-SA (cần ghi tác giả; ảnh đã nén là bản phái sinh, nếu phân phối lại phải giữ giấy phép CC BY-SA).
- Các ảnh `25`–`28`, `31`, `32` và phần lớn ảnh trong `san-pham/` là hiện vật bảo tàng (gốm Chu Đậu, Tây Sơn, Lý, Trung Quốc, Hàn Quốc, châu Âu), **không phải sản phẩm của các xưởng hư cấu** trong demo; chỉ dùng minh họa. Không nói với hội đồng đó là hàng Bát Tràng hiện nay.
- Ảnh quy trình chụp tại Bát Tràng nhưng không phải xưởng hư cấu trong demo.
- Tên xưởng, nhân vật trong dữ liệu demo là hư cấu.

## Danh sách

Tác giả, ảnh gốc, giấy phép và ghi chú từng ảnh nằm ở một nơi duy nhất: [src/shared/config/photo-credits.json](../src/shared/config/photo-credits.json). Trang công khai `/credits` đọc cùng file đó. `file` là ảnh gốc trong `prisma/demo-assets/` hoặc đường dẫn bắt đầu bằng `public/`; `copies` là các bản cắt lại của ảnh đó trong `public/images/`. Khi thêm hoặc đổi ảnh, chỉ sửa file JSON; test `tests/photo-credits.test.ts` báo lỗi nếu có ảnh thiếu mục.
