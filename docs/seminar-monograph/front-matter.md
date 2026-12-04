# Tóm tắt

Điều khiển giao diện di động bằng lệnh tự nhiên đòi hỏi xác định ý định, những gì quan sát được, quyền của phiên và năng lực từng thiết bị. Chuyên khảo phân tích Phone Commander qua mã nguồn, kiểm thử tái lập và các báo cáo thiết bị thật. Kiến trúc gồm giao diện, API, bộ lập kế hoạch, cầu nối cục bộ và adapter thiết bị. Vòng phục hồi Android dùng cây ngữ nghĩa cùng ảnh khi cây kém thông tin. Phép đo sáu đích fixture ghi nhận thời gian tường 439 ms và tổng thời lượng từng đích 2.301 ms. Tỷ số 5,24 là chỉ báo chồng lấp thời gian. Hiệu năng trên đội điện thoại vật lý, khả năng tương thích iOS và đường phân phối lệnh của Android Companion cần nghiệm thu riêng.

**Từ khóa** · GUI agent, POMDP, đa thiết bị, Android, WebDriverAgent, BYOK.

# Abstract

This monograph studies Phone Commander through implementation evidence, reproducible test fixtures, and documented hardware trials. It examines schema-constrained planning, multimodal recovery, concurrent dispatch and authenticated local bridges. A six-target fixture recorded 439 ms elapsed time and 2,301 ms summed per-device durations. This ratio characterizes concurrency under the fixture configuration. Physical fleet performance, iOS compatibility and end-to-end Android Companion input remain distinct acceptance questions.

# Danh mục ký hiệu

| Ký hiệu | Ý nghĩa |
|---|---|
| S, A, Ω | Tập trạng thái, hành động và quan sát |
| b | Phân bố niềm tin |
| g, D | Mục tiêu và tập đích |
| T, O | Kernel chuyển trạng thái và quan sát |
| W, H | Kích thước màn hình đích |
| P, B | Số slot và ngân sách thời gian |
| T_wall, T_i | Thời gian tường và thời lượng tại đích |
| H_post | Hậu điều kiện |
| XML, WDA, SSE | Cây tuần tự hóa, WebDriverAgent và Server-Sent Events |
| BYOK, IME | Bring Your Own Key và Input Method Editor |

Phạm vi kiểm toán là working tree ngày 25/11/2026, với HEAD cơ sở 86f4d20. Đoạn mã đánh số dòng được trích khi dựng HTML. Phụ lục ghi rõ fixture, mã nguồn và báo cáo thực địa.
