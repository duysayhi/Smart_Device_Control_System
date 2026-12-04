# Tầng 2: API Orchestrator, Xác thực Đa phương thức & Cơ sở dữ liệu Hợp nhất

> **Phụ trách chính:** Backend / Security & Database Engineer  
> **Phạm vi mã nguồn:** `app/api/` (29 route handlers), `db/` (13 tệp SQL/test / 2.260 dòng), `lib/app-db/` (3 tệp), `lib/owner-auth/` (5 tệp), `lib/remote-access/` (2 tệp), `lib/history/` (6 tệp)

---

## 1. Danh mục đầy đủ 29 API Endpoints (`app/api/`)

### A. Nhóm Điều khiển AI & Đội thiết bị (Fleet & Voice)
- `POST /api/fleet/stream` — **Endpoint lõi**: chạy kế hoạch đa thiết bị + vòng lặp tự phục hồi Vision/XML, trả về luồng **SSE (`text/event-stream`)** theo thời gian thực, tích hợp `mInputShown` guard, `trySkipVideoAd`, và tự động lưu `app_memory`.
- `POST /api/fleet` — Thực thi lệnh đồng bộ/JSON cho đội thiết bị.
- `POST /api/commands/interpret` — Phân tích ngôn ngữ tự nhiên thành cấu trúc lệnh.
- `POST /api/voice/transcribe` — Chuyển đổi giọng nói thành văn bản.
- `GET /api/ai/status` — Kiểm tra trạng thái khóa API và model AI khả dụng.
- `POST /api/unified-agent` — Cổng điều phối agent hợp nhất.

### B. Nhóm Quản lý Thiết bị & Chụp màn hình
- `GET /api/devices` — Liệt kê thiết bị đang kết nối (USB & Wi-Fi ADB).
- `POST /api/devices/wireless` — Ghép nối/kết nối ADB qua mạng không dây (`adb pair` / `adb connect`).
- `GET /api/devices/[serial]/screenshot` — Chụp ảnh màn hình thiết bị (**tự động đi qua Rust Core `:47821` nếu khả dụng**, fallback về Node ADB).
- `POST /api/devices/[serial]/remote` — Gửi thao tác chạm, vuốt, nhập phím trực tiếp xuống thiết bị.

### C. Nhóm Xác thực, Workspace & Remote Access
- `GET/POST/DELETE /api/auth` — Đăng ký, đăng nhập (Password / Passkey WebAuthn / OTP / Guest), lấy session hiện tại, đăng xuất.
- `GET/POST/PATCH /api/workspace` — Đọc/ghi phiên chat (`chat_sessions`, `chat_turns`), cài đặt người dùng (`user_settings`), thiết bị đã lưu (`saved_devices`), và bộ nhớ ứng dụng (`app_memory`).
- `GET/POST /api/remote-access` — Tạo mã ghép nối từ xa, xác nhận phiên hỗ trợ, truyền tín hiệu chia sẻ màn hình.
- `POST /api/owner-auth` — Xác thực quyền quản trị Owner.
- `GET /api/history` & `GET /api/executions` — Truy vấn lịch sử thực thi & chi tiết từng phiên chạy.

### D. Nhóm Agent Runtime, Skills & Teach Recorder
- `GET/POST /api/agent`, `/api/agent/runtime`, `/api/agent/diagnostics`, `/api/agent/assistance`
- `GET/POST /api/skills`, `/api/skills/replay`, `/api/skills/replay/[leaseId]`, `/api/skills/[id]/versions/[version]`, `/api/skills/[id]/versions/[version]/replay`
- `GET/POST /api/teach-recorder`, `/api/teach-recorder/[id]/[operation]`, `/api/teach-sessions`, `/api/teach-sessions/[id]/[operation]`

---

## 2. Cơ sở dữ liệu Hợp nhất `app_workspace` (Dual-Engine Architecture)

Triển khai trong `db/app/001_workspace_schema.sql` và `lib/app-db/database.ts`:

### Cơ chế Dual-Engine chống sập (Zero-Downtime Fallback)
1. **Ưu tiên Cloud PostgreSQL** nếu có biến môi trường `DATABASE_URL` hoặc `REMOTE_DATABASE_URL`.
2. **Tự động Fallback sang PGlite (Embedded Postgres)** nếu PostgreSQL trả về lỗi quyền hạn `42501` (không đủ quyền `CREATE SCHEMA` trên tài khoản least-privilege) hoặc môi trường không có Postgres:
   - Trên **Vercel Serverless:** lưu tại `/tmp/phone-commander-db`.
   - Trên **Local Windows/Linux:** lưu bền vững tại `data/phone-commander-db`.

### Lược đồ 8 bảng cốt lõi (`app_workspace`)
| Bảng | Vai trò |
|---|---|
| `users` | Tài khoản người dùng (`id`, `email`, `password_hash`, `display_name`, `role`, `is_guest`). |
| `sessions` | Token phiên đăng nhập HttpOnly Cookie, thời hạn hết hạn, metadata thiết bị. |
| `passkeys` | Thông tin xác thực **WebAuthn / FIDO2** (`credential_id`, `public_key`, `counter`, `transports`). |
| `chat_sessions` | Danh sách cuộc hội thoại điều khiển AI của từng user. |
| `chat_turns` | Từng lượt hỏi–đáp, kế hoạch thực thi, trạng thái và kết quả trả về. |
| `user_settings` | Tùy chỉnh giao diện, model ưu tiên, cấu hình thiết bị mặc định. |
| `saved_devices` | Danh sách thiết bị đã ghim (serial, tên gợi nhớ, IP/port wireless). |
| `app_memory` | **Bộ nhớ tự học (Auto-Learn)** lưu các "mẹo" giao diện (tips) mà AI khám phá ra theo từng `package_name` để các lần sau chạy nhanh hơn. |

Các lược đồ mở rộng khác trong `db/`:
- `db/remote-access/` (3 migration: `001_foundation.sql`, `002_web_pairing.sql`, `003_screen_signaling.sql`)
- `db/history/10_install_history_schema.sql`
- `db/teach/` (lược đồ ghi hình dạy máy & nâng cấp `proposals/`)

---

## 3. Cơ chế Bảo mật & Xác thực (`lib/app-db/auth.ts`)

- Băm mật khẩu an toàn (scrypt + salt ngẫu nhiên, so sánh hằng thời gian `timingSafeEqual`).
- Cookie phiên `HttpOnly`, `SameSite=Lax`, tự động bật `Secure` trên HTTPS/Vercel.
- Hỗ trợ 4 phương thức linh hoạt: **Password**, **Passkey (WebAuthn)**, **OTP**, và **Guest Mode** (trải nghiệm nhanh không cần đăng ký).
- Tài khoản kiểm thử chuẩn (đã tạo sẵn cả Local & Vercel Production): `demo@phonecommander.app` / `PhoneCmd@2026`.

---

## 4. Điểm cần đào sâu khi viết báo cáo & Hướng phát triển Tầng 2

- **Nội dung nên viết vào báo cáo:** Thiết kế Dual-Engine PostgreSQL ↔ PGlite giúp ứng dụng vừa chạy được trên Cloud Production vừa chạy độc lập offline khi đóng gói Desktop Tauri; vai trò của bảng `app_memory` trong học tăng cường không cần fine-tune mô hình.
- **Hướng nâng cấp đề xuất:**
  1. Bổ sung **RBAC (Role-Based Access Control)** phân quyền Admin / Operator / Viewer theo từng thiết bị cụ thể.
  2. Áp dụng **Rate Limiting & Audit Trail ký số** cho mọi lệnh `POST /api/devices/[serial]/remote` và `/api/fleet/stream`.
  3. Bật **PostgreSQL Row-Level Security (RLS)** khi triển khai đa tổ chức (Multi-tenant).
