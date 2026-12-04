# Tầng 1: Frontend, Giao diện Monochrome & Trải nghiệm Streaming (Next.js App Router)

> **Phụ trách chính:** Frontend / UI-UX Engineer  
> **Phạm vi mã nguồn:** `app/` (5 trang), `components/` (46 tệp / 6.549 dòng), `hooks/` (5 tệp / 1.136 dòng), `app/globals.css`, `app/remote/remote.css`

---

## 1. Kiến trúc định tuyến & Phân tách 5 trang độc lập

Hệ thống sử dụng **Next.js 16.4.6 (App Router)** với 5 trang được tách biệt rõ vai trò, không có nút nhảy chéo tùy tiện giữa các trang vận hành:

| Route | Tệp mã nguồn | Mục đích & Đối tượng sử dụng |
|---|---|---|
| `/` | `app/page.tsx` | Bảng điều khiển trung tâm (Dashboard): quản lý đội thiết bị (Fleet), điều khiển AI bằng giọng nói/văn bản (`FleetAIController`), xem lịch sử workspace, cài đặt tài khoản. |
| `/login` | `app/login/page.tsx` | Cổng đăng nhập/đăng ký đa phương thức (Password, Passkey/WebAuthn, OTP, Guest). |
| `/remote` | `app/remote/page.tsx` | Trung tâm hỗ trợ từ xa (Remote Support Console) — kết nối & điều khiển thiết bị qua mã ghép nối. |
| `/remote/phone` | `app/remote/phone/page.tsx` | Giao diện phía điện thoại nhận hỗ trợ (nhập mã ghép, xác nhận phiên, chia sẻ màn hình). |
| `/owner` | `app/owner/page.tsx` | Cổng quản trị Owner / xác thực cấp cao (`owner-auth`). |

---

## 2. Hệ thống thiết kế Monochrome Trắng–Đen (Minimalist High-Contrast)

- **Triết lý giao diện:** Trắng tinh (`#FFFFFF`) – Đen tuyền (`#000000`) – Xám trung tính (`#F4F4F5`, `#E4E4E7`, `#71717A`), góc vuông vức sắc nét (`border-radius: 0px–2px`), đường viền `1px solid`, bỏ hoàn toàn gradient rực rỡ và các nút trang trí dư thừa (`INTRO`, 3D Room toggle, thanh nav trùng lặp).
- **Tệp CSS cốt lõi:**
  - `app/globals.css` — token màu, typography, layout lưới, nút bấm và bảng dữ liệu toàn cục.
  - `app/remote/remote.css` — hệ thống token đồng bộ cho luồng `/remote` và `/remote/phone`.

---

## 3. Phân rã 10 nhóm Component (`components/` — 46 tệp)

| Thư mục | Số tệp | Vai trò kỹ thuật |
|---|---|---|
| `components/layout/` | 5 | `DashboardLayout.tsx`, `AppSidebar.tsx`, `AppHeader.tsx`, `MobileNavBar.tsx` — khung ứng dụng responsive desktop/mobile. |
| `components/commands/` | 13 | `FleetAIController.tsx` (trung tâm nhập lệnh AI, hiển thị tiến trình SSE real-time từng bước, hội thoại đa lượt, nút dừng/chạy lại). |
| `components/devices/` | 10 | Danh sách thiết bị USB/Wireless, màn hình preview trực tiếp, thao tác chạm/vuốt từ xa, kết nối ADB không dây. |
| `components/skills/` | 5 | Quản lý kỹ năng tự động hóa (Skills), ghi hình dạy máy (Teach Recorder), phát lại phiên bản skill. |
| `components/executions/` | 3 | Theo dõi phiên thực thi, trạng thái từng bước, log lỗi chi tiết. |
| `components/remote-access/` | 3 | Luồng ghép nối (pairing) và tín hiệu chia sẻ màn hình WebRTC/signaling. |
| `components/dashboard/` | 2 | Thẻ tổng quan hệ thống và khu vực hiển thị nhanh. |
| `components/history/` | 2 | `WorkspaceHistoryPanel.tsx` — lịch sử phiên chat & nhật ký chạy lệnh đồng bộ từ DB. |
| `components/effects/` | 2 | Hiệu ứng trạng thái tối giản. |
| `components/account/` | 1 | `AccountSettingsPanel.tsx` — quản lý hồ sơ, mật khẩu, Passkey, đăng xuất. |

---

## 4. Custom Hooks & Quản lý trạng thái (`hooks/` — 5 tệp)

1. **`hooks/useFleetController.ts`**: Kết nối luồng **Server-Sent Events (SSE)** tới `/api/fleet/stream`, nhận từng sự kiện `plan`, `step`, `recovery`, `assistant_reply`, `done`, `error` và cập nhật UI theo thời gian thực không cần reload.
2. **`hooks/useAppAuth.ts`**: Quản lý phiên đăng nhập qua `/api/auth`, tự động kiểm tra session cookie, hỗ trợ đăng nhập Password / Passkey / OTP / Guest và đồng bộ thông tin user.
3. **`hooks/useDevicePreviews.ts`**: Polling/streaming ảnh chụp màn hình từ `/api/devices/[serial]/screenshot` (tự động hưởng lợi tăng tốc từ Rust Core nếu đang bật).
4. **`hooks/useAgentRuntimes.ts`**: Theo dõi trạng thái runtime agent, chẩn đoán kết nối và dịch vụ nền.
5. **`hooks/useDashboardDemo.ts`**: Dữ liệu và trạng thái hỗ trợ trình diễn/kiểm thử nhanh.

---

## 5. Điểm cần đào sâu khi viết báo cáo & Hướng phát triển Tầng 1

- **Nội dung nên viết vào báo cáo:** Kiến trúc SSE streaming giúp giảm độ trễ cảm nhận (perceived latency) khi AI chạy vòng lặp tự phục hồi 14 lượt; cách tách trang tránh xung đột state giữa chế độ điều khiển nội bộ (`/`) và hỗ trợ từ xa (`/remote`).
- **Hướng nâng cấp đề xuất (Phase 1–2):**
  1. Thay polling ảnh screenshot bằng **WebSocket binary frame / H.264 scrcpy stream** để đạt 30–60 FPS mượt mà.
  2. Xây dựng **Timeline Replay Viewer** hiển thị lại từng ảnh chụp màn hình + tọa độ `TAP_POINT(x_pct, y_pct)` mà Gemini Vision đã bấm.
  3. Hỗ trợ phím tắt toàn cục (Command Palette `Ctrl+K`) và chế độ đa thiết bị dạng lưới (Multi-Device Wall).
