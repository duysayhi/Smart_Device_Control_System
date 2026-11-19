# Nghiệm thu nhánh nâng cao của Hồng Duy

## Phạm vi đã nối vào Dashboard

Interpreter tạo Goal Graph V2, kiểm tra capability, ứng dụng và ràng buộc thiết bị. Mặc định **AUTO**: bước rõ ràng chạy theo luật; khi có nhiều lựa chọn UI thì model chọn từ manifest hợp lệ. Vòng thực thi: quan sát màn hình → backend tạo manifest → chọn một ID → quan sát/ground lại → gửi thao tác một lần → xác minh độc lập → chọn bước tiếp theo. Không cần tạo workflow lưu trên trình duyệt.

Model nhận mục tiêu, pha hiện tại, các điều khiển UI đã quan sát, giá trị cần nhập và hai lựa chọn gần nhất. System prompt nằm trong `lib/android/agent/adaptive-ui-planner.ts`. Model trả JSON `{ "choice": "C1" }` hoặc `ABSTAIN`; backend ánh xạ ID về đối tượng thao tác đã phát hành. Model không sinh shell, tọa độ hay selector tự do và không tự công nhận hoàn thành.

Mục thu gọn **Chẩn đoán planner** có tùy chọn yêu cầu model chọn từng bước UI, kể cả khi chỉ có một lựa chọn, để nghiệm thu model. Người dùng bình thường giữ AUTO. Các bước mở ứng dụng qua intent, chọn kết quả theo thứ tự rõ ràng và verifier vẫn do backend xử lý. Vì vậy một lệnh có thể có 0 AI nếu không cần suy luận. Chế độ và nguồn lệnh được giữ trong kế hoạch Worker; đổi chế độ phải phân tích lại.

Giới hạn hiện tại: tối đa 8 lượt suy luận, 5 phút cho một tác vụ; tìm kiếm tối đa 10 vòng thao tác, giới hạn snapshot/bước/scroll tiếp tục có hiệu lực. Dừng, timeout, thiết bị đổi, UI đổi và trạng thái gửi chưa rõ không được phép replay tùy tiện. Model không hiểu/không khả dụng thì hỏi người dùng hoặc dừng an toàn. Đây là adaptive planner prototype trên capability có executor/verifier, không phải khả năng thao tác mọi ứng dụng hay tự bổ sung capability chưa có.

## Khởi động sau cập nhật

1. Dừng các tác vụ đang chạy trên giao diện. Dừng terminal Worker và web bằng Ctrl+C để nạp code mới. Không cần xóa thư mục runtime khi không có lỗi lock.
2. Giữ Appium và Ollama đang chạy. Kiểm tra `adb devices -l` thấy điện thoại ở trạng thái `device`.
3. Trong terminal dự án có JAVA_HOME, ANDROID_HOME và PATH đã cấu hình, chạy `npm run agent:worker`.
4. Trong terminal dự án thứ hai cũng có các biến môi trường đó, chạy `npm run dev`, rồi tải lại Dashboard.
5. Chọn đúng điện thoại, giữ **Tự động**, nhập câu lệnh, bấm **Phân tích**, đọc kế hoạch rồi **Thực thi**. Riêng bài nghiệm thu chắc chắn có model chọn UI: mở **Chẩn đoán planner**, chọn **Yêu cầu model chọn từng bước UI**. Không cần bật chế độ chủ sở hữu cho bài mở/tìm kiếm thông thường.

## Các lượt test thực tế

| Lượt | Thực hiện | Điều kiện đạt |
| --- | --- | --- |
| 1 | Giữ AUTO; `Mở YouTube và tìm "nhạc piano"` | Kết quả tìm kiếm đúng; không ép model khi bước rõ ràng |
| 2 | Chẩn đoán planner → yêu cầu model chọn từng bước UI; cùng câu lệnh | Có dấu vết model chọn UI, model calls > 0, tìm đúng từ khóa, SEARCH VERIFIED và ALL_VERIFIED |
| 3 | Giữ YouTube đang ở kết quả lượt 2; đổi sang `Mở YouTube và tìm "Hoa hải đường"` | Query cũ được thay; dấu vết ENTER/CLEAR/SUBMIT tùy UI thực tế; không nhầm bằng chứng truy vấn cũ |
| 4 | `Tôi muốn nghe nhạc piano trên YouTube, tìm giúp tôi nhé` | Có diễn giải nguồn riêng; kế hoạch báo chỉ tìm kiếm; khi chạy có dấu vết chọn UI riêng; không tự phát video |
| 5 | Đặt YouTube ở trang chủ hoặc một video rồi chạy lại câu tìm kiếm rõ ràng | Đọc trạng thái hiện tại và chọn đường tới tìm kiếm hợp lệ; không dùng tọa độ cũ; nếu popup cần người dùng thì xử lý qua ô hỗ trợ |
| 6 | Với tác vụ đang chạy, bấm Dừng | CANCELLED; không gửi thêm bước sau khi dừng. Có thể PARTIAL nếu một mục tiêu đã hoàn thành |
| 7 | Phân tích rồi sửa từ khóa hoặc đổi chế độ | Kế hoạch cũ không thể thực thi; phải Phân tích lại |
| 8 | `Mở cái đó` hoặc yêu cầu chức năng ngoài catalog | Hỏi rõ/từ chối; không bịa thao tác và không báo hoàn thành |
| 9 | Nếu Drive có sẵn và dùng được: `Mở Drive và tìm "bao cao"` | Dùng UI Drive, không dùng selector YouTube; chỉ VERIFIED khi quan sát được kết quả. Nếu không có verifier/surface rõ thì BLOCKED có lý do là hành vi đúng, không phải pass tìm kiếm |

Mỗi lượt lưu: câu lệnh, chế độ, bảng dấu vết, trạng thái cuối, số AI/model measurements, từ khóa thực tế trên điện thoại và lỗi nếu có. `SELECTED` chỉ là model đã chọn; tiêu chí thành công là kết quả thật và bằng chứng VERIFIED. Không dùng chỉ số `RULES` của phần phân tích để kết luận executor không gọi model.

## Trạng thái kiểm tra

Đã kiểm tra TypeScript và lint cho code tích hợp. Không chạy bộ test tự động và chưa nghiệm thu các lượt mới trên điện thoại thay người dùng. Những lần mở/tìm YouTube đã thành công trước đây xác nhận luồng cơ sở; chưa thay thế kết quả nghiệm thu nhánh nâng cao vừa bổ sung.
