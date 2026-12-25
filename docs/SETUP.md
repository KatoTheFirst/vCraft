# Cài vCraft trên máy chưa có gì

Dành cho bạn cùng nhóm hoặc giảng viên dùng **Windows 10/11**. Làm lần lượt từ trên xuống; cuối mục 4 bạn đăng nhập được cả ba vai trò. macOS/Linux xem [mục 9](#9-macos--linux).

Các lệnh chạy trong **PowerShell** (bấm phím Windows, gõ `powershell`, Enter). Sau khi cài một phần mềm, hãy **đóng cửa sổ PowerShell và mở cái mới** để nó nhận lệnh.

## 1. Cài Git, Node.js, Docker Desktop

### 1.1 Bật ảo hóa (cần cho Docker)

Mở Task Manager (Ctrl+Shift+Esc) → thẻ **Performance** → **CPU**. Dòng **Virtualization** phải là **Enabled**. Nếu là Disabled: khởi động lại máy, vào BIOS/UEFI (thường bấm F2, F10 hoặc Del lúc máy vừa bật), bật **Intel VT-x** hoặc **AMD-V / SVM Mode**, lưu và khởi động lại.

### 1.2 WSL2

Mở PowerShell **bằng quyền quản trị** (chuột phải → Run as administrator):

```powershell
wsl --install
```

Kết quả mong đợi: tải và cài xong, yêu cầu khởi động lại máy. Khởi động lại.

### 1.3 Ba phần mềm

```powershell
winget install --id Git.Git -e
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Docker.DockerDesktop -e
```

Không có `winget`: tải từ trang chính thức [Git](https://git-scm.com/download/win), [Node.js bản LTS](https://nodejs.org/) (cần **22.12 trở lên**), [Docker Desktop](https://docs.docker.com/desktop/setup/install/windows-install/).

Mở **Docker Desktop** một lần, chấp nhận điều khoản, đợi góc dưới báo **Engine running**.

Kiểm tra trong cửa sổ PowerShell mới:

```powershell
git --version
node --version
docker info --format "{{.ServerVersion}}"
```

Kết quả mong đợi: cả ba in ra số phiên bản; Node từ `v22.12` trở lên.

## 2. Tải mã nguồn

```powershell
git clone https://github.com/KatoTheFirst/vCraft.git
cd vCraft
```

Kết quả mong đợi: thư mục `vCraft` có file `package.json`. (Nếu phần việc mới nhất chưa được gộp vào nhánh chính: `git checkout hoangan`.)

## 3. Cài thư viện và chuẩn bị dữ liệu

```powershell
npm ci
npm run setup
```

- `npm ci` tải thư viện (vài phút). Kết thúc bằng dòng `added ... packages`.
- `npm run setup` tạo file `.env` với khóa bí mật ngẫu nhiên (không bao giờ ghi đè file đã có), khởi động PostgreSQL trong Docker, tạo bảng và nạp dữ liệu demo. Kết thúc bằng `✔ Xong.` kèm địa chỉ và tài khoản demo. Chạy lại nhiều lần vẫn an toàn (tắt ứng dụng trước khi chạy lại).

## 4. Chạy và đăng nhập

```powershell
npm run build
npm start
```

Đợi dòng `Ready`, rồi mở <http://localhost:3000> bằng **Chrome hoặc Edge**. Giữ cửa sổ này mở trong lúc dùng.

Mật khẩu của mọi tài khoản demo là giá trị `DEMO_PASSWORD` trong file `.env`:

```powershell
Select-String DEMO_PASSWORD .env
```

| Vai trò | Email đăng nhập | Sau khi đăng nhập |
| --- | --- | --- |
| Quản trị | `admin.demo@example.test` | Trang tổng quan `/admin` |
| Nghệ nhân | `quy.lamgiang.demo@example.test` | Trang doanh số của xưởng |
| Người mua | `tuan.quaviet.demo@example.test` | Trang chủ (hoặc trang đang xem dở) |

Kịch bản trình diễn: [demo.md](demo.md).

## 5. Dừng, chạy lại, xóa làm lại

```powershell
# Dừng ứng dụng: bấm Ctrl+C trong cửa sổ đang chạy npm start
docker compose stop          # dừng database, giữ dữ liệu

docker compose up -d --wait  # lần sau: bật database
npm start                    # rồi chạy ứng dụng (đã build từ trước)

docker compose down -v       # XÓA toàn bộ dữ liệu database
npm run setup                # tạo lại từ đầu
```

Sau khi tải mã mới (`git pull`): tắt ứng dụng, rồi `npm ci`, `npm run setup`, `npm run build`, `npm start`.

Database đã có dữ liệu demo cũ thì `npm run setup` chỉ thêm dòng thiếu, không sửa dòng cũ. Muốn lấy cả ảnh, tin và câu chuyện mới cho dòng cũ:

```powershell
npm run deploy:sample -- --local
```

Lệnh in số dòng sẽ đổi rồi hỏi; gõ `DONGY` để làm, gõ gì khác là hủy. Dòng nào bạn đã tự sửa thì được giữ nguyên, chạy lại lần hai không đổi gì.

Ảnh tải lên nằm trong thư mục `.vcraft-media`. Muốn làm sạch hẳn thì xóa cả thư mục này.

## 6. Khi gặp lỗi

Chạy `npm run doctor` trước: nó kiểm tra máy và chỉ ra chỗ sai, không sửa gì và không in mật khẩu.

| Hiện tượng | Cách xử lý |
| --- | --- |
| `port is already allocated`, hoặc setup báo không khởi động được database | Cổng database bận. Trong `.env`, đổi `DB_PORT` và số cổng trong `DATABASE_URL` (ví dụ 5434 → 5440), chạy lại `npm run setup`. |
| `npm start` báo `EADDRINUSE ... 3000` | Cổng 3000 bận. Tắt chương trình đang dùng, hoặc `npm start -- -p 3001` và sửa `PUBLIC_APP_URL` trong `.env` thành `http://localhost:3001`. |
| `Docker chưa chạy` | Mở Docker Desktop, đợi **Engine running**. |
| `npm : File ... npm.ps1 cannot be loaded because running scripts is disabled` | PowerShell chặn script: chạy `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, hoặc dùng `cmd` thay cho PowerShell. |
| Thiếu biến môi trường (`SESSION_SECRET`, `QR_SIGNING_SECRET`...) | `.env` cũ thiếu dòng. So với `.env.example`; hoặc đổi tên `.env` rồi `npm run setup` (khóa mới sẽ làm tem QR đã in không còn xác thực được). |
| `password authentication failed` | `.env` mới nhưng database cũ còn giữ mật khẩu cũ: `docker compose down -v` rồi `npm run setup` (mất dữ liệu demo). |
| `prisma generate` lỗi `EPERM` | Ứng dụng đang chạy giữ file: tắt `npm start`/`npm run dev` rồi chạy lại. |
| `npm ci` không tải được, lỗi `ETIMEDOUT`/`ECONNRESET`, Docker không kéo được ảnh `postgres:17` | Mạng chặn. Thử mạng khác (ví dụ điện thoại phát Wi-Fi), tắt VPN/proxy. |

## 7. Không dùng được Docker: PostgreSQL cài sẵn

```powershell
winget install --id PostgreSQL.PostgreSQL.17 -e
```

(hoặc tải tại [postgresql.org](https://www.postgresql.org/download/windows/); ghi lại mật khẩu của tài khoản `postgres` lúc cài). Mở **SQL Shell (psql)**, đăng nhập rồi chạy, thay `MatKhauCuaBan1` bằng mật khẩu chỉ gồm chữ và số:

```sql
CREATE ROLE vcraft LOGIN PASSWORD 'MatKhauCuaBan1';
CREATE DATABASE vcraft OWNER vcraft;
```

Kết quả mong đợi: `CREATE ROLE`, `CREATE DATABASE`. Sau đó:

```powershell
npm ci
npm run setup -- --no-docker --database-url=postgresql://vcraft:MatKhauCuaBan1@localhost:5432/vcraft
```

Các bước còn lại giống mục 4.

## 8. Quét mã QR bằng điện thoại

1. Điện thoại và máy tính cùng một mạng Wi-Fi.
2. Lấy địa chỉ IP của máy: `ipconfig` → dòng **IPv4 Address** (ví dụ `192.168.1.20`).
3. Trong `.env` đổi `PUBLIC_APP_URL="http://192.168.1.20:3000"`, tắt rồi chạy lại `npm start`.
4. Cho phép qua tường lửa (PowerShell quyền quản trị, mạng phải đặt là Private):

   ```powershell
   New-NetFirewallRule -DisplayName "vCraft 3000" -Direction Inbound -LocalPort 3000 -Protocol TCP -Action Allow -Profile Private
   ```

5. Tạo lại tem: `npm run demo:qr`, mở `demo-output/qr-sheet.html`, quét bằng camera điện thoại. Trang truy xuất phải hiện huy hiệu "Đã xác thực bởi BQL Làng nghề".

**Giới hạn:** qua `http://<IP>` điện thoại **xem** được trang truy xuất và trang công khai nhưng **không đăng nhập được**, vì cookie đăng nhập chỉ gửi qua HTTPS (hoặc `localhost`). Cần đăng nhập trên điện thoại thì dùng một địa chỉ HTTPS, ví dụ VS Code → thẻ **Ports** → **Forward a Port** 3000, rồi đặt `PUBLIC_APP_URL` bằng địa chỉ đó.

Nút "Vị trí của tôi" trên bản đồ cũng cần HTTPS hoặc `localhost`; nếu không được, bấm "Chọn điểm trên bản đồ".

**Bản đồ nền:** mặc định lấy ảnh từ OpenStreetMap ([quy định sử dụng](https://operations.osmfoundation.org/policies/tiles/)). Đổi nhà cung cấp bằng `NEXT_PUBLIC_MAP_TILE_URL` và `NEXT_PUBLIC_MAP_ATTRIBUTION` trong `.env` (đặt trong nháy đơn; máy chủ ảnh phải cho phép CORS), rồi build lại. Khi ảnh nền không tải được, bản đồ hiện "Không tải được bản đồ nền"; ghim và danh sách xưởng vẫn dùng được.

## 9. macOS / Linux

Cài Git, Node.js 22.12+ và Docker (Docker Desktop trên macOS; Docker Engine kèm plugin Compose trên Linux), rồi:

```sh
git clone https://github.com/KatoTheFirst/vCraft.git && cd vCraft
npm ci && npm run setup
npm run build && npm start
```

Xem mật khẩu demo: `grep DEMO_PASSWORD .env`. Không dùng Docker thì theo mục 7. Trên macOS nên dùng Chrome hoặc Edge (Safari không gửi cookie Secure qua `http://localhost`).
