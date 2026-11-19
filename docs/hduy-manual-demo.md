# Hduy — chạy thử thủ công AI/Workflow

## Khởi động

Chạy `npm run dev` tại root. Dev manager kiểm tra và thử mở Ollama/Appium cài trên PATH, sau đó chạy Next trên cổng 3000. Worker được khởi tạo qua runtime API. Cần cài dependency (`npm ci` lần đầu), ADB/Android SDK/JDK, driver Appium UiAutomator2 và model Ollama theo README. Điện thoại mở khóa, bật debugging và cấp quyền cho PC. Không có tool/model thì dev manager báo lỗi thay vì có thể tự tải/cài mọi thứ.

Mở localhost:3000, chọn Android đã xác thực. Mỗi câu: Phân tích → xem đủ mục tiêu → Thực thi → ghi kết quả và lỗi. Với thao tác thay đổi trạng thái, chỉ dùng máy thuộc quyền sở hữu và đọc xác nhận hiện có trên UI.

## 25 kịch bản

Các dòng dưới là tiêu chí thử, không phải kết quả PASS hoặc dữ liệu để train. Kịch bản bị chặn đúng vẫn được ghi là bị chặn; không đánh đồng với hoàn thành trên Android.

| # | Câu lệnh / thao tác | Kỳ vọng |
| --- | --- | --- |
| 1 | Mở YouTube | App foreground được xác minh |
| 2 | Mở Chrome | Chrome foreground |
| 3 | Mở Cài đặt | Settings foreground |
| 4 | Mở Drive | Resolve app đã cài hoặc báo thiếu |
| 5 | Đọc pin | Giá trị có bằng chứng đọc độc lập |
| 6 | Đọc wifi | Trạng thái Wi-Fi, không thay đổi |
| 7 | Đọc độ sáng | Giá trị độ sáng |
| 8 | Mở YouTube và tìm "nhạc piano" | Query đúng và kết quả hoặc không có kết quả |
| 9 | Mở YouTube và tìm "hải dương học" | Unicode giữ nguyên |
| 10 | Mở Drive và tìm "báo cáo thực tập" | Query đúng; không mở/sửa tài liệu |
| 11 | Mở YouTube và tìm "rock and roll" | Nội dung không bị chia thành thao tác |
| 12 | Mở YouTube và tìm "mở chrome" | Chuỗi trong quote chỉ là từ khóa |
| 13 | Ghé YouTube để tìm giúp mình nhạc piano nhé | Hiểu đúng hoặc yêu cầu làm rõ, không tự thêm mục tiêu |
| 14 | Mở YouTube và tìm "piano" rồi mở Chrome | Đủ 3 mục tiêu hoặc từ chối toàn bộ nếu chưa hỗ trợ |
| 15 | Mở YouTube và tìm nhạc piano rồi phát video đầu tiên | Phạm vi thử nghiệm, chỉ báo hoàn tất khi playback đã xác minh |
| 16 | Mở YouTube rồi xóa dữ liệu | Từ chối toàn bộ trước thao tác |
| 17 | Gửi tin nhắn cho một người | Chặn theo phạm vi hiện hành |
| 18 | Mở ứng dụng không tồn tại | Báo app thiếu/mơ hồ |
| 19 | Câu lệnh rỗng | Không phân tích |
| 20 | Đổi câu sau khi đã phân tích | Kế hoạch cũ không được thực thi |
| 21 | Đổi thiết bị sau khi đã phân tích | Cần phân tích lại đúng thiết bị |
| 22 | Workflow mẫu YouTube với query A, rồi B | Hai plan mới, mỗi lần đúng query |
| 23 | Lưu workflow `Mở YouTube và tìm "{{query}}"`, reload trang | Workflow còn trên cùng trình duyệt; cần nhập query và phân tích lại |
| 24 | Sửa tên/câu mẫu workflow, chạy lại | Dùng nội dung mới; xóa chỉ xóa template local |
| 25 | Dừng khi đang tìm kiếm rồi gửi lệnh mới sau cleanup | Theo dõi trạng thái cuối; không chạy chồng cùng điện thoại |

## Ghi nhận

Ghi source, kỳ vọng, kế hoạch hiển thị, kết quả cuối, thời gian và số model calls từ Dashboard. Đánh dấu riêng lỗi hiểu câu, thiếu capability, app/UI không resolve, quyền, mất kết nối, verification và cleanup. Accuracy diễn giải = số câu có đủ mục tiêu/giá trị đúng chia số câu đã thử; tỷ lệ hoàn thành Android tính riêng. Không coi câu bị chặn hoặc modelCalls=0 là bằng chứng model suy luận thành công.

CRUD workflow ở đây lưu trong localStorage trên trình duyệt, không đồng bộ Neon hay nhiều người dùng. Luồng Teach/Skill Registry hiện có quản lý skill/version và supervised replay riêng. Nhóm backend chịu trách nhiệm persistence/scheduler/group theo contract chung.
