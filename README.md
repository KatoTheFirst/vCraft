<div align="center">

# vCraft · Làng gốm Bát Tràng

**Truy xuất nguồn gốc bằng tem QR, đặt sỉ chia cho nhiều xưởng, giữ tiền trung gian**

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Playwright](https://img.shields.io/badge/Playwright-E2E-2EAD33)](https://playwright.dev)

> **Bài tập lớn** · INT3306 Phát triển ứng dụng web · Nhóm 9

[Web chạy thử](https://vcraft-web.netlify.app) · [Cài đặt](#6-cài-đặt-và-chạy) · [Kiến trúc](#4-kiến-trúc-hệ-thống) · [Tài liệu](#7-tài-liệu)

</div>

---

## Mục lục

1. [Tính năng](#1-tính-năng)
   - 1.1 [Khách và người mua](#11-khách-và-người-mua)
   - 1.2 [Xưởng gốm](#12-xưởng-gốm)
   - 1.3 [Ban quản lý làng nghề](#13-ban-quản-lý-làng-nghề)
2. [Công nghệ](#2-công-nghệ)
3. [Ảnh màn hình](#3-ảnh-màn-hình)
4. [Kiến trúc hệ thống](#4-kiến-trúc-hệ-thống)
   - 4.1 [Tổng quan](#41-tổng-quan)
   - 4.2 [Đơn sỉ và giữ tiền](#42-đơn-sỉ-và-giữ-tiền)
   - 4.3 [Trạng thái đơn sỉ](#43-trạng-thái-đơn-sỉ)
   - 4.4 [Tem QR có chữ ký](#44-tem-qr-có-chữ-ký)
   - 4.5 [Quyết định kỹ thuật chính](#45-quyết-định-kỹ-thuật-chính)
5. [Cấu trúc dự án](#5-cấu-trúc-dự-án)
6. [Cài đặt và chạy](#6-cài-đặt-và-chạy)
   - 6.1 [Yêu cầu](#61-yêu-cầu)
   - 6.2 [Chạy nhanh](#62-chạy-nhanh)
   - 6.3 [Biến môi trường](#63-biến-môi-trường)
   - 6.4 [Tài khoản demo](#64-tài-khoản-demo)
   - 6.5 [Khi gặp lỗi](#65-khi-gặp-lỗi)
7. [Tài liệu](#7-tài-liệu)
8. [API](#8-api)
9. [Lệnh thường dùng](#9-lệnh-thường-dùng)
10. [Đối chiếu với đề bài](#10-đối-chiếu-với-đề-bài)
11. [Nhóm thực hiện](#11-nhóm-thực-hiện)

---

## 1. Tính năng

Mọi khoản tiền trong hệ thống đều là **mô phỏng**, không có giao dịch thật.

### 1.1 Khách và người mua

| #   | Tính năng              | Mô tả                                                                    |
| --- | ---------------------- | ------------------------------------------------------------------------ |
| 1   | **Quét tem QR**        | Xem nơi làm, từng công đoạn có ảnh. Không cần tài khoản                  |
| 2   | **Tìm sản phẩm**       | Tìm không dấu, gợi ý khi gõ, lọc theo phân loại và giá, xem theo xưởng   |
| 3   | **Bản đồ xưởng**       | Lọc xưởng đang mở cửa, tính khoảng cách, mở chỉ đường trên Google Maps   |
| 4   | **Yêu cầu báo giá sỉ** | Gửi một lần tới mọi xưởng có sản phẩm cùng phân loại, hoặc chỉ một xưởng |
| 5   | **Chia đơn**           | Chia một đơn lớn cho nhiều xưởng, có gợi ý rẻ nhất và xong sớm nhất      |
| 6   | **Thanh toán giữ hộ**  | Tiền được giữ tới khi người mua xác nhận đã nhận hàng                    |
| 7   | **Khiếu nại**          | Báo chưa nhận hàng để Ban quản lý phân xử                                |
| 8   | **Mua lẻ và giỏ hàng** | 1 đến 9 chiếc mỗi sản phẩm, mỗi xưởng thành một đơn riêng                |

Mục 8 đang ở nhánh `hoangan`, chưa có trên web chạy thử.

### 1.2 Xưởng gốm

| #   | Tính năng                  | Mô tả                                                |
| --- | -------------------------- | ---------------------------------------------------- |
| 1   | **Hồ sơ xưởng**            | Câu chuyện, ảnh, chứng nhận, ghim vị trí trên bản đồ |
| 2   | **Sản phẩm**               | Chỉ công khai được khi đã có lô kèm công đoạn có ảnh |
| 3   | **Lô và nhật ký sản xuất** | Mỗi lô một mã, thêm công đoạn theo thời gian         |
| 4   | **Tem QR**                 | Tải PNG hoặc SVG để in                               |
| 5   | **Chào giá**               | Ghi đơn giá, số lượng nhận được và ngày xong         |
| 6   | **Tiến độ đơn**            | Bắt đầu sản xuất, báo đã giao                        |
| 7   | **Doanh số**               | Tiền đã nhận, tiền đang giữ, đơn theo trạng thái     |

### 1.3 Ban quản lý làng nghề

| #   | Tính năng             | Mô tả                                                                     |
| --- | --------------------- | ------------------------------------------------------------------------- |
| 1   | **Duyệt xưởng**       | Xem chứng nhận rồi duyệt hoặc từ chối. Chưa duyệt thì không hiện ra ngoài |
| 2   | **Xử lý vi phạm**     | Ngừng nhận đơn, khóa, cấm. Mọi quyết định có lý do và lịch sử             |
| 3   | **Theo dõi đơn**      | Tìm, lọc, mời thêm xưởng khi các chào giá chưa đủ số lượng                |
| 4   | **Phân xử khiếu nại** | Trả tiền cho xưởng hoặc hoàn cho người mua                                |
| 5   | **Tin tức**           | Đăng ngay, hẹn giờ, ghim bài                                              |
| 6   | **Tổng quan**         | Số xưởng, số lô đã cấp tem, đơn theo tình trạng, tiền đang giữ            |

---

## 2. Công nghệ

| Phần              | Công nghệ                                                                                                 |
| ----------------- | --------------------------------------------------------------------------------------------------------- |
| **Giao diện**     | React 19, Next.js 16 (App Router, Server Components), TypeScript, Tailwind CSS 4, Embla Carousel, Leaflet |
| **Máy chủ**       | Next.js Route Handlers, Zod kiểm tra dữ liệu, sharp xử lý ảnh, qrcode tạo tem                             |
| **Cơ sở dữ liệu** | PostgreSQL, Prisma 6                                                                                      |
| **Bảo mật**       | bcrypt, iron-session (cookie mã hóa, HttpOnly), HMAC-SHA256 cho tem, giới hạn số lần đăng nhập            |
| **Kiểm thử**      | node:test qua tsx, Playwright                                                                             |
| **Triển khai**    | Netlify, Supabase (PostgreSQL và lưu ảnh)                                                                 |

---

## 3. Ảnh màn hình

| Trang chủ                                    | Sản phẩm                                             |
| -------------------------------------------- | ---------------------------------------------------- |
| ![Trang chủ](docs/screenshots/trang-chu.jpg) | ![Danh sách sản phẩm](docs/screenshots/san-pham.jpg) |

| Chia đơn 150 lọ cho hai xưởng              | Tổng quan của Ban quản lý                    |
| ------------------------------------------ | -------------------------------------------- |
| ![Chia đơn](docs/screenshots/chia-don.jpg) | ![Tổng quan](docs/screenshots/tong-quan.jpg) |

| Chi tiết sản phẩm                                            | Giỏ hàng, nhóm theo xưởng                  |
| ------------------------------------------------------------ | ------------------------------------------ |
| ![Chi tiết sản phẩm](docs/screenshots/chi-tiet-san-pham.jpg) | ![Giỏ hàng](docs/screenshots/gio-hang.jpg) |

| Quét tem thật và tem bị sửa            | Doanh số của xưởng                               |
| -------------------------------------- | ------------------------------------------------ |
| ![Tem QR](docs/screenshots/tem-qr.jpg) | ![Doanh số](docs/screenshots/doanh-so-xuong.jpg) |

Số liệu trong ảnh là dữ liệu mẫu. Nguồn ảnh sản phẩm: [docs/demo-photo-credits.md](docs/demo-photo-credits.md).

---

## 4. Kiến trúc hệ thống

### 4.1 Tổng quan

```mermaid
flowchart LR
    B[Trình duyệt]
    subgraph Next["Next.js"]
        P[Trang · Server Components]
        A["API · /api/v1"]
        S["backend/services<br/>quy tắc nghiệp vụ"]
    end
    D[(PostgreSQL)]
    M[("Kho ảnh<br/>ổ đĩa hoặc Supabase Storage")]
    O[OpenStreetMap]

    B --> P
    B --> A
    P --> S
    A --> S
    S -->|Prisma| D
    S --> M
    B -->|ô bản đồ| O
```

Trang và API dùng chung tầng `src/backend/services`, nên một quy tắc chỉ viết ở một chỗ.

### 4.2 Đơn sỉ và giữ tiền

```mermaid
sequenceDiagram
    actor K as Người mua
    participant H as vCraft
    actor X as Các xưởng
    actor Q as Ban quản lý

    K->>H: Gửi yêu cầu báo giá
    H->>X: Mời các xưởng cùng phân loại
    X->>H: Chào giá, số lượng, ngày xong
    K->>H: Chọn một xưởng hoặc chia đơn
    K->>H: Thanh toán (mô phỏng)
    Note over H: Giữ riêng tiền phần của từng xưởng
    X->>H: Bắt đầu sản xuất, báo đã giao
    alt Đã nhận đủ hàng, hoặc 7 ngày không phản hồi
        K->>H: Xác nhận đã nhận hàng
        H->>X: Trả tiền phần đó
    else Báo chưa nhận hàng
        K->>H: Khiếu nại
        Q->>H: Hoàn tiền hoặc trả xưởng
    end
    Note over H,Q: Xưởng bị cấm thì phần chưa giao được hoàn ngay
```

### 4.3 Trạng thái đơn sỉ

```mermaid
stateDiagram-v2
    [*] --> DRAFT_REQUEST
    DRAFT_REQUEST --> SENT_TO_ARTISANS: gửi yêu cầu
    SENT_TO_ARTISANS --> ARTISANS_BIDDING: xưởng chào giá
    ARTISANS_BIDDING --> BUYER_ACCEPTED: chọn hoặc chia đơn
    BUYER_ACCEPTED --> IN_PRODUCTION: đã trả tiền, bắt đầu làm
    IN_PRODUCTION --> DELIVERED: mọi phần đã giao
    BUYER_ACCEPTED --> ARTISANS_BIDDING: xưởng bị khóa, chọn lại
    SENT_TO_ARTISANS --> CANCELLED
    ARTISANS_BIDDING --> CANCELLED
    BUYER_ACCEPTED --> CANCELLED: chưa trả tiền
```

Đơn đang sản xuất cũng chuyển sang `CANCELLED` khi mọi phần đều bị hủy và hoàn tiền.

### 4.4 Tem QR có chữ ký

```mermaid
flowchart LR
    L[Mã lô] --> K["HMAC-SHA256<br/>khóa chỉ máy chủ biết"]
    K --> T["/trace/mã-lô/chữ-ký"]
    T --> Q[Tem QR]
    Q --> V{Chữ ký khớp?}
    V -->|Có| Y[Đã xác thực, hiện nhật ký]
    V -->|Không| N[Tem không hợp lệ]
```

Chữ ký phát hiện tem tự chế hoặc bị sửa. Nó **không** ngăn việc chép nguyên một tem thật dán sang hàng khác.

### 4.5 Quyết định kỹ thuật chính

- **Khóa theo một thứ tự:** khóa xưởng trước, khóa đơn sau (`SELECT ... FOR UPDATE`), nên hai người bấm cùng lúc không làm sai dữ liệu và không khóa chéo.
- **Kiểm tra phiên bản:** `version` của đơn chặn thao tác từ trang đã cũ.
- **Database cũng kiểm tra:** ràng buộc và trigger giữ tổng số chia không vượt số lượng đặt.
- **Đặt mua lẻ một lần:** mỗi lần đặt có một mã riêng, bấm hai lần vẫn ra một đơn.
- **Ảnh:** kiểm tra nội dung thật của file, mã hóa lại sang WebP.
- **Quyền:** máy chủ kiểm tra vai trò ở từng trang và từng API, không tin giao diện.

---

## 5. Cấu trúc dự án

vCraft là một ứng dụng Next.js. Phần giao diện nằm ở `src/frontend`, phần máy chủ ở `src/backend`, phần dùng chung ở `src/shared`. Riêng `src/app` do Next.js quy định: tên thư mục chính là URL của trang và API.

```
vCraft/
├── src/
│   ├── app/                     # TRANG VÀ API (URL theo thư mục)
│   │   ├── page.tsx             # Trang chủ
│   │   ├── products/            # Danh sách và chi tiết sản phẩm
│   │   ├── artisan/             # Trang trưng bày của từng xưởng
│   │   ├── map/                 # Bản đồ xưởng
│   │   ├── news/                # Tin tức
│   │   ├── trace/               # Trang mở ra khi quét tem QR
│   │   ├── cart/                # Giỏ hàng mua lẻ
│   │   ├── login/ register/     # Đăng nhập, đăng ký
│   │   ├── dashboard/           # Khu vực người mua và xưởng
│   │   ├── admin/               # Khu vực Ban quản lý
│   │   ├── media/               # Trả ảnh đã tải lên
│   │   └── api/v1/              # REST API, chỉ nhận yêu cầu rồi gọi backend
│   │
│   ├── frontend/                # GIAO DIỆN
│   │   ├── components/          # Thành phần giao diện
│   │   │   ├── dashboard/       # Khung và menu các trang quản lý
│   │   │   ├── maps/            # Bản đồ Leaflet
│   │   │   ├── retail/          # Giỏ hàng, đơn mua lẻ
│   │   │   └── embla/           # Băng chuyền
│   │   ├── hooks/               # React hooks
│   │   └── lib/                 # Giỏ hàng, lỗi form, ô nhập tiền, thu nhỏ ảnh
│   │
│   ├── backend/                 # MÁY CHỦ
│   │   ├── services/            # Quy tắc nghiệp vụ: đơn, tiền, tem, duyệt xưởng
│   │   ├── repositories/        # Truy vấn sản phẩm, tin tức, làng nghề
│   │   └── lib/                 # Kết nối database, phân quyền, khung API, lưu ảnh
│   │
│   └── shared/                  # DÙNG CHUNG HAI PHÍA
│       ├── validations/         # Schema Zod cho dữ liệu gửi lên
│       ├── lib/                 # Định dạng, trạng thái đơn, giới hạn số lượng
│       └── config/              # Nguồn ảnh
│
├── prisma/
│   ├── schema.prisma            # 17 bảng
│   ├── migrations/              # Lịch sử thay đổi database
│   └── seed-demo.ts             # Dữ liệu demo
│
├── tests/
│   ├── *.test.ts                # Kiểm thử nghiệp vụ
│   ├── edge/                    # Ca biên qua API: phân quyền, đua lệnh, dữ liệu xấu
│   ├── e2e/                     # Kịch bản đầy đủ qua API
│   └── browser/                 # Kiểm thử trên trình duyệt (Playwright)
│
├── scripts/                     # Cài đặt, kiểm tra máy, triển khai
├── supabase/                    # File SQL cho Supabase
├── public/images/               # Ảnh tĩnh
├── docs/                        # Tài liệu và ảnh màn hình
├── docker-compose.yml           # PostgreSQL chạy trên máy
├── .env.example                 # Mẫu biến môi trường
└── README.md
```

Từng file làm gì: [docs/folder-structure.md](docs/folder-structure.md).

---

## 6. Cài đặt và chạy

### 6.1 Yêu cầu

| Phần mềm           | Phiên bản     | Tải về                                                        |
| ------------------ | ------------- | ------------------------------------------------------------- |
| **Node.js**        | 22.12 trở lên | [nodejs.org](https://nodejs.org)                              |
| **Docker Desktop** | bản mới       | [docker.com](https://www.docker.com/products/docker-desktop/) |
| **Git**            | 2.x           | [git-scm.com](https://git-scm.com)                            |

Máy chưa cài gì thì làm theo [docs/SETUP.md](docs/SETUP.md).

### 6.2 Chạy nhanh

```bash
git clone https://github.com/KatoTheFirst/vCraft.git
cd vCraft
npm ci
npm run setup                 # tạo .env, bật PostgreSQL, migration, dữ liệu demo
npm run build && npm start
```

Mở <http://localhost:3000>. Khi viết code thì dùng `npm run dev`.

### 6.3 Biến môi trường

`npm run setup` tự tạo `.env` với khóa ngẫu nhiên và không ghi đè file đã có. **Không commit `.env`.**

| Biến                | Dùng để                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`      | Kết nối PostgreSQL                                                                                                        |
| `SESSION_SECRET`    | Mã hóa cookie đăng nhập, từ 32 ký tự                                                                                      |
| `QR_SIGNING_SECRET` | Ký tem QR, từ 32 byte. Đổi khóa thì tem đã in không còn được xác thực, trừ khi giữ khóa cũ ở `QR_SIGNING_SECRET_PREVIOUS` |
| `PUBLIC_APP_URL`    | Địa chỉ công khai ghi vào mã QR                                                                                           |
| `MEDIA_STORAGE_DIR` | Thư mục lưu ảnh tải lên                                                                                                   |
| `DEMO_PASSWORD`     | Mật khẩu chung của các tài khoản demo                                                                                     |

Danh sách đầy đủ: [.env.example](.env.example).

### 6.4 Tài khoản demo

| Vai trò                      | Email                            |
| ---------------------------- | -------------------------------- |
| **Ban quản lý**              | `admin.demo@example.test`        |
| **Xưởng Lam Giang**          | `quy.lamgiang.demo@example.test` |
| **Xưởng men ngọc Sông Hồng** | `thu.mengoc.demo@example.test`   |
| **Người mua**                | `tuan.quaviet.demo@example.test` |

Mật khẩu là giá trị `DEMO_PASSWORD` trong `.env` của máy bạn. Các tài khoản khác và kịch bản diễn: [docs/demo.md](docs/demo.md).

### 6.5 Khi gặp lỗi

Chạy `npm run doctor` trước, lệnh này chỉ ra chỗ sai mà không sửa gì.

| Hiện tượng                  | Cách xử lý                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------ |
| `Docker chưa chạy`          | Mở Docker Desktop, đợi Engine running                                                |
| `port is already allocated` | Đổi `DB_PORT` và cổng trong `DATABASE_URL`, chạy lại `npm run setup`                 |
| `EADDRINUSE :3000`          | Tắt chương trình đang dùng cổng, hoặc `npm start -- -p 3001` và sửa `PUBLIC_APP_URL` |
| Không tải được mã QR        | Kiểm tra `QR_SIGNING_SECRET` và `PUBLIC_APP_URL`                                     |
| Bản đồ trắng                | Cần Internet để tải nền OpenStreetMap                                                |

---

## 7. Tài liệu

| #   | File                                                     | Nội dung                            |
| --- | -------------------------------------------------------- | ----------------------------------- |
| 1   | [docs/SETUP.md](docs/SETUP.md)                           | Cài từ máy trắng, từng bước         |
| 2   | [docs/folder-structure.md](docs/folder-structure.md)     | Cấu trúc thư mục chi tiết           |
| 3   | [docs/architecture.md](docs/architecture.md)             | Kiến trúc và quan hệ dữ liệu        |
| 4   | [docs/features.md](docs/features.md)                     | Quy tắc chi tiết của từng chức năng |
| 5   | [docs/api.md](docs/api.md)                               | Các API, dữ liệu gửi và nhận        |
| 6   | [docs/demo.md](docs/demo.md)                             | Tài khoản và kịch bản diễn          |
| 7   | [docs/e2e-testing.md](docs/e2e-testing.md)               | Kiểm thử theo kịch bản              |
| 8   | [docs/edge-testing.md](docs/edge-testing.md)             | Kiểm thử ca biên                    |
| 9   | [docs/DEPLOY.md](docs/DEPLOY.md)                         | Đưa lên Netlify và Supabase         |
| 10  | [docs/demo-photo-credits.md](docs/demo-photo-credits.md) | Nguồn và giấy phép ảnh              |

---

## 8. API

Tiền tố chung là `/api/v1`. Phản hồi luôn có ba trường `status`, `message` và `data`.

| Nhóm          | Đường dẫn                                                                                                   | Chức năng                                                   |
| ------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Tài khoản     | `/auth/{login,register,logout}`, `/account`                                                                 | Đăng ký, đăng nhập, đổi thông tin và mật khẩu               |
| Xưởng         | `/workshop`                                                                                                 | Đọc và sửa hồ sơ xưởng                                      |
| Sản phẩm, lô  | `/products`, `/products/{id}/batches`, `/batches/{code}/logs`, `/batches/{code}/qr`                         | Sản phẩm, lô, nhật ký, tem QR                               |
| Ảnh           | `/uploads`                                                                                                  | Tải ảnh lên                                                 |
| Đơn sỉ        | `/quotes`, `/quotes/{id}`                                                                                   | Tạo yêu cầu, chào giá, chia đơn, thanh toán, giao, xác nhận |
| Mua lẻ        | `/cart`, `/retail-orders`, `/retail-orders/{id}`                                                            | Giỏ hàng và đơn mua lẻ                                      |
| Tìm kiếm, tin | `/suggestions`, `/news`                                                                                     | Gợi ý khi gõ, tìm tin                                       |
| Quản trị      | `/admin/workshops`, `/admin/quotes/{id}/invitations`, `/admin/payments/{id}`, `/admin/news`, `/admin/stats` | Duyệt xưởng, mời xưởng, xử lý tiền, tin tức, số liệu        |

Chi tiết: [docs/api.md](docs/api.md).

---

## 9. Lệnh thường dùng

```bash
npm run dev               # chạy khi viết code
npm run build             # build bản chạy thật
npm start                 # chạy bản đã build
npm run lint              # ESLint
npm run typecheck         # kiểm tra kiểu
npm test                  # kiểm thử Node
npm run test:e2e:browser  # kiểm thử trình duyệt
npm run db:migrate        # áp dụng migration
npm run db:seed:demo      # nạp dữ liệu demo
npm run demo:qr           # tạo trang tem QR để in
npm run doctor            # kiểm tra máy
```

Các bài kiểm thử cần database cần thêm `TEST_DATABASE_URL` và `TEST_BASE_URL`, xem [docs/edge-testing.md](docs/edge-testing.md).

---

## 10. Đối chiếu với đề bài

| #   | Yêu cầu                              | Trong dự án                                                                          |
| --- | ------------------------------------ | ------------------------------------------------------------------------------------ |
| 1   | Truy xuất nguồn gốc theo lô          | Lô, nhật ký có ảnh, tem QR có chữ ký (`src/backend/services/qr.ts`, `production.ts`) |
| 2   | Báo giá sỉ nhiều bước                | Sáu trạng thái, nhiều xưởng cùng chào giá (`src/backend/services/quotations.ts`)     |
| 3   | Bản đồ xưởng                         | Leaflet, lọc, khoảng cách, chỉ đường (`src/frontend/components/maps/`)               |
| 4   | Phân bổ đơn lớn cho nhiều xưởng      | Người mua tự chia, có gợi ý (`src/frontend/lib/split-suggestion.ts`)                 |
| 5   | Ban quản lý                          | Duyệt và xử lý xưởng, đăng tin, số liệu (`src/app/admin/`)                           |
| 6   | Giao diện, dùng được trên điện thoại | Kiểm thử ở 375 và 390 px (`tests/browser/`)                                          |
| 7   | Phần mở rộng                         | Giữ tiền trung gian, khiếu nại, mua lẻ                                               |

---

## 11. Nhóm thực hiện

| Thành viên | GitHub                                           | Phần chính                                  |
| ---------- | ------------------------------------------------ | ------------------------------------------- |
| Ân         | [@aceewhite](https://github.com/aceewhite)       | Đăng nhập, xưởng, nhật ký sản xuất, tem QR  |
| Đạt        | [@KatoTheFirst](https://github.com/KatoTheFirst) | Cơ sở dữ liệu, báo giá, chia đơn, xử lý ảnh |
| Hùng       | [@BobInVietnam](https://github.com/BobInVietnam) | Giao diện, bản đồ, danh mục, trang quản trị |
