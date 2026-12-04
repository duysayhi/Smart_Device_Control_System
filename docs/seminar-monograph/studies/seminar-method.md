## Phương pháp nghiên cứu áp dụng cho chuyên khảo Seminar

### Chọn hình thức nghiên cứu theo câu hỏi

Điểm xuất phát của nghiên cứu tình huống kỹ thuật phần mềm là xem một hiện tượng trong bối cảnh của nó. Runeson và Höst [48] cung cấp hướng dẫn thiết kế, thu thập dữ liệu, phân tích và trình bày case study. Bối cảnh của Phone Commander gồm repo đang phát triển, nhiều kênh điều khiển và điều kiện quyền người dùng. Đơn vị có thể là một phiên lập kế hoạch, một lần thực thi theo lô, một phiên ghép từ xa hoặc một đường vận chuyển như WDA. Chọn đơn vị nào quyết định điều gì được tính là quan sát và điều gì chỉ là biến môi trường. Nếu đơn vị là một lô, mỗi máy không mặc nhiên là một mẫu độc lập, vì qua chung bridge hoặc provider.

Hướng Design Science Research của Peffers và cộng sự [50] giúp tổ chức báo cáo theo vấn đề, mục tiêu giải pháp, thiết kế–phát triển, trình diễn, đánh giá và truyền đạt. Trong đồ án này, lớp tạo tác là hệ thống quản lý quyền, xây kế hoạch và thực thi lệnh có cấu trúc. Trình diễn cho hội đồng có thể chỉ cần một ca mở ứng dụng và quan sát hậu điều kiện. Đánh giá rộng hơn yêu cầu đặt tiêu chí, số lần chạy, workload, ngoại lệ, mã phiên bản và đường tái lập. Thứ tự nghiên cứu cho phép quay lại sửa mô hình quan sát nếu ca kiểm cho thấy phần tử UI đã mất hiệu lực trước lúc phát lệnh. Bản sửa phải có trace với phiên bản riêng để người đọc biết đó là một vòng sau.

Một nghiên cứu mô tả giải thích vì sao một vòng thực thi dừng ở bước xác nhận dù model trả JSON hợp lệ. Một thí nghiệm kiểm soát so XML, ảnh và hợp nhất trên cùng tập tác vụ để đánh giá ảnh bổ sung bao nhiêu. Một nghiên cứu kiến trúc hỏi điều tiết permit và quyết định fallback tác động gì tới độ trễ và tính đúng hành động. Các loại thiết kế có chứng cứ khác nhau. Chuẩn thực nghiệm SIGSOFT [51] giúp người viết chọn những yêu cầu phù hợp với loại nghiên cứu, chẳng hạn cách chọn trường hợp cho case study hoặc cách đặt biến và báo giả thuyết cho controlled experiment.

{{TABLE Câu hỏi Seminar, đơn vị quan sát và phương pháp cho đề tài.}}

| Câu hỏi | Đơn vị | Phương pháp | Tiêu chí |
|---|---|---|---|
| Vì sao một tác vụ dừng khi kế hoạch đã qua schema? | Một execution và trace | Nghiên cứu tình huống | Giải thích bằng chứng trước khi dispatch |
| Ảnh giúp ground phần tử ở những UI nào? | Mục tiêu và một snapshot | Đối chứng modality | Đúng vùng và hậu điều kiện |
| Bridge có an toàn khi mất response? | Một action có thể tạo hiệu ứng | Kiểm hợp đồng và tình huống lỗi | Số lần gửi, trạng thái bất định |
| Dùng nhiều slot có làm lô nhanh hơn? | Một lô có cùng workload | Serial–parallel ghép cặp | Wall, đường găng và lỗi từng đích |
| Có thể phát hành kênh remote nào? | Phiên có consent trên thiết bị được phép | Nghiệm thu theo gate | Chấp nhận, dispatch, callback và thu hồi |

### Đọc tài liệu và rút mệnh đề có thể kiểm

Hướng dẫn của Kitchenham và Charters [49] đề xuất khai báo câu hỏi, nguồn tìm kiếm, tiêu chí chọn và trích xuất trước khi tổng hợp. Bản này là tổng quan có tiêu chí, với nguồn chọn chủ yếu là bài nghiên cứu gốc, chuẩn hoặc tài liệu dự án. Nó chưa có một protocol sàng lọc đầy đủ các cơ sở dữ liệu như một systematic literature review. Để tiếp tục mở rộng, có thể ghi truy vấn theo bốn nhóm: software engineering case study, GUI grounding, mobile orchestration và artifact evaluation. Loại bài chỉ mô tả mục tiêu marketing mà thiếu thiết lập đo. Với bài có tỉ lệ, ghi mẫu số, baseline, bộ test, modality, model, phiên bản và giới hạn bước. Nếu một bài dùng ScreenSpot chuẩn ảnh, quy tắc điểm nằm trong box không chuyển thành tỷ lệ end-to-end của Phone Commander.

Có thể tạo một thẻ trích xuất cho các luận điểm dễ bị hiểu sai. Ví dụ, AndroidWorld cho phép đo theo oracle của môi trường để tránh xem khớp một chuỗi thao tác là mục tiêu duy nhất. Đây là cơ sở lựa chọn phương pháp chấm, không cung cấp số đo cho project. Bài PFG gợi ý kiểm riêng khả năng nhận diện từ ảnh và cách model giải quyết xung đột với cây. Test của nhóm cần có cùng target ở hai thời điểm và ghi source nào mới hơn. ATAM [53] hướng nhóm tới kịch bản thuộc tính chất lượng cụ thể. Do đó một đánh đổi về fallback phải nêu yêu cầu timeout, tình trạng đã gửi, tác động cần tránh và điều kiện sử dụng đường Node. Trích dẫn paper cần xuất hiện cùng luận điểm sử dụng nó, không dùng tài liệu tham khảo như bằng chứng rằng chức năng đã được triển khai.

### Chuyển từ luồng nghiệp vụ sang một phép đo có đối chứng

Sơ đồ use case dùng để hỏi ai khởi tạo hành động và ai có quyền xác nhận. Sequence đặt mốc lúc browser phát request, host nhận, adapter trả receipt và thiết bị tạo hậu điều kiện. Sơ đồ trạng thái hữu ích khi có điều kiện lỗi, dừng hoặc chờ. Khi triển khai app, một biểu đồ “Alice chọn thiết bị rồi bấm nút” chưa chứng minh consent đã kiểm ở cùng phiên. Bảng đối chứng cần ghi trước ràng buộc: ai là operator, đích có sẵn sàng không, cấp quyền lúc nào, có bao nhiêu lần dispatch và khi nào chụp ảnh hậu kiểm. Nếu scenario có yếu tố mạng, ghi thật sự có thay đổi mạng hay chỉ thay fake server.

Wohlin và cộng sự [52] mô tả xây thí nghiệm theo các bước xác định phạm vi, thiết kế, vận hành, phân tích và diễn giải. Áp dụng vào XML/Vision, biến thay đổi có thể là kiểu quan sát, các yếu tố giữ cố định gồm app, snapshot ban đầu, model, ngôn ngữ, scope và thời lượng tối đa. Định nghĩa success gồm hệ quả đúng của tác vụ, không phải action có shape hợp lệ. Nếu thử trợ lý trên nhiều app, cần giữ tỷ trọng app hoặc phân tầng theo app. Việc đổi đồng thời model và modality chỉ cho phép nói về hiệu ứng chung của cấu hình. Thiết kế ghép cặp trên cùng task giúp đọc khác biệt mà giảm phần phân tán do độ khó câu lệnh.

### Đánh giá độ trễ và tái lập bằng hồ sơ có giới hạn

Một lần chạy thực có thể bao gồm khởi động biến động, tải cache, nạp model và kết nối thiết bị. Georges, Buytaert và Eeckhout [54] phân tích cách các điều kiện đó ảnh hưởng đánh giá hiệu năng. Tài liệu dùng bài học phương pháp: ghi warm-up, số lượt, thời gian tường và độ biến động. Trong số đo đã công bố của Phone Commander, tỉ số tổng duration chia wall là độ chồng lấp fixture. Muốn gọi là speedup cần hai điều kiện có đối chứng. Với log Samsung, các counter Appium, ADB và parse XML có thể chồng lấp. Tách counter tích lũy khỏi span quan sát và tránh cộng các nhóm một cách máy móc.

Artifact cung cấp script, repo snapshot, phiên bản phụ thuộc, dữ liệu đã che và lệnh chạy. Chính sách ACM [55] phân biệt khả năng hiện vật sẵn có với việc đánh giá hiện vật hoặc xác minh kết quả độc lập. Ở đây, bộ thảo và script có thể tái dựng. Việc tạo lại file Word/PDF không là xác minh độc lập của các kết quả thiết bị thật. Cần cung cấp điều kiện lab nếu muốn nhóm khác lặp lại. Trong các chuyên đề, bảng “oracle kỳ vọng” là kế hoạch thử. Bảng có mô hình số nêu rõ giả thiết. Kết quả hình học và test suite là dữ liệu thật do công cụ chạy trên máy làm việc, không được nâng thành “điều khiển điện thoại thực đã được chứng minh”.

### Truy vết một tuyên bố trong buổi bảo vệ

Khi thuyết trình một feature, người nói cần đi từ yêu cầu tới quyết định kiến trúc và một chứng cứ. Ví dụ với yêu cầu giảm tác động lặp, sequence phân định trước gửi, request đã có thể tới bridge và readback. Điểm neo từ Rust client tới API fallback giúp hội đồng kiểm nguyên nhân. Fixture có thể đếm rằng nhánh bất định chưa gọi Node lần hai, còn thiết bị thật cần UI sau tap. Kết luận nhỏ, có điều kiện ấy có sức thuyết phục hơn mô tả toàn hệ thống “an toàn tuyệt đối”. Cùng cách, khi nói “hỗ trợ WDA”, tách cổng, status, session, PNG, action và bằng chứng phần cứng. Khi nói “Companion”, tách ghép/chấp thuận khỏi chuỗi dispatch và ack end-to-end. Đây là cách dùng phương pháp Seminar để hiểu đúng phần mà nhóm đã xây và phần còn phải nghiệm thu.
