"""Captured interface evidence placed beside the related design analysis."""

from base64 import b64encode
from html import escape
import json


CAPTURES = {
    (4, 5): ('visual-review-qa', 'Xác nhận vùng thao tác trên ảnh điện thoại',
             'Ảnh milestone 2.6, 14/10/2026. Khung đỏ là vùng ứng viên trong giao diện QA; danh sách cạnh ảnh giải thích vì sao cần xác nhận. Nút xác nhận còn khóa khi chưa chọn điểm.'),
    (9, 4): ('visual-review-mobile-qa', 'Chọn điểm trên ảnh điện thoại trong giao diện QA',
             'Dấu xanh là điểm người kiểm thử đã chọn và tọa độ được hiện bên dưới. Đây là bản ghi của bước chọn điểm, trước khi xác nhận gửi thao tác.'),
    (11, 1): ('dashboard-desktop', 'Màn hình điều phối AI trên máy tính',
              'Thanh trái đổi khu làm việc. Các thẻ ở giữa báo số máy khả dụng và trạng thái AI. Hai vùng dưới dùng để chọn máy rồi nhập mục tiêu.'),
    (11, 4): ('inventory', 'Danh sách và bộ chọn thiết bị trên dashboard',
              'Cùng trang đặt Android USB, Wi-Fi và kiểm tra WDA ở các vùng riêng. Trong lượt chụp QA, kênh dữ liệu ADB được tắt nên danh sách trống và thanh báo lỗi hiển thị.'),
    (11, 5): ('dashboard-mobile', 'Điều phối AI trên khung nhìn điện thoại',
              'Khung nhìn thử rộng 430 px. Đọc thứ tự giữa vùng nhập, nút điều hướng và nơi truy cập tác vụ trên màn hình hẹp.'),
    (13, 3): ('remote-receiver', 'Trang nhận hỗ trợ trên điện thoại',
              'Người nhận đọc điều kiện, chọn nền tảng và nhập mã do người điều khiển cung cấp. Ảnh được lấy trước khi cấp quyền hoặc bắt đầu phiên.'),
    (15, 4): ('remote-operator', 'Lối vào của người điều khiển cho lượt hỗ trợ',
              'Màn hình bàn giao cho người dùng cho biết vai trò hiện tại, bước đăng nhập và đường sang trang nhận hỗ trợ. Hình được chụp trước khi tạo tài khoản hay mã ghép.'),
}

ARCHIVE_DATE = {
    'visual-review-qa': 'Ảnh lưu từ milestone 2.6, ngày 14/10/2026.',
    'visual-review-mobile-qa': 'Ảnh lưu từ milestone 2.6, ngày 14/10/2026.',
}

HOSTED_CAPTURES = {
    (10, 1): ('cloud-receiver-ios', 'Trang nhận hỗ trợ khi chọn iPhone',
              'Biểu mẫu ghi nền tảng cho bước ghép. Khả năng thao tác iPhone qua WDA phụ thuộc việc chuẩn bị thiết bị và cầu nối ở phần tiếp theo.', '/remote/phone'),
    (11, 1): ('cloud-operator', 'Trang web dành cho người điều khiển',
              'Người điều khiển đăng nhập trước khi xem danh sách và gửi yêu cầu hỗ trợ. Giao diện phân đường sang trang của người nhận.', '/remote'),
    (12, 2): ('cloud-login', 'Màn hình đăng nhập tài khoản Phone Commander',
              'Ảnh ghi giao diện khách truy cập trước khi nhập dữ liệu. Máy chủ kiểm phiên khi đọc workspace và chỉ bật đăng nhập nhanh trên máy cục bộ.', '/login'),
    (13, 3): ('cloud-receiver', 'Trang nhận hỗ trợ trên điện thoại',
              'Người nhận đọc điều kiện, chọn nền tảng và nhập mã do người điều khiển cung cấp. Hình chụp ở bước chuẩn bị, trước khi đồng ý ghép hoặc cấp quyền phiên.', '/remote/phone'),
    (15, 4): ('cloud-register', 'Biểu mẫu tạo tài khoản hỗ trợ từ xa',
              'Người dùng lần đầu có thể chuyển sang tạo tài khoản. Biểu mẫu chụp ở trạng thái trống trước khi gửi.', '/remote'),
}


def screenshot_figures(source, index, last_chapter, *, prefer_hosted=False):
    directory = source / 'figures' / 'ui'
    manifest = directory / 'hosted-captures.json'
    release = json.loads(manifest.read_text(encoding='utf-8')) if prefer_hosted and manifest.is_file() else None
    targets = HOSTED_CAPTURES if release else CAPTURES
    figures = {}
    for location, (name, title, description, *routes) in targets.items():
        if location[0] > last_chapter:
            continue
        path = directory / f'{name}.png'
        image_data = b64encode(path.read_bytes()).decode('ascii')
        anchor = f'ui-{name}'
        index.append((anchor, title))
        if release:
            url = escape(release['origin'] + routes[0], quote=True)
            date = escape(release['date'])
            source_note = f'Chụp ngày {date} trên bản chạy tại <a href="{url}">{escape(routes[0])}</a> của Phone Commander UAT.'
        else:
            source_note = escape(ARCHIVE_DATE.get(name, 'Ảnh bản desktop ngày 21/11/2026, chụp với dữ liệu hiển thị QA ngày 25/11/2026.'))
        figures[location] = (
            f'<figure class="ui-evidence" id="{anchor}">'
            f'<img src="data:image/png;base64,{image_data}" alt="{escape(title)}">'
            f'<figcaption>Ảnh giao diện. {escape(title)}. {source_note}</figcaption></figure>'
            f'<p>{escape(description)}</p>'
        )
    return figures
