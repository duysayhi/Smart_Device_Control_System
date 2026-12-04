# Danh mục và đặc tả route REST/SSE

Danh mục đối chiếu 33 tệp route. Cột method dựa trên export tĩnh. Trạng thái là các HTTP status literal hiện diện trong tệp. Trạng thái giao qua helper, middleware, service hoặc nhánh mạng xem tại định nghĩa tương ứng. Schema và response được cung cấp theo thân handler đánh số dòng, cùng bảng tra cứu bên dưới.

{{TABLE Bảng tra cứu REST và SSE trong App Router.}}

| Đường dẫn | Method | HTTP status literal | Vai trò |
|---|---|---|---|
| `/api/agent/assistance` | POST | 400, 403 | Tương tác trợ giúp từ người dùng trong một lần chạy agent. |
| `/api/agent/diagnostics` | POST | 400, 404, 409, 422 | Dữ liệu chẩn đoán khả năng chạy tác tử. |
| `/api/agent` | POST | 400, 403, 503 | Điểm vào điều phối tác tử; route đọc intent và cấu hình phiên. |
| `/api/agent/runtime` | GET, POST | 400, 403, 410, 503 | Điều khiển hoặc quan sát runtime của tác tử. |
| `/api/ai/provider` | GET, POST | 400, 401, 403, 502 | Đọc metadata đã che khóa và lưu hoặc đặt lại BYOK. |
| `/api/ai/status` | GET | 403, 503 | Kiểm tra năng lực provider qua cấu hình server. |
| `/api/auth` | GET, POST | 400, 401, 404, 500 | Xác thực, cookie phiên và các ceremony passkey. |
| `/api/commands/interpret` | POST | 400, 403, 422, 500, 502, 503 | Giải nghĩa lệnh; đầu ra phải tuân hợp đồng cấu trúc. |
| `/api/devices/[serial]/control` | POST | 400, 403, 409, 502, 504 | Tap, swipe, text và key có schema; hỗ trợ Rust hoặc Node theo lỗi. |
| `/api/devices/[serial]/remote` | POST | 400, 403, 409 | Bắt đầu hoặc kiểm trạng thái phiên xem thiết bị theo serial. |
| `/api/devices/[serial]/screenshot` | GET | 400, 404, 409, 503 | Ảnh màn hình thiết bị được chọn. |
| `/api/devices` | GET | 503 | Kiểm kê thiết bị khả dụng theo driver. |
| `/api/devices/wireless` | GET, POST | 400, 403, 409, 413, 415, 429, 502, 503 | Ghép Android wireless và quản lý endpoint hợp lệ. |
| `/api/executions` | POST | 400, 403, 404, 409, 503 | Truy vấn hoặc quản lý kết quả thực thi từ UI. |
| `/api/fleet` | GET, POST | 400, 403, 409, 413, 422, 429, 500, 503, 504 | Tạo và thực thi plan, quản lý WDA trong kiểm kê fleet. |
| `/api/fleet/stream` | POST | 400, 403, 409 | Tiến độ thực thi qua text/event-stream. |
| `/api/history` | GET | Theo handler | Truy cập dữ liệu lịch sử theo hợp đồng route. |
| `/api/ios/[port]/control` | POST | 400, 403, 404, 502 | Thao tác typed qua phiên WDA trên loopback. |
| `/api/ios/[port]/screenshot` | GET | 200, 400, 403, 404, 502, 503 | Đọc ảnh PNG qua WDA sử dụng port hợp lệ. |
| `/api/owner-auth` | GET, POST | Theo handler | Xác thực hoặc quản lý chế độ owner cục bộ. |
| `/api/remote-access` | GET, POST | 503 | Ghép thiết bị và quản lý quyền điều khiển theo phiên. |
| `/api/skills/[id]/versions/[version]/replay` | POST | Theo handler | Request replay của phiên bản skill đã xác định. |
| `/api/skills/[id]/versions/[version]` | GET | Theo handler | Truy vấn hoặc thay đổi trạng thái của phiên bản skill. |
| `/api/skills/replay/[leaseId]` | POST | Theo handler | Giải quyết một replay lease đã được định danh. |
| `/api/skills/replay` | GET | Theo handler | Danh sách hoặc tạo phiên replay có kiểm soát. |
| `/api/skills` | GET | Theo handler | Liệt kê hoặc thao tác các skill theo hợp đồng kỹ năng. |
| `/api/teach-recorder/[id]/[operation]` | GET, POST | Theo handler | Thao tác trên recorder theo id và operation. |
| `/api/teach-recorder` | GET, POST | Theo handler | Bắt đầu hoặc truy vấn trạng thái bản ghi quá trình dạy thao tác. |
| `/api/teach-sessions/[id]/[operation]` | POST | Theo handler | Thao tác trong phiên dạy được chọn. |
| `/api/teach-sessions` | GET, POST | Theo handler | Quản lý phiên dạy thao tác có định danh. |
| `/api/unified-agent` | GET, POST | 400, 403, 503 | Route tích hợp agent và policy tại API. |
| `/api/voice/transcribe` | POST | 400, 403, 413, 415, 422, 429, 502, 503 | Chuyển audio gửi lên thành văn bản khi provider khả dụng. |
| `/api/workspace` | GET, POST | 400, 500 | Đọc, ghi dữ liệu workspace gắn với phiên xác thực. |

## B.1. /api/agent/assistance

Tương tác trợ giúp từ người dùng trong một lần chạy agent.

**Method** · POST  
**Biến schema parse** · `Input`  
**Trạng thái HTTP literal tại route** · 400, 403

{{SOURCE app/api/agent/assistance/route.ts:1-99999}}

## B.2. /api/agent/diagnostics

Dữ liệu chẩn đoán khả năng chạy tác tử.

**Method** · POST  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · 400, 404, 409, 422

{{SOURCE app/api/agent/diagnostics/route.ts:1-99999}}

## B.3. /api/agent

Điểm vào điều phối tác tử; route đọc intent và cấu hình phiên.

**Method** · POST  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · 400, 403, 503

{{SOURCE app/api/agent/route.ts:1-99999}}

## B.4. /api/agent/runtime

Điều khiển hoặc quan sát runtime của tác tử.

**Method** · GET, POST  
**Biến schema parse** · `EvidenceQuery`, `RuntimeCommand`  
**Trạng thái HTTP literal tại route** · 400, 403, 410, 503

{{SOURCE app/api/agent/runtime/route.ts:1-99999}}

## B.5. /api/ai/provider

Đọc metadata đã che khóa và lưu hoặc đặt lại BYOK.

**Method** · GET, POST  
**Biến schema parse** · `saveSchema`  
**Trạng thái HTTP literal tại route** · 400, 401, 403, 502

{{SOURCE app/api/ai/provider/route.ts:1-99999}}

## B.6. /api/ai/status

Kiểm tra năng lực provider qua cấu hình server.

**Method** · GET  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · 403, 503

{{SOURCE app/api/ai/status/route.ts:1-99999}}

## B.7. /api/auth

Xác thực, cookie phiên và các ceremony passkey.

**Method** · GET, POST  
**Biến schema parse** · `bodySchema`  
**Trạng thái HTTP literal tại route** · 400, 401, 404, 500

{{SOURCE app/api/auth/route.ts:1-99999}}

## B.8. /api/commands/interpret

Giải nghĩa lệnh; đầu ra phải tuân hợp đồng cấu trúc.

**Method** · POST  
**Biến schema parse** · `RequestSchema`, `OllamaResponseSchema`, `ActionPlanSchema`  
**Trạng thái HTTP literal tại route** · 400, 403, 422, 500, 502, 503

{{SOURCE app/api/commands/interpret/route.ts:1-99999}}

## B.9. /api/devices/[serial]/control

Tap, swipe, text và key có schema; hỗ trợ Rust hoặc Node theo lỗi.

**Method** · POST  
**Biến schema parse** · `controlActionSchema`  
**Trạng thái HTTP literal tại route** · 400, 403, 409, 502, 504

{{SOURCE app/api/devices/[serial]/control/route.ts:1-99999}}

## B.10. /api/devices/[serial]/remote

Bắt đầu hoặc kiểm trạng thái phiên xem thiết bị theo serial.

**Method** · POST  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · 400, 403, 409

{{SOURCE app/api/devices/[serial]/remote/route.ts:1-99999}}

## B.11. /api/devices/[serial]/screenshot

Ảnh màn hình thiết bị được chọn.

**Method** · GET  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · 400, 404, 409, 503

{{SOURCE app/api/devices/[serial]/screenshot/route.ts:1-99999}}

## B.12. /api/devices

Kiểm kê thiết bị khả dụng theo driver.

**Method** · GET  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · 503

{{SOURCE app/api/devices/route.ts:1-99999}}

## B.13. /api/devices/wireless

Ghép Android wireless và quản lý endpoint hợp lệ.

**Method** · GET, POST  
**Biến schema parse** · `WirelessRequest`, `WirelessCommand`  
**Trạng thái HTTP literal tại route** · 400, 403, 409, 413, 415, 429, 502, 503

{{SOURCE app/api/devices/wireless/route.ts:1-99999}}

## B.14. /api/executions

Truy vấn hoặc quản lý kết quả thực thi từ UI.

**Method** · POST  
**Biến schema parse** · `ExecutionRequestSchema`  
**Trạng thái HTTP literal tại route** · 400, 403, 404, 409, 503

{{SOURCE app/api/executions/route.ts:1-99999}}

## B.15. /api/fleet

Tạo và thực thi plan, quản lý WDA trong kiểm kê fleet.

**Method** · GET, POST  
**Biến schema parse** · `requestSchema`  
**Trạng thái HTTP literal tại route** · 400, 403, 409, 413, 422, 429, 500, 503, 504

{{SOURCE app/api/fleet/route.ts:1-99999}}

## B.16. /api/fleet/stream

Tiến độ thực thi qua text/event-stream.

**Method** · POST  
**Biến schema parse** · `bodySchema`  
**Trạng thái HTTP literal tại route** · 400, 403, 409

{{SOURCE app/api/fleet/stream/route.ts:1-99999}}

## B.17. /api/history

Truy cập dữ liệu lịch sử theo hợp đồng route.

**Method** · GET  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · Xem kiểu phản hồi theo nhánh

{{SOURCE app/api/history/route.ts:1-99999}}

## B.18. /api/ios/[port]/control

Thao tác typed qua phiên WDA trên loopback.

**Method** · POST  
**Biến schema parse** · `controlActionSchema`  
**Trạng thái HTTP literal tại route** · 400, 403, 404, 502

{{SOURCE app/api/ios/[port]/control/route.ts:1-99999}}

## B.19. /api/ios/[port]/screenshot

Đọc ảnh PNG qua WDA sử dụng port hợp lệ.

**Method** · GET  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · 200, 400, 403, 404, 502, 503

{{SOURCE app/api/ios/[port]/screenshot/route.ts:1-99999}}

## B.20. /api/owner-auth

Xác thực hoặc quản lý chế độ owner cục bộ.

**Method** · GET, POST  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · Xem kiểu phản hồi theo nhánh

{{SOURCE app/api/owner-auth/route.ts:1-99999}}

## B.21. /api/remote-access

Ghép thiết bị và quản lý quyền điều khiển theo phiên.

**Method** · GET, POST  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · 503

{{SOURCE app/api/remote-access/route.ts:1-99999}}

## B.22. /api/skills/[id]/versions/[version]/replay

Request replay của phiên bản skill đã xác định.

**Method** · POST  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · Xem kiểu phản hồi theo nhánh

{{SOURCE app/api/skills/[id]/versions/[version]/replay/route.ts:1-99999}}

## B.23. /api/skills/[id]/versions/[version]

Truy vấn hoặc thay đổi trạng thái của phiên bản skill.

**Method** · GET  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · Xem kiểu phản hồi theo nhánh

{{SOURCE app/api/skills/[id]/versions/[version]/route.ts:1-99999}}

## B.24. /api/skills/replay/[leaseId]

Giải quyết một replay lease đã được định danh.

**Method** · POST  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · Xem kiểu phản hồi theo nhánh

{{SOURCE app/api/skills/replay/[leaseId]/route.ts:1-99999}}

## B.25. /api/skills/replay

Danh sách hoặc tạo phiên replay có kiểm soát.

**Method** · GET  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · Xem kiểu phản hồi theo nhánh

{{SOURCE app/api/skills/replay/route.ts:1-99999}}

## B.26. /api/skills

Liệt kê hoặc thao tác các skill theo hợp đồng kỹ năng.

**Method** · GET  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · Xem kiểu phản hồi theo nhánh

{{SOURCE app/api/skills/route.ts:1-99999}}

## B.27. /api/teach-recorder/[id]/[operation]

Thao tác trên recorder theo id và operation.

**Method** · GET, POST  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · Xem kiểu phản hồi theo nhánh

{{SOURCE app/api/teach-recorder/[id]/[operation]/route.ts:1-99999}}

## B.28. /api/teach-recorder

Bắt đầu hoặc truy vấn trạng thái bản ghi quá trình dạy thao tác.

**Method** · GET, POST  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · Xem kiểu phản hồi theo nhánh

{{SOURCE app/api/teach-recorder/route.ts:1-99999}}

## B.29. /api/teach-sessions/[id]/[operation]

Thao tác trong phiên dạy được chọn.

**Method** · POST  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · Xem kiểu phản hồi theo nhánh

{{SOURCE app/api/teach-sessions/[id]/[operation]/route.ts:1-99999}}

## B.30. /api/teach-sessions

Quản lý phiên dạy thao tác có định danh.

**Method** · GET, POST  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · Xem kiểu phản hồi theo nhánh

{{SOURCE app/api/teach-sessions/route.ts:1-99999}}

## B.31. /api/unified-agent

Route tích hợp agent và policy tại API.

**Method** · GET, POST  
**Biến schema parse** · `UnifiedCommand`  
**Trạng thái HTTP literal tại route** · 400, 403, 503

{{SOURCE app/api/unified-agent/route.ts:1-99999}}

## B.32. /api/voice/transcribe

Chuyển audio gửi lên thành văn bản khi provider khả dụng.

**Method** · POST  
**Biến schema parse** · Kiểm trong helper hoặc thân route  
**Trạng thái HTTP literal tại route** · 400, 403, 413, 415, 422, 429, 502, 503

{{SOURCE app/api/voice/transcribe/route.ts:1-99999}}

## B.33. /api/workspace

Đọc, ghi dữ liệu workspace gắn với phiên xác thực.

**Method** · GET, POST  
**Biến schema parse** · `postSchema`  
**Trạng thái HTTP literal tại route** · 400, 500

{{SOURCE app/api/workspace/route.ts:1-99999}}
