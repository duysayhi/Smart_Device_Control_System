# Giữ query trong câu nhiều bước và nhận tên ứng dụng

Đã tái hiện bằng parser, không gọi model hoặc điện thoại, hai câu người dùng báo:

- `Mở YouTube và tìm "piano" rồi mở GoogleDrive`
- `Mở YouTube và tìm "piano" rồi mở ghi chú`

Trước sửa, cả hai cho LAUNCH → UNKNOWN (`tìm`) → LAUNCH. Nguyên nhân: commandMask che quoted data bằng khoảng trắng; regex tách connector bắt đầu từ khoảng trắng đó và nuốt cả `"piano"` trước `rồi`. Chuẩn hóa bằng model không thể khắc phục an toàn khi source slots cũng đã mất phần query.

Đã bổ sung commandBoundaryMask cho cả sourceClauseSpans và sourceSlots: dữ liệu trong quote vẫn không được diễn giải thành lệnh, nhưng không còn bị regex whitespace nuốt vào separator. Safety mask hiện có được giữ nguyên cho việc phân loại nội dung lệnh. Sau sửa, hai câu đều giữ LAUNCH → SEARCH (`"piano"`) → LAUNCH, coverage COMPLETE, qua catalog OPEN_APP/SEARCH. Đây là xác nhận parser/catalog, chưa phải xác nhận Android đã mở ứng dụng thành công.

Tên app dùng alias đóng: Drive/Google Drive/GoogleDrive/gdrive cùng tham chiếu package Google Drive, vẫn phải xác minh launcher đã cài. Không đoán tên theo fuzzy matching. Ghi chú generic được đối chiếu các package Notes phổ biến thực sự có trong launcher inventory: một lựa chọn thì resolve; nhiều lựa chọn thì yêu cầu chỉ rõ, không mặc định Samsung Notes cho máy Xiaomi. Resolver label hiện có vẫn dùng được với các app khác khi có dữ liệu launcher label.

Preflight báo cụ thể APPLICATION_NOT_READY kèm tên app và lý do khi app không có hoặc không phân biệt được; không biến lỗi thiếu ứng dụng thành lời yêu cầu sửa format câu. Mọi ứng dụng vẫn được preflight trước khi chạy bước đầu tiên. Mở Ghi chú không đồng nghĩa tạo/lưu ghi chú; capability CREATE_RECORD vẫn bị tắt.

Lỗi HISTORY_NOT_CONFIGURED của PostgreSQL là cấu hình lịch sử riêng, không phải nguyên nhân parser làm rơi query và không được thay đổi trong bản sửa này. Không chạy bộ test tự động; chỉ tái hiện hai câu báo lỗi bằng parser trước/sau và kiểm tra tĩnh.
