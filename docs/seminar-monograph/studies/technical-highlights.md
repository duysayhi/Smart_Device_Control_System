# Điểm kỹ thuật nổi bật

**Một câu lệnh tiếng Việt có thể trở thành kế hoạch có thể duyệt, được gửi đúng thiết bị và được kiểm tra bằng trạng thái thật sau thao tác.** Đây là bài toán trung tâm của Phone Commander. Với yêu cầu “Mở Cài đặt trên hai điện thoại đã chọn”, hệ thống cần giải được đích, kiểm máy nào đủ khả năng thực thi và ghi kết quả của từng máy.

{{FIGURE 00-phone-commander-pipeline.svg | Từ yêu cầu ngôn ngữ đến hậu kiểm theo từng thiết bị}}

**Kế hoạch có kiểu dữ liệu và giới hạn.** Gemini đề xuất bước thực hiện trong hợp đồng hành động. Lớp điều phối kiểm lại định danh thiết bị, năng lực của driver và yêu cầu xác nhận. Định danh này theo tác vụ đến khi trả kết quả. Nếu một đích mất kết nối, kết quả của các đích còn lại vẫn có thể được ghi theo từng máy.

**Quan sát Android bằng cây giao diện và ảnh.** Cây accessibility cung cấp vai trò, nhãn và vùng tương tác. Khi cây thiếu tín hiệu, vòng phục hồi có thể dùng ảnh để quan sát lại trong ngân sách của tác vụ. Hệ thống xem kết quả gửi thao tác và dấu hiệu hoàn thành là hai mốc riêng. Ví dụ, phát hiện đúng gói ứng dụng đang ở foreground mới hỗ trợ kết luận rằng mục tiêu mở ứng dụng đã đạt.

**Tiến độ và kết quả gắn với từng máy.** Bộ điều phối có thể xử lý nhiều đích đồng thời và chuyển tiến độ qua SSE. Khi một máy chậm hoặc mất kết nối, người vận hành có thể xem máy nào đã đạt mục tiêu và máy nào còn cần kiểm tra. Cầu nối Rust trong bản cục bộ giữ khâu chuyển yêu cầu đến ADB tách khỏi giao diện web.

**Khi triển khai, quyền vận hành đi cùng phiên hỗ trợ.** Web đảm nhiệm giao diện và luồng ghép. Điều khiển qua ADB hoặc WebDriverAgent cần cầu nối và thiết bị khả dụng. Luồng hỗ trợ từ xa có bước đồng ý và cho phép dừng phiên. Cách tổ chức này giúp phân biệt lỗi quyền, mất cầu nối, lỗi thao tác và thiếu bằng chứng hậu kiểm.

**Minh chứng có thể chạy lại.** Phép kiểm hình học cho kết quả khớp ở 486/486 điểm chuẩn hóa và 56/56 phép ánh xạ pixel. Phép thử điều phối sáu đích fixture ghi 439 ms thời gian tường và 2.301 ms tổng thời lượng tại các đích. Chương 7, 9 và 14 trình bày thiết lập, kết quả và điều kiện áp dụng lên thiết bị thực.
