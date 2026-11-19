# Bàn giao phần Hồng Duy — AI Command Interpreter & Workflow

Đã đối chiếu sáu sheet của bảng phân công: Tổng quan, Timeline 12 tuần, Phân công module, Giảm phụ thuộc, Chức năng theo người, Ma trận chức năng. Không có yêu cầu train/fine-tune model. Mục nâng cao là prototype đọc state/UI và chọn next action, không phải cam kết thao tác mọi ứng dụng.

## Đầu ra và tích hợp

| Yêu cầu của Hduy | Thành phần bàn giao | Tích hợp/giới hạn |
| --- | --- | --- |
| Câu tiếng Việt, structured output | `lib/commands/ai-command.ts`, `agent/source-recovery.ts`, parser/primitive planner hiện có | Entry độc lập nhận source + allowedCapabilities; nguồn ngoài grammar được ràng buộc về các span/slot gốc. Dashboard gọi qua Worker; không viết lại query/app tùy ý |
| Validator/normalizer, schema | `command-contract.ts`, GoalGraphV2Schema, OutcomeSpecV2Schema | NFC, giới hạn độ dài, enum capability, thứ tự dependency, bằng chứng, confirmation, timeout/retry metadata. Worker PREPARE trả contract đã validate; client không được gửi contract để chạy |
| Vocabulary và prompt | `ai-prompts.ts`, `primitive-decomposition.ts`, capability registry | Prompt phân biệt hiểu nguồn với chọn UI. Không model nào được tự cấp grant hoặc công nhận hoàn thành |
| Quick commands | `quick-command-templates.ts`, `workflow-templates.ts` | Template UI biên dịch ra source rồi đi qua cùng planner/capability gate |
| Workflow/biến | `workflow-templates.ts`, `WorkflowCommandPicker.tsx` | Tối đa 8 biến tên riêng, literal trong quote, không chèn instruction, một lần thay thế. Ví dụ `Mở YouTube và tìm "{{first}}" rồi tìm "{{second}}"` |
| Mock repository và target handoff | `workflow-repository.ts` | Async list/get/save/remove; compile theo workflowId/parameters; DTO ALL/GROUP/DEVICES + scheduleRef. Chthanh resolve nhóm, persist DB và lập lịch; compiler không tự dispatch |
| Mock executor độc lập | `mock-executor.ts` | Fixture success/failure/cancel, luôn gắn SIMULATED và verified=false; không dùng làm bằng chứng Android |
| Safety/warnings | Safety/permission/effect-grants hiện có + command contract/diagnostic | Request nguy hiểm bị từ chối toàn bộ; mutation phải có confirmation; timeout/unknown dispatch không replay tùy ý |
| Nhiều bước/target group | Source spans + GoalGraph dependencies + workflow dispatch DTO | Không được âm thầm bỏ mục tiêu chưa hỗ trợ; mỗi thiết bị vẫn cần PREPARE và grant riêng từ runtime |
| Latency/determinism | AUTO + nguồn có slot cố định + adaptive candidate aliases | Không gọi model cho bước singleton ở AUTO; giới hạn JSON/candidate, schema chọn ID, temperature hiện có là 0; không tuyên bố accuracy chưa đo |
| Nâng cao đọc UI | `adaptive-ui-planner.ts`, vòng agent/search | AUTO gọi model khi có nhiều ứng viên; chỉ ID từ manifest đã phát hành. Fresh reground trước dispatch; độc lập verify sau dispatch; trace model chọn khác với VERIFIED |
| Demo/accuracy | `hduy-acceptance-corpus.json` (30 ca), `CommandAcceptanceReport.tsx` | Người dùng đánh giá hiểu đúng/sai, export JSON; mẫu số là số ca đã đánh giá. Diễn giải, thực thi Android và model calls ba giai đoạn được tách riêng |

## Contract đang dùng

Dự án hiện chạy **V2 Goal Graph**, không dispatch ActionPlan v1 qua route legacy. `CommandContractSchema` version 2 là DTO bàn giao semantic tương ứng với graph, được trả trong PREPARE/plan preview và bản xuất nghiệm thu. Các action native như CLICK/SET_VALUE phải được runtime ground bằng UI đang quan sát, không được model bịa selector từ câu lệnh. `interpretAiCommand` trả READY_FOR_DEVICE_PREPARATION cũng luôn `executionAuthorized=false`; chưa phải quyền điều khiển điện thoại.

Timeout/retry trong contract là metadata bàn giao cho orchestrator. Giới hạn thực thi thật vẫn do Worker/AgentBudget và receipt/grant policy kiểm soát. Không coi metadata đó là lời hứa tự retry thao tác có tác động chưa rõ.

Entry độc lập dùng được với dependency reasoning được inject, không cần gọi ADB/Appium. Trường allowedCapabilities là vocabulary phía caller/orchestrator cung cấp; nó không vượt qua catalog runtime. UI workflow tiếp tục lưu localStorage; không giả lập việc DB/scheduler đã hoàn thành.

## Điều kiện runtime còn phụ thuộc thành viên khác

`CREATE_RECORD` vẫn bị tắt trong demo catalog. Luồng cũ cần các dấu hiệu ID/inventory trên accessibility để chứng minh bản ghi mới và persistence; những dấu hiệu đó không được bảo đảm trên Notes thật. Bật cờ không làm verifier tự hoạt động. Tduy cần cung cấp adapter form và chiến lược readback cho app Ghi chú cụ thể; Chthanh công bố capability đó khi đủ executor/verifier. Dashboard hiện hiển thị mục tiêu nhận diện được và thiếu gì khi bị chặn; không gửi phần mở app của một yêu cầu tạo ghi chú bị từ chối toàn bộ.

Tương tự, thiết bị nhiều máy, queue, nhóm, DB history, scheduler và driver iOS không phải đầu ra độc lập của Hduy. Hợp đồng/metadata cho các bên tích hợp được cung cấp ở trên; không tuyên bố những hệ thống đó đã nghiệm thu chỉ vì interpreter xuất được JSON.

## Nghiệm thu một lượt

1. Nạp lại code bằng cách dừng/rerun Worker và web; giữ các biến JAVA_HOME/ANDROID_HOME/PATH đang dùng. Giữ Ollama/Appium chạy và điện thoại ở trạng thái device.
2. Chạy corpus 30 ca hoặc checklist ngắn trong `hduy-adaptive-planner-manual.md`. Giữ AUTO cho sử dụng bình thường; chỉ đổi chẩn đoán khi cần chắc chắn quan sát model chọn UI.
3. Với tác vụ đã chạy, mở **Ghi nhận nghiệm thu / xuất báo cáo**, đánh giá kế hoạch hiểu đúng/sai, xuất JSON. Những ca bị chặn trước execution ghi theo case ID trong corpus; không tự tính là Android COMPLETED.

Chưa chạy bộ test tự động theo yêu cầu người dùng. TypeScript/lint là kiểm tra tĩnh; không thay thế nghiệm thu Qwen/điện thoại. Accuracy còn NOT_RUN cho đến khi có đánh giá thực tế, không có số liệu PASS giả.
