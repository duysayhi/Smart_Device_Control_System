# Hduy: logic AI Command Interpreter và Workflow

## Đường chạy chính

Dashboard `UnifiedAgentPanel` nhận câu lệnh tự nhiên hoặc câu lệnh do `compileCommandWorkflow` biên dịch từ template và tham số. Nút Phân tích gửi ANALYZE tới `/api/unified-agent`. `UnifiedAgentService` kiểm tra source, capability catalog và thiết bị; Worker PREPARE gọi `prepareV2` để tạo Goal Graph. Kế hoạch gắn với source, physical device, runtime version, quyền và thời hạn. Nút Thực thi tiêu thụ reference đúng một lần. Worker chạy V2 với observer, executor và verifier hiện có.

## Phân công và điểm sở hữu

| Hạng mục Hduy | Module hiện hành | Quy tắc |
| --- | --- | --- |
| Hiểu tiếng Việt | outcome-spec, natural-phrasing, source-slots, reviewed-phrasing | Giữ nguyên giá trị nhập và source spans; mơ hồ thì hỏi/chặn |
| Sinh kế hoạch | prepared-v2, goal-compiler, outcome-proposal, primitive-decomposition | Rules trước; model đề xuất cấu trúc/ID khi cần; không tự tạo shell |
| Validate/normalize | schema Zod, validateOutcomeSpans, demo-catalog, capability-registry | Đủ mục tiêu, đúng kiểu, trong capability; không âm thầm bỏ phần không hỗ trợ |
| Quick commands/workflow tham số | lib/commands/workflow-templates.ts | Template tạo source cho chính V2; không cấp quyền thực thi |
| Skill từ demonstration | lib/skills/skill-compiler.ts, recorded-skill-compiler.ts | Tạo DRAFT có tham số và verifier; cần review và supervised replay |
| Command safety | safety-envelope, permission-decision, effect-grants | Quyền được backend xác minh trên từng hành động; model không cấp quyền |
| Adaptive planner | agent-v2, grounded-candidates-v2, compatible-choice | Quan sát UI mới, chọn candidate, resolve lại, act, verify |

Schema ActionPlan cũ và Goal Graph V2 là hai contract khác nhau. Dashboard hiện dùng V2; không chuyển Goal Graph thành ActionPlan cũ để dispatch. Không bật lại legacy entry để bổ sung chức năng.

## Hai cách sử dụng

1. Chọn lệnh nhanh/workflow: compiler xác định tạo source, không cần model để điền template. Source vẫn phải qua server catalog, device discovery và planner V2.
2. Nhập tự nhiên: planner phân tích các mục tiêu thành graph. Với khả năng hỗ trợ, model có thể ghép các primitive thành chuỗi mới hoặc chọn candidate trên UI hiện tại. Chuỗi không nhất thiết là một kịch bản cố định viết sẵn. Executor và verifier cho từng capability phải được lập trình trước.

Ví dụ `Mở YouTube và tìm "nhạc piano"`: LAUNCH → SEARCH; lúc thực thi SEARCH, runtime đọc UI, tìm control tìm kiếm, nhập và submit, xác minh kết quả. Không dùng lại tọa độ trên máy khác. Đổi query tạo kế hoạch mới; mỗi điện thoại cần binding/quan sát riêng.

## Workflow hiện có trên giao diện

Mở YouTube, mở Chrome, mở Cài đặt, đọc pin, tìm YouTube và tìm Drive. Workflow tìm kiếm nhận query 1–500 ký tự, giữ nguyên nội dung Unicode NFC, từ chối cú pháp quote/control gây nhập nhằng. UI compiler không có authority; backend vẫn kiểm tra source đầy đủ.

Ngoài template tích hợp sẵn, Dashboard hỗ trợ tạo/sửa/xóa workflow câu lệnh và lưu trong localStorage của trình duyệt. Biến `{{query}}` phải đứng riêng trong ngoặc kép; kết quả biên dịch vẫn qua API Phân tích V2 và mọi kiểm tra capability/quyền. Skill Library/Teach là luồng lưu version và replay riêng đã có trong repository. Đồng bộ workflow/group/scheduler qua database thuộc backend orchestrator; kết quả native phụ thuộc runtime/device và cần nghiệm thu thực tế.

## Chạy thực tế

Dashboard mặc định **AUTO**, có dấu vết từng quyết định model và tùy chọn ép model trong **Chẩn đoán planner**. Checklist khởi động, 9 lượt nghiệm thu, contract và giới hạn prototype: [hduy-adaptive-planner-manual.md](./hduy-adaptive-planner-manual.md). Model chọn từ manifest UI theo từng bước; executor/verifier vẫn là các capability backend đã hỗ trợ. Workflow hiện nhận tối đa 8 biến có tên đứng riêng trong ngoặc kép.

Khởi động ADB, Appium và Ollama theo README rồi chạy `npm run dev`. Trên Dashboard chọn điện thoại READY, chọn template hoặc nhập câu lệnh, Phân tích, xem đủ mục tiêu rồi Thực thi. Theo dõi trạng thái cuối và lỗi cụ thể. Với query mới, đưa lại vào ô lệnh và Phân tích lại. Kế hoạch hết hạn hoặc thiết bị đổi cũng cần phân tích lại.

Lệnh Home/Back/âm lượng trong compatibility template cũ chưa được catalog V2 cung cấp; không quảng cáo các lệnh đó là hỗ trợ trên Dashboard hiện hành. Nghiệm thu Android, accuracy model và các kịch bản demo chưa được thực hiện trong thay đổi này.
