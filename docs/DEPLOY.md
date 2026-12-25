# Đưa vCraft lên web: Netlify (chạy app) và Supabase (database, ảnh)

Gói miễn phí của cả hai. Database và bucket ảnh nằm trên Supabase, app chạy bằng function của Netlify. **Lúc build không chạy migration hay seed**: hai việc đó làm từ máy của Ân.

Tên site: `vcraft-web` (https://vcraft-web.netlify.app).

## Phần của Ân

Cần: Docker Desktop đang chạy, `npm install` đã chạy, file `.env` local có `DEMO_PASSWORD`.

1. Chép `.env.supabase.example` thành `.env.supabase` (nếu chưa có) và điền 3 giá trị. File ghi rõ lấy từng cái ở đâu.
2. `npm run deploy:check` — chỉ đọc. Gửi toàn bộ kết quả cho người hỗ trợ. Kết quả không có khóa, mật khẩu hay dữ liệu người dùng.
3. `npm run deploy:db` — sao lưu vào `.hoangan/backup/`, nâng cấp cấu trúc, bật RLS, tạo bucket private. Hỏi `DONGY` trước khi làm. Chạy lại được.
4. `npm run deploy:seed` — thêm tài khoản, sản phẩm, đơn hàng và ảnh demo. Không sửa dữ liệu khác.
5. `npm run deploy:env` — hỏi tên site, ghi `netlify.env`. Chạy lại vẫn giữ khóa cũ (đổi khóa làm hỏng tem QR đã in).
6. Gửi `netlify.env` cho Đạt qua kênh riêng (không gửi vào nhóm chat, không commit). **Đợi Đạt báo đã nhập xong rồi mới push**, để chỉ tốn một lần deploy.
7. Push (lệnh cuối làm Netlify tự deploy):

   ```
   git push origin hoangan
   git fetch origin
   git push origin origin/hoangan:main
   ```

8. Khi deploy xong: `npm run smoke -- https://vcraft-web.netlify.app`.
9. `npm run deploy:sample -- https://vcraft-web.netlify.app` — thêm ảnh và nội dung mới cho dữ liệu mẫu cũ (sản phẩm `bt-product-*`). Phải chạy sau khi web đã deploy, vì ảnh nằm trong bản web. In số dòng sẽ đổi rồi hỏi `DONGY`; dòng đã có người sửa được giữ nguyên, chạy lại không đổi gì.

## Phần của Đạt

Site `vcraft-web` đã được tạo và nối với repo, nên chỉ còn:

1. [app.netlify.com](https://app.netlify.com) → project `vcraft-web` → **Project configuration → Environment variables → Add a variable → Import from a .env file**: dán nội dung `netlify.env`. Không thêm tiền tố `NEXT_PUBLIC_` cho bất kỳ khóa nào. Báo Ân là đã xong.
2. **Project configuration → Developer settings → Continuous deployment → Branches and deploy contexts**: Branch deploys = **None**, tắt **Deploy Previews**. Kiểm tra nhánh production là `main`.
3. Ân push thì Netlify tự deploy, không cần bấm gì. Nếu không tự chạy: **Deploys → Trigger deploy**.
4. Xem lỗi: **Deploys** → bấm vào bản deploy (log build); **Logs → Functions** (lỗi lúc chạy).
5. Quay lại bản cũ: **Deploys** → chọn bản đã chạy tốt → **Publish deploy** (không tốn credit).

## Lỗi thường gặp

| Hiện tượng | Nguyên nhân và cách xử lý |
|---|---|
| Mọi trang có dữ liệu báo lỗi 500 | Thiếu biến môi trường hoặc sai `DATABASE_URL`. Nhập lại `netlify.env` rồi deploy lại. |
| Log có `Query engine ... not found` | Thêm vào `netlify.toml`: `[functions]` và `included_files = ["node_modules/.prisma/client/**"]`, rồi báo Ân. |
| Đăng nhập hoặc lưu bị 403 | `PUBLIC_APP_URL` khác địa chỉ đang mở. Chạy lại `deploy:env` với đúng tên site. |
| Ảnh không hiện | Sai `SUPABASE_URL`/`SUPABASE_SECRET_KEY`, hoặc chưa chạy `deploy:seed`. |
| Web ngừng hẳn, báo "Site not available" | Hết credit Netlify trong tháng. |
| Web lỗi database sau vài ngày không ai dùng | Project Supabase đã tạm dừng. Mở trang Supabase → **Restore/Resume**. |
| `deploy:check` báo "KHÔNG NHẬN RA" | Không chạy `deploy:db`. Gửi kết quả cho người hỗ trợ. |

## Giới hạn miễn phí

- **Netlify:** 300 credit/tháng. Mỗi lần deploy production tốn 15 credit (khoảng 20 lần nếu không tính lượt truy cập), nên **không push lên `main` lắt nhắt**. Hết credit thì web tạm dừng. Function chạy ở Ohio, tối đa 60 giây, request tải file tối đa khoảng 4,5 MB (app gửi từng ảnh và thu nhỏ ảnh lớn).
- **Supabase:** 500 MB database, 1 GB ảnh, tạm dừng sau khoảng 1 tuần không dùng.

## Làm lại database từ đầu (chỉ khi cả nhóm đồng ý)

Dữ liệu cũ sẽ mất. Cách an toàn: tạo **project Supabase mới** (nên chọn vùng `East US (Ohio)`, gần function Netlify), điền `.env.supabase` mới rồi chạy lại từ bước 2. Xóa project cũ chỉ sau khi bản mới chạy tốt. Không có lệnh xóa nào trong script.

## Ghi chú

- `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` được chép vào `netlify.env` theo yêu cầu của nhóm. App này (Next.js) **không đọc** hai biến đó; kết nối thật dùng `DATABASE_URL`, `SUPABASE_URL` và `SUPABASE_SECRET_KEY`.
- Bản chạy trên máy không đổi: ảnh vẫn lưu trên ổ đĩa (`MEDIA_STORAGE` để trống).
