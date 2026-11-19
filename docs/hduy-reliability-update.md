# Ổn định chọn UI và xác nhận

## Vấn đề đã xử lý

Log thực tế có OPEN được model chọn, ENTER trả ABSTAIN và SUBMIT được model chọn; trạng thái cuối ASSISTED_COMPLETED. VALID chỉ xác nhận đúng JSON, không xác nhận model đã chọn thao tác. Code cũ cũng biến lỗi provider/schema thành ABSTAIN nên khó phân biệt model từ chối thật với lỗi gọi model.

- Tách MODEL_SELECTED, MODEL_ABSTAIN, MODEL_ERROR và BUDGET_EXHAUSTED. Mã lỗi lấy từ lần gọi hiện tại, không dùng nhầm measurement của lần trước.
- Prompt nói rõ ENTER nhập query đã yêu cầu, CLEAR thay query cũ, SUBMIT gửi tìm kiếm. Query chỉ gửi một lần, nguyên văn; không cắt còn 100 ký tự gây khác với mục tiêu. Điều khiển editable được gắn vai trò tìm kiếm để tránh lẫn với việc tạo bản ghi.
- Nếu model không chọn mà có đúng một thao tác OPEN/FOCUS/CLEAR/ENTER/SUBMIT đã được scope tìm kiếm backend xác thực, backend có thể tiếp tục theo luật. Không áp dụng cho nhiều lựa chọn, mutation, quyền, tài khoản, consent hoặc ngoài search scope. Vẫn quan sát lại/ground lại, grant một lần và xác minh độc lập.
- Trace ghi BACKEND_SINGLETON và modelChoice=ABSTAIN khi backend tiếp quản. Không biến nó thành "model đã chọn" và không đánh dấu là người dùng hỗ trợ.
- Ghi timeline REQUESTED/APPROVED/DENIED/EXPIRED/CANCELLED/UNRESOLVED cho yêu cầu xác nhận, export cùng báo cáo. APPROVED có nghĩa nhận được phản hồi chấp thuận qua API; không suy đoán người dùng đã bấm nút nào từ trạng thái cuối.
- Preflight chỉ resolve một lần cho cùng app/capability/intent/time binding trong một kế hoạch nhiều bước; vẫn kiểm tra từng binding khác và trạng thái thiết bị trước admission.

## Điều kiện nghiệm thu

Giữ AUTO cho sử dụng bình thường. Với lượt chẩn đoán ép model, nếu ENTER lại ABSTAIN nhưng scope/target duy nhất còn hợp lệ thì trace phải ghi backend tiếp quản, không cần khung hỗ trợ chỉ vì model từ chối. Nếu toàn bộ kết quả được xác minh và không có phản hồi hỗ trợ thật, trạng thái cuối phải AUTO_COMPLETED. Điều đó chứng minh hệ thống phối hợp model + luật, không chứng minh mọi bước do model chọn.

Khi có hai đích hợp lệ chưa phân biệt được, hoặc gặp consent/quyền, khung hỗ trợ vẫn phải xuất hiện. Không bỏ xác nhận cho các thay đổi trạng thái cần quyền. UI đổi sau khi model chọn vẫn phải reground hoặc dừng, không dùng tọa độ cũ.

Đã rà logic giữ nguyên toàn bộ source outcomes và dependency của lệnh nhiều bước; không mở catalog ghi chú hay tự bổ sung executor. Không chạy bộ test tự động hoặc thao tác lên điện thoại trong đợt sửa này. TypeScript/lint là kiểm tra tĩnh; không coi log phiên bản cũ là nghiệm thu phiên bản mới. Lần gọi 31,5 giây trong log chưa đủ dữ liệu để quy nguyên nhân cho tải model/GPU, nên không tuyên bố đã loại bỏ độ trễ đó.
