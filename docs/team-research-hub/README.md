# Phone Commander — Trung tâm Tài liệu Nghiên cứu & Chuyển giao Team (All-Layer Hub)

Chào mừng các thành viên nhóm nghiên cứu & phát triển **Phone Commander (Smart Device Control System)**!  
Đây là **kho tài liệu trung tâm (Single Source of Truth)** tổng hợp đầy đủ từ kiến trúc tổng quan, cơ sở học thuật, kiểm toán mã nguồn thực tế (**637 tệp / 65.767 dòng mã**), đến chi tiết kỹ thuật sâu cho **từng tầng hệ thống** để mọi người dễ dàng tra cứu, viết báo cáo và triển khai phát triển tiếp.

---

## 1. Tài liệu Tổng hợp & Kênh làm việc chung

| Tài nguyên | Mô tả | Đường dẫn / Liên kết |
|---|---|---|
| **Chuyên khảo Nghiên cứu (PDF — 20 trang A4)** | Báo cáo đầy đủ 10 chương, 6 sơ đồ/biểu đồ vector SVG, benchmark quốc tế, Error Taxonomy & lộ trình 16 tuần | `output/pdf/Phone-Commander-Bao-Cao-Nghien-Cuu-Chuyen-Sau-Va-Lo-Trinh-Phat-Trien.pdf` |
| **Tài liệu Cấu trúc & Hướng dẫn sử dụng (PDF)** | Tài liệu ngắn gọn về cấu trúc dự án, tài khoản test và cách dùng từng chức năng | `output/pdf/Phone-Commander-Cau-Truc-Du-An-Va-Huong-Dan-Su-Dung.pdf` |
| **Cổng tra cứu Tương tác (HTML Offline/Online)** | Trang web 1 tệp có ô tìm kiếm, phân tab theo 5 tầng + bài báo + phân công team (mở trực tiếp bằng Chrome) | `output/pdf/Phone-Commander-Team-Research-Hub.html` |
| **Google Doc viết báo cáo nhóm** | Tài liệu cộng tác trực tuyến cho cả team cùng biên soạn | https://docs.google.com/document/d/1xQkmhrSp3KTvlUd87QFReHyUtS4Jxn0pfHAalwQvWfI/edit |
| **Bản triển khai Production (Vercel)** | Hệ thống live để test trực tiếp (`/remote`, `/remote/phone`, `/login`) | https://phone-commander-uat.vercel.app |

> **Tài khoản test dùng chung (Local & Vercel Production):**  
> Email: `demo@phonecommander.app` — Mật khẩu: `PhoneCmd@2026`

---

## 2. Bản đồ Tài liệu Chuyên sâu theo 5 Tầng Hệ thống

Mỗi thành viên đọc **Chuyên khảo PDF** để nắm bức tranh tổng thể, sau đó đi sâu vào đúng tệp tài liệu của tầng mình phụ trách:

1. **[Tầng 1 — Frontend, Giao diện Monochrome & SSE Streaming](./01-layer-frontend-ui.md)**  
   *Dành cho: Frontend / UI-UX Engineer* — 5 trang App Router, 46 components, 5 hooks, thiết kế Monochrome trắng–đen, luồng SSE real-time.
2. **[Tầng 2 — API Orchestrator, Xác thực Đa phương thức & Cơ sở dữ liệu](./02-layer-api-auth-db.md)**  
   *Dành cho: Backend / Security & DB Engineer* — Toàn bộ 29 API endpoints, Dual-Engine PostgreSQL ↔ PGlite, lược đồ 8 bảng `app_workspace`, WebAuthn Passkey.
3. **[Tầng 3 — Động cơ AI Thích ứng, Thị giác Đa phương thức & Học thuật](./03-layer-ai-vision-brain.md)**  
   *Dành cho: AI / Vision Researcher* — See-Before-Plan, vòng lặp 14 lượt XML → Gemini Vision (`TAP_POINT`), `app_memory` Auto-Learn, 9 công trình/benchmark quốc tế.
4. **[Tầng 4 & 5 — Nhân Rust Core, Tauri v2 & Lớp Thiết bị ADB/Android](./04-layer-rust-core-adb.md)**  
   *Dành cho: Systems / Rust & Android Engineer* — Nhân `axum`/`tokio` `1.15 MB` trên `:47821`, cầu nối tăng tốc trong suốt, Tauri v2, 156 tệp `lib/android/`.
5. **[Tầng 5+ — QA, Benchmark Thực nghiệm, Error Taxonomy & DevOps](./05-layer-qa-benchmark-devops.md)**  
   *Dành cho: QA / Benchmark Lead & DevOps* — 153 tệp test (`37/37` voice pass, `5.24×` parallel speedup), bảng 8 mã lỗi E1–E8, cấu hình Vercel, phân công 5 vai trò & KPI.

---

## 3. Bảng Lệnh Khởi chạy & Kiểm chứng Nhanh (Quick Start)

```powershell
# 1. Cài đặt phụ thuộc & kiểm tra kiểu tĩnh
npm ci
npm run typecheck

# 2. Chạy bộ test kiểm chứng AI/Voice Controller (37/37 tests)
npm run test:voice

# 3. Biên dịch & khởi chạy nhân tăng tốc Rust Core (cổng :47821)
npm run rust:build
npm run rust:start

# 4. Khởi chạy hệ thống phát triển (Web + Services)
npm run dev
```

---

## 4. Quy ước Đóng góp Báo cáo cho Team

1. Mọi số liệu đưa vào Google Doc báo cáo đều lấy từ **Chuyên khảo PDF** và 5 tài liệu tầng ở đây (đã kiểm toán trực tiếp từ mã nguồn và phần cứng thật).
2. Khi phát triển thêm tính năng mới ở tầng nào, cập nhật song song mục **Kết quả thực nghiệm** trong tệp tầng tương ứng để giữ bộ tài liệu luôn chính xác.
