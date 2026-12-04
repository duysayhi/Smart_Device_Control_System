# Dùng Phone Commander trên Windows

Mở **Phone-Commander-0.1.8-Setup.exe** và chọn **Hoàn tất** để mở app. Lần sau, tìm **Phone Commander** trong menu Start. Bộ cài dành cho Windows 10/11 x64 và đã có sẵn công cụ Android. Bộ cài dùng thư mục ứng dụng của tài khoản Windows hiện tại. Nếu đang nâng cấp, hãy đóng Phone Commander trước. Bản thử nghiệm EXE hiện chưa có chữ ký Authenticode.

Trong Agent trên Windows, chọn **Demo 100 máy**. Cắm một Android qua cáp dữ liệu với **Gỡ lỗi USB** đã được cho phép. Khi bộ đếm hiện **100/100**, bấm ô **USB · Máy thật** để xem ảnh màn hình trực tiếp, chạm, vuốt và dùng các phím Android. 99 ô còn lại gồm 59 Android và 40 iPhone mô phỏng, mỗi ô có khung điều khiển riêng. Các nút điều khiển nhóm áp dụng cho những ô mô phỏng. Chọn **Dừng demo** để dừng hoặc **Thoát mô phỏng** để quay lại Agent. Demo chạy offline.

## Kết nối và điều khiển Android

- **Hỗ trợ từ xa.** Trong Agent, chọn **Hỗ trợ từ xa → Thiết bị & Mã ghép → Mở Hỗ trợ từ xa**. Đăng nhập bằng tài khoản hỗ trợ trong cửa sổ mới, mở tab **Thiết bị** và tạo mã ghép cho khách. Luồng này cần Internet để Agent và app khách kết nối cùng máy chủ.

- **USB.** Trên điện thoại, bật **Tùy chọn nhà phát triển** rồi bật **Gỡ lỗi USB**. Cắm cáp truyền dữ liệu và bấm **Cho phép** khi điện thoại hỏi. Trong app, vào **Thiết bị** và làm mới danh sách.
- **Wi-Fi.** Trên Android 11 trở lên, đặt hai máy cùng mạng. Trên điện thoại, bật **Tùy chọn nhà phát triển → Gỡ lỗi không dây → Ghép đôi bằng mã**. Trong app, mở **Cài đặt → Kết nối Android qua Wi-Fi**, nhập IP, cổng ghép đôi và mã, rồi bấm **1. Ghép đôi**. Quay về màn hình **Gỡ lỗi không dây** trên điện thoại, lấy cổng kết nối, nhập cổng đó rồi bấm **2. Kết nối**.
- **Dùng chuột và bàn phím.** Mở chi tiết máy trong **Thiết bị** rồi bấm **Mở màn hình điều khiển Android**. App sẽ mở cửa sổ điều khiển trên máy tính. Đóng cửa sổ đó trước khi chạy lệnh AI trên cùng máy.
- **Dùng AI.** Trong menu **Phone Commander → Cài đặt kết nối**, nhập khóa Gemini riêng và bấm **Lưu và mở lại**. Vào **Điều phối AI**, chọn máy rồi nhập “Mở Facebook rồi vuốt lên 3 lần”. Kiểm tra kế hoạch trước khi bấm **Thực thi trên nhóm**.

**iPhone** cần người hỗ trợ thiết lập WebDriverAgent. Khi đã có kết nối WDA, vào **Cài đặt → Kết nối iPhone** để thêm cổng. Xem [hướng dẫn thiết lập iPhone](https://appium.github.io/appium-xcuitest-driver/latest/preparation/real-device-config/).

## Tạo bản phát hành

Trên Windows x64 đã cài phụ thuộc của dự án, chạy `npm.cmd run desktop:package` để tạo ZIP dùng thử và SHA-256. Chạy `npm.cmd run desktop:installer` để kiểm tra mã băm của ZIP và tạo một file Setup EXE. Cả hai bản nằm trong `dist`.

Nếu chỉ phát hành bản sửa cho bộ cài, có thể dùng lại một ZIP đã kiểm thử với `npm.cmd run desktop:installer -- --payload-version=<phiên-bản-ZIP>`. Thêm `--refresh-desktop-shell` nếu cần lấy các tệp cửa sổ Electron hiện tại, rồi kiểm thử lại cài, mở, đóng và gỡ trên Windows. Phiên bản của Setup lấy từ `desktop/package.json`.

## Microsoft Store

Mở [Microsoft Store Developer](https://storedeveloper.microsoft.com/), hoàn tất hồ sơ và giữ tên ứng dụng trong Partner Center. Trong **Product management → Product identity**, lấy `Package/Identity/Name`, `Package/Identity/Publisher` và `Package/Properties/PublisherDisplayName`.

Trên Windows PowerShell, chạy `scripts/package-msix.ps1` với các tham số `-IdentityName`, `-Publisher` và `-PublisherDisplayName` theo Partner Center. Có thể truyền đường dẫn đến MakeAppx x64 của Windows SDK bằng `-MakeAppxPath`. Gói dùng Windows 10 phiên bản 2004 trở lên và Windows 11 x64. Cờ `-LocalTest` tạo MSIX QA với định danh cục bộ.

Nộp MSIX có định danh Partner Center để Microsoft xét duyệt và ký. Sau khi mục tải đã công bố, cấu hình `WINDOWS_STORE_PRODUCT_ID` trên Vercel bằng Store ID 12 ký tự. Trang giới thiệu và đường tải Windows sẽ mở trang cài đặt Microsoft Store.
