## Kiểm tra giao diện và quyền truy cập trên Vercel

Ngày 25/11/2026, phép kiểm trên tên miền Phone Commander UAT ghi nhận HTTP 200 tại trang người điều khiển, trang nhận hỗ trợ, trang đăng nhập và API trạng thái phiên hỗ trợ. Yêu cầu đọc workspace khi chưa đăng nhập nhận HTTP 401. Phản hồi trạng thái tài khoản của phiên khách cho biết chế độ đăng nhập nhanh cục bộ đã tắt. Các điều kiện này xác nhận cửa vào web và phân quyền ở bước trước khi sử dụng. [Phone Commander UAT](https://phone-commander-uat.vercel.app/remote)

Ảnh chụp web ghi lại các trạng thái trước khi nhập thông tin đăng nhập hoặc mã ghép. Trên trang nhận hỗ trợ, việc chọn Android hay iPhone mới xác định nền tảng của thiết bị cho bước ghép tiếp theo. Ca nghiệm thu nhận ảnh và gửi thao tác cần thiết bị do người tham gia cấp quyền, cầu nối tương thích và một hậu điều kiện quan sát được trên máy đích.

API tài khoản trả `dbEngine=pglite` trong lần kiểm. Độ bền của dữ liệu workspace khi phiên chạy được tạo lại trên Vercel cần được kiểm thử riêng.
