# Phone Commander · Chuyên khảo nghiên cứu

Bản thảo 15 chương, 5 phụ lục, vector SVG và nguồn Mermaid. Báo cáo đối chiếu mã nguồn trong working tree và tài liệu nhóm, ghi riêng bằng chứng fixture, thiết bị thật và mục tiêu phát triển.

## Dựng bản in

Cài Node.js, Python và Chrome/Chromium. Từ thư mục gốc của repo, chạy:

~~~powershell
python -m pip install -r docs/seminar-monograph/tools/requirements.txt
node docs/seminar-monograph/tools/figures.mjs
node docs/seminar-monograph/tools/appendices.mjs
node scripts/build-seminar-monograph.mjs
~~~

Output HTML và PDF ở `output/pdf/`, với hậu tố `-Revised`. Bản mặc định ưu tiên phân tích trong 15 chương và chỉ in chỉ mục ngắn cho phần DDL, danh mục kiểm thử và route. Dùng `--technical` để in đầy đủ các đoạn tệp và đặc tả trong bản bằng chứng riêng. Biến `MONOGRAPH_CHROME` và `MONOGRAPH_PYTHON` cho phép chỉ định binary. Nếu dùng Python packages cài vào thư mục riêng, đặt `MONOGRAPH_PYTHON_PACKAGES`. Có thể dùng `--html-only` hoặc `--through=4` để xem bản xem trước.

Phụ lục B, C và D được dựng từ route, SQL và test hiện có. Chạy lại generator khi source đổi. Các marker SOURCE trỏ vào working tree tại lúc dựng. Bản đọc hiện tên tệp và dải dòng. Bản bằng chứng nạp nội dung tương ứng. Dữ liệu thô thực địa cần xác nhận quyền chia sẻ trước khi bổ sung.

Bản chuyên khảo 450 trang được dựng bằng `node scripts/build-seminar-monograph.mjs --seminar-450`. 75 chuyên đề nằm trong thư mục `studies/` và được in ngay trong 15 chương cùng 37 trang phân tích độ nhạy có ghi tham số giả định. Có thể thử lại bài đo hình học mô phỏng ở Chương 9 bằng `node docs/seminar-monograph/tools/geometry-experiment.mjs`, rồi dựng lại báo cáo. Cờ `--model-sheets=N` (từ 0 đến 45) thay đổi số trang phân tích độ nhạy và tổng số trang.

Trong bản chuyên khảo, các mục phân tích nối tiếp số thứ tự của chương và xuất hiện trong mục lục chung. Khi xuất PDF, trình dựng đọc điểm đến của liên kết để điền số trang, rồi kiểm lại sau lần in cuối. Trong Word, mục lục tự động lấy tiêu đề cấp 1 và cấp 2.

Bản rút gọn 300 trang được dựng bằng `node scripts/build-seminar-monograph.mjs --seminar-300`. Điểm kỹ thuật nổi bật đặt sau tóm tắt. Các mục truy vết, phép thử và nhận xét liền mạch theo từng vấn đề. Năm ảnh UAT trong `figures/ui/` được đối chiếu với `hosted-captures.json` và có ghi ngày chụp. Bản này giữ 23 phép phân tích định lượng theo giả thiết.

Dựng DOCX bằng `tools/build-word.py HTML OUTPUT.docx COVER.docx` với `python-docx`, `lxml` và Node có `sharp`. Có thể đặt `MONOGRAPH_SHARP_MODULE` trỏ đến thư mục module và `MONOGRAPH_NODE` trỏ đến Node. `COVER.docx` là bản Word của nhóm dùng để giữ bìa và phân công, hoặc một đường dẫn chưa tồn tại để tạo bìa tối giản. Mở Word và cập nhật mục lục sau khi dựng.

Tài liệu Google Docs đã được đọc làm nguồn tham chiếu. Bản bàn giao ở repo để có thể tái lập từ mã nguồn.
