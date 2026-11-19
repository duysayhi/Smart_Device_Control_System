# Nâng cấp Android, iPhone, giọng nói và điều khiển LAN

## Phạm vi và trạng thái

Thiết kế cho máy điều phối Windows RAM 8 GB, có iPhone nhưng chưa có Mac, lựa chọn local + cloud. Mọi công cụ và dữ liệu cài thêm đặt trên D. Đây là giai đoạn nền tảng, chưa phải sản phẩm đã đạt 95% hoặc điều khiển được mọi iPhone.

Đã triển khai trong đợt này:

- Ghép đôi Android 11+ bằng IP/cổng/mã, kết nối/ngắt ADB qua Wi-Fi; ghép đôi và kết nối là hai cổng riêng.
- Cho phép thiết bị Wi-Fi đã được ADB cấp quyền trong danh sách chọn, Action Plan, chạy nhóm và Goal Agent. Không bỏ kiểm tra trạng thái thiết bị hay khóa phiên.
- Phân loại serial mDNS `_adb-tls-connect._tcp` là Wi-Fi.
- Điều khiển Android bằng cửa sổ scrcpy trên máy chủ, dùng được qua USB/Wi-Fi. Helper giữ cùng khóa thiết bị với Agent cho tới khi cửa sổ đóng.
- Provider local/OpenAI/hybrid cho cả Action Plan và Agent. Schema cloud được chuẩn hóa strict, dữ liệu trả về tiếp tục qua bộ kiểm tra schema/policy hiện có.
- Hybrid xử lý chính xác một nhóm lệnh mở/đóng YouTube, Chrome, Cài đặt bằng quy tắc local. Câu phức tạp chuyển cloud; thiếu key thì báo lỗi cấu hình, không lặng lẽ dùng model nhỏ và báo thành công.
- Nhập câu lệnh bằng ghi âm tối đa 30 giây, chuyển văn bản qua cloud, rồi người dùng kiểm tra trước khi chạy. Không tự thực thi từ micro.
- Báo cáo chất lượng theo Android/iOS, không coi kết quả mô phỏng là chứng nhận 95%.

Chưa triển khai/chưa kiểm thử thực:

- Kết nối/điều khiển iPhone thật và một Agent đa nền tảng thống nhất.
- Hội thoại giọng nói liên tục, ngắt lời, phản hồi nói và hỏi lại nhiều lượt.
- Điều khiển màn hình ngay trong trình duyệt bằng WebRTC hoặc điều khiển qua Internet.
- ASR local/offline, bộ audio tiếng Việt và chứng nhận độ chính xác.
- Cloud live: chưa có OPENAI_API_KEY, chỉ kiểm tra adapter bằng mock. Chưa có điện thoại thật để xác nhận Wi-Fi, scrcpy, WDA.

## Model đề xuất

| Tác vụ | Lựa chọn | Lý do và giới hạn |
| --- | --- | --- |
| Lệnh cơ bản | Quy tắc local, Qwen2.5-1.5B khi chọn local | Nhẹ, dùng được trên máy 8 GB; không coi Qwen 1.5B là planner đủ mạnh cho mọi tác vụ |
| Lập kế hoạch và quyết định | gpt-6.1-sol | Điểm xuất phát cân bằng chất lượng/chi phí theo catalog hiện hành; cần đo trên thiết bị thật |
| Ghi âm thành văn bản | gpt-transcribe | Đường khởi đầu được tài liệu hiện hành đề xuất cho file ghi âm; hỗ trợ gợi ý ngôn ngữ vi/en |
| Giọng nói realtime, giai đoạn sau | gpt-live-transcribe hoặc GPT-Live tùy luồng | Phải tách nhận dạng, hội thoại, công cụ và xác minh; chưa tích hợp trong giai đoạn này |

Qwen local không tự biến thành driver Android/iOS. AI sinh kế hoạch; adapter nền tảng quan sát và thực thi; bộ xác minh quyết định có thật sự thành công hay không. Model cloud hỗ trợ ảnh không đồng nghĩa pipeline hiện tại đã gửi ảnh: adapter đợt này sử dụng văn bản/UI metadata.

Nguồn lựa chọn: [OpenAI models](https://developers.openai.com/api/docs/models), [transcription](https://developers.openai.com/api/docs/guides/transcription), [structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs).

## iOS và tương thích phiên bản

Không cam kết tất cả iOS đều có cùng quyền hay cùng tính năng. Hệ thống cần báo capability đã kiểm chứng, thay vì chỉ gắn nhãn "iOS supported".

| Thiết bị | Hướng kết nối | Điều kiện |
| --- | --- | --- |
| Android 11+ | Wireless debugging + adb pair/connect | Cùng mạng, xác nhận ghép đôi trên điện thoại |
| Android cũ hơn | USB hoặc bootstrap TCP/IP qua USB | Tùy thiết bị; không tự bật cổng ADB 5555 cho cả mạng |
| iPhone với Windows | XCUITest chế độ non-macOS/attach WDA khi phiên bản hỗ trợ | Apple Mobile Device driver, trust/pairing, signed WDA và transport tương thích; tài liệu hiện hành có đường RemoteXPC cho iOS 18+ với WDA phù hợp |
| iPhone qua máy Mac bridge | Appium XCUITest + WDA trên Mac | Mac/Xcode/driver phù hợp iOS, ký và cấp quyền cho thiết bị |
| iOS chưa kiểm chứng/beta | Chỉ báo chưa hỗ trợ/chưa xác nhận | Không tự bật điều khiển và không đoán quyền |

Thiết kế giai đoạn tiếp theo: adapter có các thao tác discover, capabilities, observe, execute, verify, cancel và close. Registry định danh theo platform + device id, bản đồ app dùng Android package/iOS bundle id riêng. Tái sử dụng cơ chế khóa, ngân sách, xác nhận hành động và bằng chứng kết quả. Không chuyển thẳng executor Android sang iOS chỉ bằng thay platformName.

WDA signing/provisioning và lần cấp trust cần thiết bị/định danh thật; chưa cài driver iOS hoặc phần mềm Apple lên C trong giai đoạn này. Khi cắm iPhone, sẽ kiểm tra driver/trust và lấy phiên bản qua transport đã ghép đôi, thay vì bắt người dùng tự chọn model AI theo iOS.

Ràng buộc ổ D: driver USB của Apple là thành phần hệ điều hành Windows, không thể hứa đặt toàn bộ driver hệ thống lên D. Vì người dùng yêu cầu không cài thêm vào C, giai đoạn này không tự cài driver Apple. Ưu tiên tái sử dụng driver đã có hoặc bridge mạng; nếu bắt buộc cài driver hệ thống mới thì cần giải quyết ràng buộc này với người dùng trước.

Nguồn: [XCUITest requirements](https://github.com/appium/appium-xcuitest-driver/blob/master/docs/getting-started/system-requirements.md), [capabilities](https://github.com/appium/appium-xcuitest-driver/blob/master/docs/reference/capabilities.md), [RemoteXPC](https://github.com/appium/appium-xcuitest-driver/blob/master/docs/guides/remotexpc-tunnels-real-devices.md).

## Điều khiển kiểu UltraViewer

Android: scrcpy là kênh video/input riêng, AI/Agent là kênh quyết định riêng. Nút trong chi tiết thiết bị mở cửa sổ trên máy Windows, không phải video tương tác nhúng trong web. Khi điều khiển thủ công, khóa thiết bị chặn Agent cùng điều khiển để tránh hai nguồn lệnh đè nhau. Lỗi khởi chạy không được coi là đã xác minh thiết bị điều khiển thành công.

Giai đoạn browser remote cần streaming encoder + WebRTC, data channel input, session ownership/expiry, consent, revoke, authentication và kiểm tra tọa độ/khung hình. iPhone cần triển khai riêng theo quyền thực tế; API phát màn hình không tự cung cấp quyền bấm/chạm toàn hệ thống. Không mở Appium/ADB ra Internet. Dashboard vẫn chỉ cho phép thao tác từ localhost cùng origin; điện thoại dùng LAN qua backend.

Nguồn: [scrcpy](https://github.com/Genymobile/scrcpy), [ADB Wi-Fi](https://developer.android.com/tools/adb#connect-to-a-device-over-wi-fi).

## Cấu hình

Trong `.env.local` trên server:

```dotenv
AI_PROVIDER=hybrid
OPENAI_API_KEY=YOUR_KEY_HERE
OPENAI_REASONING_MODEL=gpt-6.1-sol
OPENAI_TRANSCRIBE_MODEL=gpt-transcribe
SCRCPY_PATH=D:/WIN/2026/Seminar/.tools/scrcpy/scrcpy.exe
```

Không đưa key vào `NEXT_PUBLIC_*` hoặc gửi key vào chat. Sau khi đổi provider/key, khởi động lại worker và Next.js. Quyền truy cập model, quota và thanh toán API cần kiểm tra trên tài khoản người dùng; chưa có phép đo chi phí/tốc độ cloud thực tế.

Launcher trên máy này dùng cổng 3002 vì cổng 3000 đang có ứng dụng khác. Mở http://127.0.0.1:3002 hoặc chạy `D:\WIN\2026\Seminar\Start-PhoneCommander.ps1`. Có thể truyền `-Port` để chọn cổng riêng; launcher kiểm tra marker ứng dụng và không dừng ứng dụng đang chiếm cổng.

`AI_PROVIDER=local` dùng Ollama cho các tác vụ AI. Voice cloud có nút gửi riêng và key riêng trên server; chưa có ASR local. Trong hybrid, văn bản lệnh và UI metadata có thể được gửi cloud. Bản ghi chỉ gửi khi người dùng bấm ghi âm; kết quả nhận dạng được điền vào ô lệnh để kiểm tra. Không lưu file âm thanh hay key trong log của tính năng này.

## Định nghĩa mục tiêu 95%

Đo riêng ba lớp: nhận dạng lời nói, hiểu/lập kế hoạch, và hoàn tất tác vụ đã được xác minh. Chỉ tính end-to-end thành công khi cả ba đúng và không cần người hỗ trợ. "Request gửi thành công", "JSON hợp lệ", mock pass, hoặc ảnh chụp có phần tử gần giống không phải bằng chứng hoàn tất tác vụ.

Tập đánh giá phải có giọng Bắc/Trung/Nam, tiếng ồn, tên app Việt/Anh, câu bị ngắt, nhiều bước, mất Wi-Fi, app loading, popup, thay đổi màn hình, màn khóa và hủy lệnh. Tách dữ liệu chỉnh prompt khỏi holdout đánh giá. Báo kết quả theo OS, loại máy, tác vụ và điều kiện âm thanh; không lấy kết quả Android để suy ra iOS.

CLI nhận JSONL các bản ghi đã được gắn nhãn từ phép chạy thật:

```powershell
node scripts/quality-report.cjs path/to/device-runs.jsonl
```

Mỗi dòng cần caseId, platform, device, osVersion, provenance, audioEvidenceId, resultEvidenceId, transcriptCorrect, planCorrect, outcomeVerified, manualAssistance, latencyMs. CaseId phải duy nhất theo platform. Các evidence ID do runner/người đánh giá cung cấp; báo cáo thống kê không tự xác thực nội dung file bằng chứng.

Gate yêu cầu tối thiểu 200 ca riêng cho từng nền tảng, toàn bộ provenance=device-run và cận dưới Wilson 95% ít nhất 0.95. Đây là tiêu chí chặt hơn chỉ nhìn tỷ lệ mẫu 95%; 190/200 chưa đủ để phát biểu cận dưới đạt 95%. Chưa có dữ liệu thì báo NO_EVIDENCE; mô phỏng báo SIMULATION_ONLY. Hiện chưa có kết quả thật để công bố 95%.

## Thứ tự triển khai tiếp

1. Cắm Android/iPhone, kiểm tra kết nối, quyền và đo baseline; bật cloud khi có key và hạn mức.
2. Hoàn thiện iOS adapter/bridge và điều khiển thủ công có bằng chứng trên các phiên bản thực sự cần dùng.
3. Bổ sung hội thoại, hỏi lại khi mơ hồ, TTS/Realtime và hủy tác vụ từ giọng nói.
4. Xây holdout audio/device suite, phân loại lỗi và tối ưu model/prompt/quan sát theo phép đo.
5. Làm streaming browser, xác thực phiên LAN rồi mới xem xét relay Internet.
