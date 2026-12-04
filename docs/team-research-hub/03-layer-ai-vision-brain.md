# Tầng 3: Động cơ AI Thích ứng, Thị giác Đa phương thức & Cơ sở Học thuật

> **Phụ trách chính:** AI / Multimodal Vision Researcher  
> **Phạm vi mã nguồn:** `lib/voice-controller/` (13 tệp), `lib/commands/` (9 tệp), `lib/skills/` (29 tệp), `lib/ai/` (1 tệp)

---

## 1. Kiến trúc Động cơ AI (`lib/voice-controller/`)

| Tệp mã nguồn | Trách nhiệm cốt lõi |
|---|---|
| `fleet-planner.ts` | Lập kế hoạch đa bước cho đội thiết bị; persona trợ lý thân thiện (`assistant_reply`); nhớ **8 lượt hội thoại** (`conversation_history`); thực thi **See-Before-Plan** (đọc màn hình hiện tại trước khi lập kế hoạch); tiêm `app_memory`; quy tắc bắt buộc `TAP` vào ô nhập trước khi `INPUT_TEXT`. |
| `adaptive-recovery.ts` | Vòng lặp **tự phục hồi 14 lượt (tối đa 120 giây)**; chuyển tầng thông minh **XML → Gemini Multimodal Vision** (`screencap -p` → `sharp` nén JPEG 540px → suy luận tọa độ `TAP_POINT(x_pct, y_pct)`); tự đánh thức Samsung AOD (`DOZE`/`OFF` → `dismiss-keyguard`); luật **chống dao động (anti-oscillation)**; tự bỏ qua quảng cáo YouTube (`trySkipVideoAd`); callback `onProgress` (SSE) & `onLearnedTip` (Auto-Learn). |
| `drivers.ts` | Chuẩn hóa nhãn `normLabel` (loại dấu chấm câu thừa như `"Trần Trọng Duy."`); ánh xạ nhãn song ngữ Việt–Anh (`nhắn tin/message`, `bỏ qua/skip`, `bỏ qua quảng cáo/skip ad`); **fail-fast** ngay khi gặp `null root node`; giới hạn ngân sách thử lại (`10s`). |
| `cloud.ts` | Lớp gọi Gemini API hỗ trợ **Multimodal (`image?: { mimeType, data }`)** kèm cơ chế **3× retry** tự động khi gặp lỗi mạng/gateway tạm thời (`502`/`503`). |
| `executor.ts` & `device-manager.ts` | Điều phối thực thi song song trên nhiều thiết bị Android/iOS, quản lý khóa thiết bị và tổng hợp kết quả. |
| `types.ts` | Định nghĩa chặt chẽ toàn bộ cấu trúc dữ liệu (Action, Plan, RecoveryState, ProgressEvent). |
| `voice-intent-parser.ts` & `runtime.ts` | Phân tích ý định giọng nói và vòng đời runtime. |

---

## 2. Cơ chế Phân tầng Cảm nhận (Tiered Perception: XML → Vision)

Một đóng góp kỹ thuật quan trọng của Phone Commander là **không trộn lẫn XML và Vision một cách mù quáng ở mọi bước**, mà phân tầng theo chi phí & độ tin cậy:

1. **Tầng nhanh (XML / UIAutomator Dump — ~200–450 ms):**
   - Dùng cho các màn hình Native Android có cây phân cấp đầy đủ (`resource-id`, `text`, `content-desc`, `bounds`).
   - Chuẩn hóa nhãn bằng `normLabel` + từ điển song ngữ Việt–Anh.
2. **Tầng thị giác sâu (Gemini Multimodal Vision — ~1.2–2.5 s):**
   - Chỉ kích hoạt khi: (a) XML trả về `null root node` (WebView/Game/Canvas), (b) không tìm thấy nút khớp nhãn sau khi cuộn, hoặc (c) gặp vòng lặp lặp trạng thái (anti-oscillation trigger).
   - Ảnh chụp màn hình được resize về bề rộng `540px` dạng JPEG bằng `sharp` để giảm 75% băng thông nhưng vẫn giữ rõ chữ và biểu tượng.
   - Mô hình trả về tọa độ tương đối `TAP_POINT(x_pct, y_pct)` bất biến theo độ phân giải màn hình.
3. **Cơ chế Tự học không cần Fine-tune (`app_memory`):**
   - Khi vòng lặp tự phục hồi vượt qua một trở ngại mới (ví dụ vị trí nút đặc thù của Zalo, YouTube, TikTok), `onLearnedTip` lưu bài học vào bảng `app_workspace.app_memory`. Lần sau `fleet-planner.ts` tự động đọc bài học đó trước khi lập kế hoạch.

---

## 3. Bảng tổng hợp Tài liệu Học thuật & Benchmark Quốc tế (Để trích dẫn vào Báo cáo)

| Công trình / Benchmark | Năm | Điểm cốt lõi & Liên hệ với Phone Commander |
|---|---|---|
| **AppAgent** (Zhang et al.) | 2023–2024 | Tiên phong mô hình khám phá ứng dụng + lưu tài liệu hướng dẫn (tương đồng tư duy `app_memory` của Phone Commander). Đạt ~7–15% trên AndroidWorld. |
| **AndroidWorld & M3A** (Rawles et al., Google) | 2024 | Bộ chuẩn động gồm **116 tác vụ thực tế** trên 20 app Android. M3A kết hợp Accessibility Tree + Set-of-Mark đạt **30.6%**. |
| **Mobile-Agent-v2** (Wang et al.) | 2024 | Kiến trúc đa tác tử (Planning / Decision / Reflection) đạt **37.1% – 53.0%** trên AndroidWorld; truyền cảm hứng tách `fleet-planner.ts` và `adaptive-recovery.ts`. |
| **AITW** (Android in the Wild) | 2023 | Tập dữ liệu lớn 715K tập thao tác Android đa dạng, chỉ rõ khó khăn của câu lệnh đa bước tiếng tự nhiên. |
| **SeeClick & UGround** | 2024 | Chuyên biệt hóa bài toán **GUI Grounding** (ánh xạ mô tả → tọa độ `(x, y)`), đẩy độ chính xác ScreenSpot lên **>80%**. |
| **ScreenSpot-v2 & ScreenSpot-Pro** | 2024–2025 | Đánh giá độ chính xác định vị phần tử UI độ phân giải cao; GPT-4o thuần chỉ đạt **<20%** trên Pro, trong khi mô hình chuyên GUI đạt **45–60%**. |
| **UI-TARS & UI-TARS-2** (ByteDance) | 2025 | Mô hình Native GUI Agent đầu-cuối; UI-TARS-72B đạt **46.6%**, UI-TARS-2 (230B) đạt **73.3%** trên AndroidWorld và **91–94%** trên ScreenSpot-v2. |
| **Do GUI Agents Believe Their Eyes?** | 2025 | Chứng minh hiện tượng **Perception-Fusion Gap**: đưa đồng thời XML nhiễu và ảnh khiến VLM bị xung đột suy luận → **biện minh trực tiếp cho chiến lược chuyển tầng XML → Vision của Phone Commander**. |
| **OSWorld** (Xie et al.) | 2024 | Benchmark đa hệ điều hành (Ubuntu/Windows/macOS), tham chiếu cho lộ trình mở rộng sang Desktop qua Tauri v2. |

---

## 4. Điểm cần đào sâu khi viết báo cáo & Hướng phát triển Tầng 3

- **Nội dung nên viết vào báo cáo:** Phân tích sâu *Perception-Fusion Gap* để bảo vệ kiến trúc chuyển tầng XML → Vision; trình bày sơ đồ vòng lặp 14 lượt tự phục hồi và cơ chế chống dao động.
- **Hướng nâng cấp đề xuất:**
  1. Tích hợp **Set-of-Mark (SoM) Overlay**: vẽ khung đánh số ID trực tiếp lên ảnh 540px trước khi gửi Gemini Vision để giảm sai số tọa độ pixel trên nút nhỏ.
  2. Xây dựng **Verification Critic** độc lập kiểm tra hậu điều kiện (post-condition) sau mỗi bước `INPUT_TEXT` / `TAP`.
  3. Thử nghiệm **Local Grounding Model** (như UI-TARS-7B / OS-Atlas) chạy cục bộ cho bước định vị tọa độ nhằm giảm 60% chi phí gọi API cloud.
