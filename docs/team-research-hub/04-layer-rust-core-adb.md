# Tầng 4 & 5: Nhân Rust Core, Ứng dụng Desktop Tauri v2 & Lớp Thiết bị ADB/Android

> **Phụ trách chính:** Systems / Rust & Android Low-Level Engineer  
> **Phạm vi mã nguồn:** `rust-core/` (`Cargo.toml`, `src/main.rs`, `bin/phone-commander-core.exe`), `src-tauri/` (Tauri v2 shell), `lib/rust-core/client.ts`, `lib/android/` (156 tệp), `scripts/build-rust-core.ps1`

---

## 1. Tại sao tách Nhân Rust Core thay vì viết lại 100% Frontend bằng Rust?

Đây là câu hỏi hay gặp nhất khi bảo vệ đồ án/nghiên cứu:
- **Next.js / TypeScript** tối ưu cho tầng giao diện web (React SSR/RSC), định tuyến Vercel Serverless, và lặp nhanh logic AI prompt.
- **Rust (`axum` + `tokio`)** tối ưu cho tầng hệ thống: xử lý I/O nhị phân (ảnh `screencap -p` PNG/JPEG), quản lý tiến trình con ADB song song không khóa GIL/event-loop, tốn cực ít RAM (~5–15 MB) và biên dịch thành **1 tệp thực thi duy nhất `1.15 MB` (`1,212,416 bytes`)**.
- **Chiến lược Hybrid Accelerator (Option 1):** Giữ nguyên 100% logic nghiệp vụ & giao diện hiện có, chèn nhân Rust làm bộ tăng tốc trong suốt (transparent accelerator) qua HTTP cục bộ `127.0.0.1:47821`.

---

## 2. Kiến trúc Nhân Rust Core (`rust-core/src/main.rs` — 319 dòng)

- **Toolchain đã cài đặt cô lập:** Portable Rust `1.100.0` + `llvm-mingw` (`clang 23.1.6`) tại `D:\WIN\2026\Seminar\.tools\rust\`, target `x86_64-pc-windows-gnullvm` (không cần cài Visual Studio Build Tools nặng nề).
- **Lệnh biên dịch & chạy:**
  - Biên dịch: `npm run rust:build` (chạy `scripts/build-rust-core.ps1`)
  - Khởi chạy: `npm run rust:start` (`rust-core\bin\phone-commander-core.exe`)
- **Các Endpoint nội bộ trên `:47821`:**
  - `GET /health` — Kiểm tra trạng thái hoạt động, phiên bản nhân và uptime.
  - `GET /devices` — Liệt kê nhanh thiết bị ADB qua `tokio::process::Command`.
  - `GET /devices/{serial}/screenshot` — Trích xuất trực tiếp luồng ảnh nhị phân `adb -s <serial> exec-out screencap -p` với độ trễ thấp.
  - `POST /devices/{serial}/input` — Thực thi lệnh điều khiển chạm/vuốt/phím trực tiếp.

### Cầu nối trong suốt (`lib/rust-core/client.ts`)
- Mọi lời gọi từ `app/api/devices/[serial]/screenshot/route.ts` đều thử gọi `http://127.0.0.1:47821` với timeout ngắn trước.
- Nếu Rust Core đang chạy (trên máy cục bộ hoặc Desktop Tauri) → trả về dữ liệu tăng tốc tức thì.
- Nếu chạy trên Vercel Cloud hoặc chưa bật Rust Core → tự động fallback êm ái về Node.js ADB driver mà không gây lỗi.

---

## 3. Vỏ ứng dụng Desktop Tauri v2 (`src-tauri/`)

- Cho phép đóng gói toàn bộ Phone Commander thành ứng dụng Desktop Windows/macOS/Linux nhẹ hơn Electron gấp ~10 lần (dùng WebView2 có sẵn của hệ điều hành).
- Quản lý vòng đời sidecar `phone-commander-core.exe` tự động khi người dùng mở/đóng app.

---

## 4. Lớp Điều khiển Android & ADB (`lib/android/` — 156 tệp)

- **Độ sâu kỹ thuật:** `lib/android/` là phân hệ lớn nhất toàn dự án (156 tệp), xử lý:
  - Phân tích cây XML UIAutomator, chuẩn hóa tọa độ bounds, phát hiện bàn phím ảo (`mInputShown`).
  - Xử lý đặc thù phần cứng thực tế (ví dụ **Samsung Galaxy A50s**: trạng thái màn hình `DOZE`/`OFF` ở chế độ Always-On Display → gửi `KEYCODE_WAKEUP` + `wm dismiss-keyguard` trước khi thao tác).
  - Quản lý kết nối ADB USB và ADB Wireless (`adb pair` / `adb connect`), cơ chế chống nghẽn khi điều khiển đồng thời nhiều thiết bị.
  - Giao thức ghi hình dạy máy (Teach Recorder) và phát lại kỹ năng có kiểm soát phiên bản (Skill Replay with Lease).

---

## 5. Điểm cần đào sâu khi viết báo cáo & Hướng phát triển Tầng 4–5

- **Nội dung nên viết vào báo cáo:** So sánh định lượng giữa Node.js child_process và Rust Tokio async I/O khi chụp màn hình liên tục trên đội 6+ thiết bị; phân tích kiến trúc Graceful Degradation (Cloud vs Local).
- **Hướng nâng cấp đề xuất:**
  1. Chuyển toàn bộ **ADB Transport Protocol (TCP port 5037)** trực tiếp vào Rust (không cần spawn `adb.exe` mỗi lệnh) để giảm độ trễ từng thao tác từ ~180 ms xuống **<30 ms**.
  2. Tích hợp **scrcpy server protocol** trong Rust Core để stream video H.264 trực tiếp lên trình duyệt qua WebSocket/WebRTC.
  3. Biên dịch chéo (cross-compile) `phone-commander-core` cho cả Linux (`x86_64-unknown-linux-gnu`) và macOS (`aarch64-apple-darwin`).
