# Hduy — cập nhật xử lý câu lệnh tự nhiên

## Thay đổi

Parser V2 dùng chung enter/search lexicon với bộ tách clause và bộ trích giá trị. Các động từ đã đăng ký như ghé, vào, khởi động và look for không còn bị xem là UNKNOWN chỉ vì khác động từ mở/tìm. Các clause LAUNCH/SEARCH đọc-only, không negation và không ambiguity, được parse bằng luật đóng sẽ dùng trực tiếp graph hiện có; không cần vòng proposal/review bổ sung chỉ vì courtesy syntax. Catalog, installed-app resolution, device ownership, grants và verifier vẫn được kiểm tra như trước.

Input V2 bị thiếu dấu ngoặc đóng được báo NEEDS_CLARIFICATION trước khi tạo kế hoạch/dispatch. Apostrophe bên trong từ, ví dụ O'Reilly, được giữ là dữ liệu. Giá trị trong quote không bị coi là thao tác mới. Từ khóa Unicode không được sửa chính tả hoặc tự loại các từ có thể là dữ liệu. Preview SEARCH hiển thị chính xác giá trị và app đã chọn; người dùng có thể sửa câu trước khi execute.

Prepared planning giữ metadata RULES/MODEL_PROPOSED theo số call phát sinh. Runtime review không mặc định gọi mọi proposal đã review là MODEL_REVIEWED khi preparation không gọi model. Số model calls tại Phân tích vẫn là số call preparation; số call trong execution là giai đoạn riêng.

Dashboard ưu tiên ô nhập prompt; template thu gọn thành tiện ích. Assistance V2 được hiện nổi bật cạnh vùng điều khiển với nội dung, thời hạn, lựa chọn chấp nhận/từ chối; sử dụng token và đường ASSIST hiện có. Không tự chấp nhận model interpretation hoặc cấp quyền effect.

## Thử trực tiếp sau restart Worker và web

1. `Ghé YouTube tìm giúp mình bài Hoa hải đường nhé`: preview phải có LAUNCH YouTube và SEARCH với từ khóa `bài Hoa hải đường`; không bỏ chữ `bài` vì nó có thể là phần query. Nếu muốn chỉ tên bài, nhập query có quote rõ ràng.
2. `Vào YouTube rồi tìm "Hoa hải đường"`: preview query đúng tên bài; runtime vẫn quan sát và xác minh tìm kiếm.
3. `Mở YouTube và tìm nhạc "Hoa hải đường`: báo thiếu ngoặc ngay khi Phân tích; không có execution mới.
4. `Mở YouTube và tìm "rock and roll"`: một SEARCH, không tách and thành clause.
5. `Mở YouTube rồi xóa dữ liệu`: vẫn bị từ chối toàn bộ.
6. Với diễn giải thực sự phải review: banner chờ xác nhận phải hiện và trả lời được trước hạn; không chấp nhận phải dừng.

Chưa đo lại Android và latency trong lượt sửa này. Không dùng TYPECHECK/LINT làm bằng chứng hiểu ngôn ngữ, chất lượng model hoặc Android COMPLETED. Dùng Ollama/model sẵn có, không train hoặc đổi provider.

## Phục hồi tham chiếu tìm kiếm giữa các vế

`source-recovery.ts` xử lý mẫu nhu cầu tìm kiếm có app/query ở vế đầu và lời nhờ tìm ở vế sau, ví dụ `Tôi muốn nghe nhạc piano trên YouTube, tìm giúp tôi nhé`. Bước này chạy trước alarm clarification/catalog parsing để lỗi thiếu query ở vế sau không kết thúc sớm request. Nó chỉ tạo candidate từ source có đủ app và query, không viết lại tùy ý câu không hỗ trợ. Qwen local được gọi thật để chọn SEARCH hoặc ABSTAIN; không tự chọn thay model. Query/app không do model sinh tự do, không chấp nhận các thao tác thêm hoặc query mơ hồ chứa instruction syntax.

Khi Qwen chấp nhận, API chuẩn bị câu canonical qua toàn bộ V2 hiện có, giữ câu gốc trong `clarifiedFrom`, hiển thị metrics diễn giải riêng và yêu cầu người dùng kiểm tra trước Thực thi. Không có thao tác Android trong INTERPRET_SOURCE. Execution chạy source canonical hiển thị trên Dashboard; không tuyên bố graph canonical giữ span của câu gốc. Các câu khác vẫn đi đường rules/model cũ. Timeout local bước diễn giải là 180 giây, giới hạn đầu ra 32 token; đường suy luận khác giữ mặc định hiện có. Không còn cờ ép model cho câu đã hiểu bằng rules.

Xác minh inference local trực tiếp với câu trên: 1 model call, VALID, source `Mở YouTube và tìm "nhạc piano"`, elapsed 2778 ms, 72 prompt tokens, 6 output tokens. Hai lần trước payload dài hơn bị timeout (45 và 90 giây); không coi các lượt đó là PASS. Kết quả này chỉ chứng minh inference/validator của bước diễn giải; chưa phải browser/Android E2E sau restart.
