# Truy cập thiết bị từ xa: thiết kế triển khai

Mục tiêu là người điều khiển đăng nhập trên web, gửi yêu cầu tới điện thoại đã ghép; người cầm điện thoại xem người yêu cầu và chủ động chấp thuận hoặc từ chối. Phiên có thể bị dừng từ cả hai phía. Danh sách thiết bị thuộc về tài khoản, không dựa vào địa chỉ IP làm danh tính.

## Dùng thử luồng web

Trong PowerShell tại thư mục dự án, chạy:

```powershell
$env:REMOTE_DEV_DATABASE = '1'
npm.cmd run dev:web -- --hostname 127.0.0.1 --port 3004
```

Mở `http://127.0.0.1:3004/remote` để đăng ký và tạo mã ghép. Mở `/remote/phone` trong cửa sổ ẩn danh để đóng vai người nhận. Nhập mã, gửi yêu cầu từ trang điều khiển, rồi chấp thuận hoặc từ chối từ phía nhận. Sau khi chấp thuận, cả hai phía đều có thể dừng. Đăng xuất rồi đăng nhập lại để xem thiết bị đã lưu. Dữ liệu demo nằm dưới `data/remote-access-dev/` và được giữ giữa các lần chạy.

Trang Nhận hỗ trợ có thể cài lên màn hình chính từ menu trình duyệt. Mở ứng dụng từ biểu tượng trước khi nhập mã. Sau khi đồng ý, người nhận có thể chọn màn hình cần chia sẻ trên trình duyệt hỗ trợ Screen Capture. Người điều khiển chọn Xem màn hình. Mỗi phiên chỉ thiết lập một kết nối video. Nếu kết nối hỏng, kết thúc phiên và gửi yêu cầu mới. Video truyền qua WebRTC. Database chỉ lưu thông tin thiết lập phiên cho hai bên đã xác thực.

Khi triển khai Vercel, dùng PostgreSQL riêng. Với database mới, chạy `npm.cmd run remote:db:migrate` sau khi đặt `REMOTE_MIGRATION_DATABASE_URL` trong phiên PowerShell riêng của người triển khai. Lệnh áp dụng migration trong một transaction. Với database đã áp dụng SQL thủ công, dùng `remote:db:check` để kiểm tra các bảng và cột từ tài khoản chạy app.

Đặt `REMOTE_DATABASE_URL` và `REMOTE_APP_ORIGIN` (origin HTTPS chính xác, không có dấu gạch chéo cuối) trong môi trường Production. Có thể đặt `NEXT_PUBLIC_REMOTE_STUN_URL` khi cần kết nối WebRTC trực tiếp qua hai mạng. Mạng chặn kết nối trực tiếp cần thêm TURN. Web sẽ mở trực tiếp trang hỗ trợ, với API điều khiển ADB/WDA local bị chặn. Nếu cần quay lui bản web, quay về bản deploy trước và bảo toàn schema/dữ liệu. Áp dụng và xác minh migration trên database thử nghiệm trước.

Trước khi phát hành phần quản lý tài khoản và bảng giá, áp dụng `005_account_plans.sql` rồi chạy `npm.cmd run remote:db:check` bằng tài khoản database của ứng dụng. `REMOTE_ADMIN_EMAILS` chỉ nên chứa địa chỉ của các tài khoản đã được xác minh và cấp trước. Sau khi cấu hình, các địa chỉ đó sẽ được bảo vệ khỏi việc đăng ký công khai và khỏi thao tác khóa trong bảng người dùng.

Các gói Free, Pro và Team giới hạn số lượt phân tích màn hình Android Companion của Agent trên máy chủ. Mỗi tài khoản nhận gói Free mặc định. Quản trị viên có thể đổi gói tại `/quan-tri#nguoi-dung`. Bộ đếm theo ngày UTC và được cập nhật nguyên tử để các yêu cầu đồng thời không vượt hạn mức.

## Môi trường nghiệm thu web

Dự án `phone-commander-uat` chạy bản build production trên Vercel với database Neon dành cho nghiệm thu. Mở [trang điều khiển](https://phone-commander-uat.vercel.app/remote) trên máy tính và [trang nhận hỗ trợ](https://phone-commander-uat.vercel.app/remote/phone) trên điện thoại. Dùng tài khoản thử nghiệm khi chạy luồng ghép thiết bị và chấp thuận hỗ trợ.

### Preview cho từng thay đổi

Dùng môi trường **Preview** của Vercel và PostgreSQL riêng để thử với tài khoản QA. Chạy migration trước rồi thêm `REMOTE_DATABASE_URL` dạng biến nhạy cảm trong Preview. Với biến hệ thống Vercel đã bật, API chấp nhận URL Preview do Vercel cấp. Khi dùng tên miền riêng cho staging, cấu hình `REMOTE_APP_ORIGIN` đúng origin HTTPS của tên miền đó. Giữ `REMOTE_DEV_DATABASE` tắt.

Deploy với `vercel deploy --environment preview`. Vercel có thể gán lần deploy đầu tiên của một dự án mới vào Production. Chạy smoke test với URL của đúng bản staging. Khi bật Deployment Protection, có thể nạp mã Automation Bypass vào `REMOTE_SMOKE_VERCEL_BYPASS` cho tiến trình kiểm thử. Giữ mã này ở máy quản trị.

Chạy `node --test tests/remote-access.test.mjs` để kiểm tra mã dùng một lần, phân quyền giữa hai tài khoản, hủy ghép và trạng thái phiên.

### Kiểm tra trước khi gửi khách

- Chạy `node scripts/remote-smoke.mjs <origin-ban-test>` với bản web đang chạy và database dành riêng cho kiểm thử. Script dùng HTTP và phiên thật, tạo hai tài khoản QA, kiểm tra đăng nhập, ghép, chấp thuận, từ chối, dừng và thu hồi. Script không gửi lệnh tới điện thoại và không phát video.
- Trên URL HTTPS của bản test, thử lại bằng hai máy thật. Cài ứng dụng web trên điện thoại, mở lời mời trên máy đó và thử từ chối, rồi chấp thuận. Thử nhận video, mất mạng và dừng ở cả hai phía. Thử hai mạng khác nhau với TURN khi cần.
- Kiểm tra riêng điều phối AI trên thiết bị thật. Fleet dùng Gemini và kết nối thiết bị local. Bản Vercel phục vụ luồng hỗ trợ từ xa. Việc gửi thao tác từ web tới máy khách còn cần cầu nối thiết bị.
- Chỉ gửi khách dùng thử những chức năng đã vượt bài kiểm tra tương ứng. Luồng AI điều khiển máy khách qua Internet cần xác nhận riêng từ lập kế hoạch đến kết quả trên màn hình thật.

## Giới hạn hiện tại

Dashboard ADB/WDA vẫn chạy local. Nhánh web đã có tài khoản, ghép trình duyệt, danh sách thiết bị theo tài khoản và trạng thái chấp thuận. Email là tên đăng nhập tự khai, chưa xác minh và chưa có khôi phục mật khẩu. Trang người nhận cần được giữ mở. Android Observer hiện chỉ chia sẻ màn hình hạn chế qua USB. Phần truyền màn hình và thao tác trên Android/iOS qua Internet còn cần ứng dụng kết nối.

## Các thành phần cần xây

Hiện đã có bước thăm dò local ban đầu: `npm run bridge:local` chạy dịch vụ chỉ đọc trên loopback. Đặt `PHONE_BRIDGE_WEB_ORIGIN` thành origin web cụ thể trước khi chạy; endpoint `/health` chỉ báo ADB có sẵn hay không. Cầu nối này **chưa có** xác thực phiên, danh sách thiết bị, thao tác, ghép đôi hay kết nối Internet. Không dùng nó như sản phẩm điều khiển từ xa.

1. **Tài khoản và phiên đăng nhập:** nhà cung cấp xác thực, cookie HTTP-only bảo mật, khôi phục tài khoản, giới hạn thử đăng nhập; định danh người dùng ổn định và phân quyền phía server.
2. **Thiết bị và ghép đôi:** ứng dụng điện thoại tạo danh tính thiết bị, hiển thị mã ghép đôi một lần có thời hạn; máy chủ chỉ liên kết thiết bị với tài khoản sau xác nhận trên điện thoại. Danh sách cho phép đổi tên, thu hồi quyền và xem kết nối gần nhất. Không lưu mã ADB hoặc mật khẩu trong danh sách.
3. **Phiên hỗ trợ:** người điều khiển gửi yêu cầu; điện thoại hiển thị danh tính người yêu cầu, phạm vi quyền và nút chấp nhận/từ chối. Mỗi phiên có hạn, quyền riêng, nhật ký tối thiểu và nút dừng. Từ chối mặc định khi phiên hết hạn hoặc mất kết nối.
4. **Truyền hình ảnh và lệnh:** signaling được xác thực, WebRTC mã hóa cùng STUN/TURN khi cần; relay TURN cần hạn mức, thông tin đăng nhập ngắn hạn và theo dõi chi phí. Thao tác chỉ được nhận khi phiên được chấp thuận. Không cho website gọi trực tiếp ADB/WDA.
5. **Android:** ứng dụng riêng, MediaProjection với đồng ý của hệ thống cho mỗi phiên phù hợp phiên bản Android, foreground notification và dừng ngay; điều khiển cần đánh giá quyền Accessibility, chính sách phân phối và thử nghiệm trên thiết bị thật.
6. **iOS:** nghiên cứu khả năng chia sẻ màn hình có sự đồng ý bằng ReplayKit và giới hạn quyền điều khiển theo phương thức phân phối. WDA là đường thử nghiệm có điều kiện, không phải giải pháp chung cho mọi iPhone.

## Tiêu chí nghiệm thu

- Tài khoản A không xem, kết nối hoặc thu hồi thiết bị của tài khoản B.
- Mã ghép một lần hết hạn và không dùng lại; máy cầm tay có thể từ chối hoặc thu hồi.
- Không nhận ảnh hoặc thao tác trước khi người cầm máy chấp thuận; dừng ở một phía đóng phiên ở phía kia.
- Thiết bị từng ghép hiện lại sau đăng nhập; trạng thái offline không bị trình bày thành đang kết nối.
- Thử mất mạng, kết nối lại, hết hạn, nhiều phiên cạnh tranh và quyền bị từ chối; sau đó kiểm thử trên thiết bị Android thật trước khi tuyên bố hoạt động.

## Cấu hình cần cung cấp khi triển khai

- Tên miền HTTPS và nơi chạy dịch vụ web, WebSocket/signaling và cơ sở dữ liệu.
- Nhà cung cấp đăng nhập hoặc quyết định dùng email/mật khẩu với dịch vụ xác minh email.
- Dịch vụ STUN/TURN và cấu hình bảo mật tương ứng; không đưa khóa hoặc mật khẩu vào source.
- Điện thoại Android thật để kiểm thử MediaProjection, Accessibility và kết nối giữa hai mạng. iPhone thật và phương án WDA/Mac khi muốn kiểm thử nhánh iOS.
