# Phone Commander trên Android

## Nhận hỗ trợ từ trình duyệt

Người nhận mở [Phone Commander](https://phone-commander-uat.vercel.app/remote/phone) trong Chrome. Để có biểu tượng ứng dụng, chọn **Cài lên màn hình chính** trên trang hoặc mở menu ⋮ của Chrome rồi chọn **Cài đặt ứng dụng**. Trang nhận mã ghép, hiển thị yêu cầu hỗ trợ và cho người nhận đồng ý, từ chối hoặc dừng phiên. Chia sẻ màn hình trên web phụ thuộc khả năng của trình duyệt. Cử chỉ điều khiển toàn hệ thống Android cần ứng dụng Android có quyền phù hợp.

## Companion Full

1. Kỹ thuật viên tạo mã ghép ở **Hỗ trợ từ xa**. Người nhận nhập mã trong Phone Commander Companion.
2. Trên Android 11 trở lên, app hướng dẫn bật dịch vụ **Phone Commander Companion** trong **Trợ năng** và thông báo phiên. Nếu đã ghép bằng bản Lite hoặc bản cũ, dùng mã mới để ghép lại.
3. Kỹ thuật viên gửi yêu cầu. Điện thoại hiển thị người yêu cầu và hỏi quyền cho phiên này. Người nhận có thể đồng ý chạm, vuốt và chọn thêm quyền cho Agent gửi ảnh sang Google Gemini.
4. Kỹ thuật viên bấm **Lấy ảnh màn hình**, bấm để chạm hoặc kéo để vuốt. Mỗi thao tác trả về một ảnh mới nếu Android cho phép chụp. Agent đề xuất một thao tác theo ảnh hiện tại, kỹ thuật viên xác nhận trước khi gửi.
5. Bấm **Dừng phiên** trong app, trong thông báo Android hoặc trên web. Màn hình khóa, quyền bị thu hồi hoặc mất kết nối làm ứng dụng dừng nhận thao tác. Phiên hết hạn sau tối đa 15 phút.

Flavor `lite` hỗ trợ ghép và quản lý phiên. Flavor `full` dùng ảnh chụp theo yêu cầu qua AccessibilityService. Ảnh gần nhất đi qua máy chủ cho kỹ thuật viên đã ghép trong phiên, và bị xóa khỏi bản ghi khi phiên kết thúc. Màn hình được Android bảo vệ có thể trả lỗi hoặc ảnh trống.

## Kiểm thử trên điện thoại

Chọn `fullDebug` để cài gói QA riêng trên điện thoại. Khi chạy web thử trên loopback cổng 3097 với cơ sở dữ liệu QA, dựng APK bằng `:app:assembleFullDebug -PpcCompanionDebugOrigin=http://127.0.0.1:3097` và dùng `adb reverse tcp:3097 tcp:3097`. Chọn Trợ năng thủ công trên thiết bị rồi kiểm tra ghép mã, từ chối, đồng ý, lấy ảnh, chạm, vuốt và dừng từ thông báo. Thử cả hai lựa chọn đồng ý phiên có và không có Agent. Bản release kết nối qua HTTPS.

## Ký và phát hành

Trong Android Studio, chọn đúng build variant trước khi tạo gói. Để ký bản release, CI hoặc môi trường build cần cung cấp `PC_KEYSTORE_PATH`, `PC_KEYSTORE_PASS`, `PC_KEY_ALIAS` và `PC_KEY_PASS`. Giữ tệp khóa và mật khẩu ngoài repository. Dùng khóa đã đăng ký của ứng dụng để giữ khả năng cập nhật các bản đã cài.

Máy chủ cần migration `004_android_control.sql` trước khi triển khai web cùng Companion 1.1.0. Agent dùng cấu hình Gemini của máy chủ.

Sau khi kiểm thử bản ký trên điện thoại thật, cấu hình `ANDROID_COMPANION_RELEASE_URL` trên Vercel và triển khai web. Biến này nhận link Google Play của `app.phonecommander.companion` hoặc APK Full trong kho phát hành Vercel Blob của dự án với tên `Phone-Commander-Android-<phiên bản>-Full.apk`. Khi chưa cấu hình, trang nhận hỗ trợ vẫn dùng luồng trình duyệt.

Với [Android Developer Console](https://android.google.com/developerconsole/developers), chọn **Limited distribution** rồi đăng ký `app.phonecommander.companion`. Dùng dấu vân tay SHA-256 của chứng thư bản ký từ `apksigner verify --print-certs`. Nếu Console cấp thử thách xác minh quyền sở hữu, đưa tệp thử thách vào đúng đường dẫn Console yêu cầu và ký một APK riêng để nộp xác minh.

Gửi lời mời đăng ký thiết bị qua Android Developer Console cho nhóm thử nghiệm. Sau khi APK đã kiểm trên điện thoại thật và link sẵn sàng, đặt thêm `ANDROID_COMPANION_LIMITED_DISTRIBUTION=1` trên Vercel. Nút tải sẽ hiện hướng dẫn dùng lời mời trước khi cài Companion.

Phát hành qua Google Play cần tài khoản nhà phát hành và AAB phù hợp mức API hiện hành. Bản có dịch vụ Trợ năng cần khai báo mục đích, minh họa luồng cấp quyền, và được Google Play xét duyệt. [Yêu cầu target API](https://support.google.com/googleplay/android-developer/answer/11926878) · [Chính sách AccessibilityService](https://support.google.com/googleplay/android-developer/answer/10964491) · [Play App Signing](https://developer.android.com/studio/publish/app-signing)
