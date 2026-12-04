# AI điều phối Android và iPhone

## Chạy trên máy này

Từ PowerShell chạy `D:\WIN\2026\Seminar\Start-PhoneCommander.ps1`, sau đó mở `http://127.0.0.1:3002`. Chọn **Điều phối AI** trong thanh bên.

Màn hình quét thiết bị thật, cho chọn từng máy hoặc cả nhóm, nhận lệnh tiếng Việt, hiển thị kế hoạch AI trước khi chạy và trả kết quả riêng cho từng máy. Kế hoạch hết hạn sau 2 phút. Mỗi lần thực thi quét lại danh tính thiết bị, tiêu thụ kế hoạch trước khi gửi lệnh và khóa thiết bị để tránh chạy chồng với Android Agent hiện có. Có thể bấm **Dừng tất cả** khi nhóm đang chạy.

Thêm khóa từ [Google AI Studio](https://aistudio.google.com/app/apikey) vào `.env.local` của dự án rồi khởi động lại web và agent worker. Luồng điều phối nhóm gửi mục tiêu, mã máy được chọn và các ứng dụng liên quan sang Gemini để lập kế hoạch. Chế độ AI chọn từng bước trên Android có thể gửi thông tin về thao tác đang được xem xét để Gemini chọn.

```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=<khóa riêng từ Google AI Studio>
GEMINI_MODEL=gemini-3.5-flash-lite
```

Lệnh hệ thống thô (`CUSTOM_CMD`) và lệnh dừng do model sinh ra bị từ chối. Hành động luôn cần người dùng bấm **Thực thi** sau khi đọc kế hoạch. Mỗi batch chạy song song; lỗi của một máy được báo riêng.

## Phạm vi thiết bị

- **Android:** thiết bị USB/Wi-Fi đã được ADB ghép đôi và có trạng thái `device`. Appium Agent hiện hữu và bộ điều phối fleet không được phép chạy chồng lên cùng điện thoại.
- **iPhone:** chỉ nhận máy khi WDA đã chạy và endpoint local `/status` hoạt động. Trên Windows cần chuẩn bị transport, ghép đôi và WebDriverAgent ký/cài phù hợp iOS; có thể cần `iproxy` hoặc bridge. Các bước này phụ thuộc máy, tài khoản ký, iOS và điều kiện thiết bị, nên ứng dụng không tự cài WDA hay tuyên bố iPhone sẵn sàng khi chưa kiểm tra được.
- Bộ thao tác hiện gồm mở ứng dụng theo package/bundle ID, bấm một nhãn duy nhất tìm thấy trên màn hình, vuốt, nhập chữ và điều hướng cơ bản.

`SUCCESS` ở bộ điều phối fleet nghĩa là lệnh của driver trả về không lỗi. Nó chưa chứng minh app đã vào đúng màn hình hoặc tác vụ nghiệp vụ đã hoàn tất. Với thao tác cần xác nhận kết quả, dùng Goal Agent Android hiện hữu, vốn quan sát lại trạng thái và kiểm chứng hậu điều kiện; iOS chưa có verifier tương đương trong đồ án.

## Ký WDA một lần, sau đó dùng Dell/web

Ký WDA là bước Apple bắt buộc, nên phải làm trên **Mac có Xcode**. Dell chỉ là máy chạy dashboard và nhận tunnel; không thể thay thế Mac để ký ứng dụng iPhone.

1. Trên iPhone: cắm USB vào Mac, bấm **Tin cậy**, bật **Developer Mode** (iOS 16+) và **Enable UI Automation** trong phần Developer.
2. Trên Mac: đăng nhập Apple ID trong Xcode. Cài Appium XCUITest driver, sau đó tìm file `WebDriverAgent.xcodeproj` của driver:

   ```bash
   appium driver install xcuitest
   find "$HOME/.appium" -name WebDriverAgent.xcodeproj
   ```

3. Mở `WebDriverAgent.xcodeproj` bằng Xcode. Trong **Signing & Capabilities**, với cả `WebDriverAgentLib` và `WebDriverAgentRunner`, bật **Automatically manage signing** và chọn **Team** là Apple ID của bạn. Nếu Xcode báo bundle ID trùng, đổi bundle ID của `WebDriverAgentRunner` thành tên riêng, ví dụ `vn.tenban.PhoneCommanderWDA`.
4. Chọn iPhone ở **Product → Destination**, rồi chạy target `WebDriverAgentRunner` bằng nút **Test**. Lần đầu iPhone có thể hỏi tin nhà phát triển; vào **Settings → General → VPN & Device Management** để tin Team đó nếu cần.
5. Trên Mac, đưa cổng WDA ra localhost (thay UDID đúng của iPhone):

   ```bash
   iproxy 8100 8100 -u <UDID_IPHONE>
   curl http://127.0.0.1:8100/status
   ```

   Lệnh `curl` phải trả JSON có trường `value`.
6. Bật **Remote Login** trên Mac. Từ Dell, tạo tunnel chỉ cho máy local:

   ```powershell
   ssh -N -L 8100:127.0.0.1:8100 <mac-user>@<ip-mac-trong-lan>
   ```

   Giữ cửa sổ này mở. Sau đó vào **Cài đặt → Kết nối iPhone** của dashboard, nhập `8100`, bấm **Thêm cổng WDA**. Dashboard tự gọi `http://127.0.0.1:8100/status`; chỉ khi hợp lệ nó mới lưu cổng và hiện iPhone để AI điều phối.

Không mở cổng 8100 ra Internet và không chia sẻ Apple ID/provisioning profile. Tài khoản Apple miễn phí phù hợp thử nghiệm nhưng chứng chỉ/phần mềm phát triển có thể hết hạn; dùng đội Apple Developer trả phí nếu cần duy trì đội thiết bị lâu dài.

## Test khi chưa có iPhone hoặc Mac

Chạy WDA simulator local để kiểm thử cầu nối iOS của dashboard, nhận thiết bị, tạo session và các request WDA mà không cần phần cứng:

```powershell
npm.cmd run mock:wda
```

Sau đó vào **Cài đặt → Kết nối iPhone**, nhập `8100` và bấm **Thêm cổng WDA**. Thiết bị sẽ hiện là `WDA :8100 (iOS 18.0-simulated)`. Đây chỉ kiểm thử giao thức và không được xem là kết quả kiểm thử iPhone thật.

## Cơ sở nghiên cứu và hướng cải tiến

- [SPA-Bench (ICLR 2025)](https://proceedings.iclr.cc/paper_files/paper/2025/file/9a75f4dd9679aa4ff80a4e6f0a1dc700-Paper-Conference.pdf) đánh giá tác vụ smartphone theo tỷ lệ hoàn thành và chi phí/tài nguyên. Đây là cơ sở để đồ án đo tỷ lệ hoàn tất riêng theo OS thay vì chỉ đếm lệnh đã gửi.
- [MobileUse (NeurIPS 2025)](https://proceedings.neurips.cc/paper_files/paper/2025/file/3994410d63ec68ce9a66011a34c9a2c4-Paper-Conference.pdf) dùng lập kế hoạch phân cấp và phản ánh sau thao tác. UI mới đã áp dụng phần plan-then-act, xem trước và xử lý từng thiết bị; vòng phản ánh từ ảnh/trạng thái sau mỗi action chưa được ghép vào executor đa nền tảng.
- [Lệnh Apple MDM](https://developer.apple.com/documentation/devicemanagement/commands-and-queries) là kênh quản trị thiết bị có giới hạn; [XCUITest](https://developer.apple.com/documentation/XCUIAutomation) dùng cho kiểm thử giao diện. Các API này không tạo ra quyền điều khiển tự do mọi app trên mọi iPhone.

Lộ trình kỹ thuật tiếp theo là thống nhất observer/verifier Android+iOS, thêm bằng chứng trạng thái sau từng action, rồi lập holdout tác vụ thực theo SPA-Bench và báo riêng tỷ lệ thành công, thời gian, số lần retry, lượng token và mức cần người hỗ trợ. Chưa có dữ liệu thiết bị thật để công bố độ chính xác 95%.
