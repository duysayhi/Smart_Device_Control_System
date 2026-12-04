# Tầng 5+: Kiểm thử (QA), Benchmark Thực nghiệm, Error Taxonomy & DevOps / Lộ trình Team

> **Phụ trách chính:** QA / Benchmark Lead & DevOps Engineer  
> **Phạm vi mã nguồn:** `tests/` (153 tệp / 18.814 dòng), `scripts/` (58 tệp / 3.157 dòng), `vercel.json`, `.vercelignore`, `package.json`

---

## 1. Hệ thống Kiểm thử & Kết quả Đo đạc Thực tế

Toàn bộ dự án sở hữu **153 tệp kiểm thử (18.814 dòng mã)** bao phủ từ unit test, voice controller, protocol E2E đến database migration:

| Hạng mục kiểm thử | Lệnh chạy | Kết quả thực tế đã xác minh |
|---|---|---|
| Kiểm thử Voice & AI Controller | `npm run test:voice` | **37/37 PASS (100%)** |
| Kiểm tra kiểu tĩnh TypeScript | `npm run typecheck` | **0 lỗi biên dịch (`tsc --noEmit`)** |
| Biên dịch nhân Rust Core | `npm run rust:build` | **PASS** — Binary `1.15 MB`, `/health` & `/devices` `200 OK` |
| Kiểm thử tích hợp & Teach DB | `npm run test:integration` / `test:teach` | Xác minh toàn bộ luồng ghi/phát lại kỹ năng & DB schema |
| Kiểm thử giao thức E2E | `npm run test:e2e` | Chạy tuần tự (`--test-concurrency=1`) kiểm tra end-to-end |
| Benchmark song song 6 thiết bị | Thực nghiệm Fleet Executor | Đạt hệ số tăng tốc **5.24×** so với chạy tuần tự |
| Thực nghiệm phần cứng thật | Samsung Galaxy A50s (Android) | Đánh thức AOD thành công, bỏ qua QC YouTube, nhắn tin/tìm kiếm thành công qua Hybrid XML + Vision |

---

## 2. Bảng Phân loại Lỗi (Error Taxonomy) & Cơ chế Xử lý

Đây là mục rất có giá trị học thuật khi viết phần **Đánh giá & Phân tích lỗi** trong báo cáo:

| Mã lỗi | Loại lỗi thực tế | Nguyên nhân gốc | Cơ chế xử lý đã cài đặt trong Phone Commander |
|---|---|---|---|
| **E1** | `null root node` XML | Ứng dụng dùng WebView, Flutter, Game Canvas hoặc đang chuyển cảnh. | `drivers.ts` kích hoạt **fail-fast**, chuyển thẳng sang **Gemini Multimodal Vision (`TAP_POINT`)**. |
| **E2** | Lệch nhãn dấu câu / đa ngôn ngữ | Tên danh bạ hoặc nút có dấu chấm thừa (`"Trần Trọng Duy."`), hoặc đổi ngôn ngữ Việt/Anh. | `normLabel` chuẩn hóa chuỗi + từ điển ánh xạ song ngữ (`nhắn tin/message`, `bỏ qua/skip`). |
| **E3** | Gõ phím im lặng (Silent Input) | Gửi `INPUT_TEXT` khi ô nhập chưa được focus (bàn phím ảo chưa bật). | Quy tắc bắt buộc `TAP` trước `INPUT_TEXT` trong `fleet-planner.ts` + kiểm tra cờ `mInputShown`. |
| **E4** | Dao động vô hạn (Oscillation) | AI bấm qua lại giữa 2 màn hình mà không tiến triển. | Luật **Anti-Oscillation** trong `adaptive-recovery.ts` phát hiện lặp trạng thái và ép đổi chiến lược. |
| **E5** | Màn hình ngủ / AOD Samsung | Thiết bị ở trạng thái `DOZE`/`OFF` từ chối nhận sự kiện chạm. | Tự động gửi `WAKEUP` + `wm dismiss-keyguard` trước khi thực thi. |
| **E6** | Quảng cáo che giao diện | Video YouTube chèn quảng cáo làm lệch luồng thao tác. | Bộ dò `trySkipVideoAd` tự phát hiện và bấm nút "Bỏ qua quảng cáo / Skip Ad". |
| **E7** | Lỗi Cloud Gateway (`502`/`503`) | Quá tải tạm thời phía API LLM. | `cloud.ts` tự động **retry 3 lần** với backoff. |
| **E8** | Thiếu quyền DB Cloud (`42501`) | Tài khoản Postgres least-privilege không có quyền `CREATE SCHEMA`. | `lib/app-db/database.ts` tự động chuyển sang **PGlite** (`/tmp` trên Vercel, `data/` trên Local). |

---

## 3. Triển khai Production (Vercel) & Vận hành

- **URL Production đang hoạt động:** `https://phone-commander-uat.vercel.app`
  - `/remote`, `/remote/phone`, `/login`, `/api/auth`, `/api/remote-access` đều đã xác minh `READY` (`200 OK`).
- **Các cấu hình quan trọng đã xử lý:**
  - `vercel.json`: cố định `"installCommand": "npm ci"` để tránh xung đột với `pnpm-lock.yaml` cũ.
  - `.vercelignore`: neo chính xác `/rust-core/` và `/src-tauri/` (tránh ẩn nhầm `lib/rust-core/client.ts` khi build trên cloud).

---

## 4. Phân công Công việc cho Team (5 Vai trò — Lộ trình 16 Tuần)

| Vai trò | Gói công việc (Work Packages) | KPI Định lượng (Mục tiêu) |
|---|---|---|
| **1. AI / Vision Lead** | SoM Overlay, Verification Critic, mở rộng `app_memory`, đánh giá trên bộ 50 tác vụ chuẩn (tương đương AndroidWorld subset). | Tỷ lệ thành công (SR) ≥ **75%** trên tác vụ đa bước; giảm số lượt Vision fallback **≥ 30%**. |
| **2. Rust / Systems Lead** | Chuyển ADB TCP 5037 thuần Rust, tích hợp scrcpy H.264 stream, đóng gói bộ cài Tauri v2 (`.msi`/`.exe`). | Độ trễ lệnh đơn **< 30 ms**; stream màn hình **≥ 30 FPS**; RAM tiến trình Rust **< 30 MB**. |
| **3. Backend & Security Lead** | RBAC theo thiết bị, Audit Log, Rate Limiting, tối ưu PostgreSQL Cloud migration & WebAuthn production. | **0** lỗ hổng OWASP Top 10; p95 API latency **< 150 ms**; 100% migration tự động. |
| **4. Frontend / UX Lead** | Timeline Replay Viewer (hiển thị ảnh + điểm chạm Vision), Multi-Device Wall, Command Palette `Ctrl+K`. | Lighthouse Performance **≥ 90**; hiển thị đồng thời **≥ 12 thiết bị** không giật lag. |
| **5. QA & Report Lead** | Chuẩn hóa bộ benchmark lặp lại được (Reproducible Benchmark Suite), tổng hợp số liệu/biểu đồ vào Google Doc báo cáo. | Bao phủ test tự động **≥ 85%** luồng lõi; hoàn thiện báo cáo khoa học & slide bảo vệ. |
