# Kiểm tra local ngày 2026-10-19

## Đã sửa

- Cấu hình thực tế chuyển từ hybrid thiếu key sang local. Phân tích văn bản không gọi API AI trả phí.
- Bộ quy tắc chạy trong cả local và hybrid: mở/đóng YouTube, Chrome, Settings; Home/Back; âm lượng; vuốt; mẫu mở YouTube rồi tìm một cụm từ. Yêu cầu nối thêm hành động được chuyển cho model, không cố ý cắt bỏ phần sau.
- Đường xử lý nhanh vẫn kiểm tra schema và khả năng executor, không vượt kiểm tra backend.
- Giới hạn mặc định inference local: context 4096, output 1024 token; giữ giới hạn riêng nếu agent đã chỉ định.
- Truyền tín hiệu hủy từ request qua worker client, để ngắt inference khi người gọi hủy hoặc hết thời gian.
- Giao diện giải thích chế độ local và việc nhận dạng giọng nói cloud chưa bật.

## Bằng chứng

- Full unit suite: 281/281 đạt trước lượt bổ sung test hủy. Regression cuối: 15/15 đạt, gồm đường xử lý local và hủy inference.
- TypeScript cuối: exit 0. Lint treo kéo dài, đã dừng; chưa kết luận lint đạt trong lượt này.
- API thật, không có điện thoại: mở YouTube 407 ms; Back 215 ms; tăng âm lượng 25 ms; vuốt xuống 20 ms. Các kết quả là kế hoạch, chưa phải thao tác thiết bị.
- Mở YouTube rồi tìm nhạc lofi: trước sửa timeout sau 181395 ms; sau dùng bộ quy tắc trả kế hoạch 6 bước trong 7310 ms (bao gồm chi phí lượt đầu).
- Model phone-commander, nền Qwen2.5 1.5B Q4: “Mở YouTube và xem video đầu tiên” trả HTTP 200, đúng 3 bước OPEN_APP / WAIT_FOR video_list / CLICK video_card_1; thời gian 27780 ms sau khi đã nạp.
- Máy có 8449703936 byte RAM; log Ollama báo CPU, không có VRAM và chỉ khoảng 599 MiB RAM trống tại lúc nạp. Không đổi model lớn khi chưa có bằng chứng chạy tốt hơn trên cấu hình này.
- ADB devices rỗng. Chưa có kiểm thử Android/iOS thật, audio thật hay API cloud trả phí.
- Sau benchmark máy có các lượt HTTP timeout 15–30 giây. Đã dừng các lượt lint trùng, giải phóng model khỏi RAM sau phép đo, và khởi động lại server dự án cổng 3002. Chưa có bằng chứng độ ổn định dài hạn; không coi các lần trả đúng kế hoạch là chứng nhận ứng dụng hoàn chỉnh.

## Trạng thái tính năng

| Tính năng | Trạng thái |
| --- | --- |
| Nhập văn bản → kế hoạch đơn giản miễn phí | Đã thử API thật |
| Văn bản tự do → kế hoạch AI local | Đã thử một lệnh, đúng nhưng 27,8 giây; chưa đủ kết luận độ chính xác |
| Kiểm tra schema, backend, kết nối, hàng đợi và bảo vệ thao tác | Có kiểm thử phần mềm; không tương đương kiểm thử thiết bị |
| Android USB / ghép đôi Wi-Fi / scrcpy desktop | Đã triển khai, chờ thiết bị thật |
| Điều khiển iPhone | Chưa hoàn chỉnh, thiếu thiết lập WDA/transport và kiểm thử |
| Nhận dạng giọng nói miễn phí offline | Chưa triển khai; đường hiện có dùng cloud và thiếu key nên chưa bật |
| Hội thoại giọng nói liên tục, điều khiển từ xa qua Internet, chứng nhận 95% | Chưa hoàn chỉnh |

Log chi tiết nằm ở `../.tools/logs/free-local-*.json` và `free-local-*.log`, trên ổ D. Không có yêu cầu cloud trả phí trong lượt kiểm tra này.
