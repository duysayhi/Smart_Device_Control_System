from dataclasses import dataclass
from math import ceil, sqrt
from typing import Callable


@dataclass(frozen=True)
class Model:
    variable: str
    values: tuple[float, ...]
    formula: str
    unit: str
    evaluate: Callable[[float], float]
    assumption: str
    interpretation: str
    experiment: str

    def rows(self):
        return [(x, self.evaluate(x)) for x in self.values]


def fraction(x):
    return 100 * x


def wilson_half(n, p=.9):
    z = 1.96
    return 100 * z * sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)


P = (.60, .70, .80, .85, .90, .95, .98)
Q = (0, .10, .20, .35, .50, .75, 1)
N = (1, 2, 3, 4, 6, 8, 12)
SAMPLE = (10, 20, 37, 60, 100, 150, 250)
LAT = (25, 50, 100, 150, 250, 400, 600)
WIDTH = (240, 320, 420, 540, 650, 780, 1080)


MODELS = {
    1: [
        Model('Số đích n', N, 'P(lô cùng đạt) = pⁿ, p = 0,95', '%', lambda n: fraction(.95 ** n),
              'Từng thiết bị có xác suất hoàn thành giả định 0,95 và các outcome độc lập. Mô hình dùng để minh họa độ nhạy theo quy mô.',
              'Khi mục tiêu cần tất cả đích đạt, tỷ lệ của cả lô giảm dù tỷ lệ trên từng đích giữ nguyên. Điều đó giải thích cần in kết quả theo đích bên cạnh tổng kết toàn lô.',
              'Trong thí nghiệm thật, đo kết quả mỗi máy và kiểm sự phụ thuộc qua USB hub, ADB hoặc giới hạn provider trước khi sử dụng mô hình độc lập.'),
        Model('Tỷ lệ sẵn sàng r', P, 'P(đạt hai điều kiện) = 0,90 × r', '%', lambda r: fraction(.90*r),
              'Giả định 90% yêu cầu có đồng thuận đúng và readiness độc lập với đồng thuận trong mô hình. Không dùng công thức để xác định quyền một request.',
              'Khi transport chỉ phục vụ được một phần, nhiều ý định hợp pháp vẫn chưa thể dispatch. Ghi riêng lý do thiếu quyền và thiếu khả năng giúp triage đúng.',
              'Lập bảng chéo giữa trạng thái phiên và tình trạng kết nối. Generalization cần cặp dữ kiện thực, thay cho giả định độc lập.'),
        Model('Tỷ lệ quyết định đúng p', P, 'P(chuỗi 4 bước đúng) = p⁴', '%', lambda p: fraction(p**4),
              'Bốn bước minh họa có cùng xác suất và độc lập. Khả năng phục hồi và sự phụ thuộc qua màn hình tạm được loại để nhìn tác động bậc một.',
              'Lỗi nhỏ tại mỗi bước có thể tích lũy. Chấm target, quyết định và hậu kiểm riêng giúp phân biệt điểm yếu trước khi tăng năng lực planner.',
              'Lấy tỷ lệ theo vị trí bước và dùng split theo app. Trên dữ liệu thật có thể kiểm liệu lỗi bước đầu làm tăng xác suất lỗi ở bước sau.'),
    ],
    2: [
        Model('Cỡ mẫu n', SAMPLE, 'Nửa độ rộng khoảng Wilson, p̂ = 0,90, z = 1,96', 'điểm %', wilson_half,
              'Giữ tỷ lệ giả định 0,90 và các ca độc lập. Giá trị ở n không bội 10 là diễn giải độ nhạy liên tục, chưa phải khoảng tin cậy cho mẫu đã thu.',
              'Cùng một tỷ lệ bề mặt có mức bất định khác khi mẫu thay đổi. So số trong paper cần ghi benchmark, đơn vị, số ca và điều kiện được chấm.',
              'Nếu có lặp trên cùng máy hoặc app, dùng thiết kế phân cụm hay resample theo task/device. Khoảng Wilson đơn lẻ chỉ hợp mô hình Bernoulli độc lập.'),
        Model('Độ đúng trên ảnh r', P, 'Hợp nhất đúng giả định = r × (1 − g), g = 0,20', '%', lambda r: fraction(.8*r),
              'Giữ một phần suy giảm giả định g trong các mẫu đọc ảnh đúng; đây là mô hình minh họa đơn giản, không phải PFG được tái tạo từ paper.',
              'Khi kênh hợp nhất làm bỏ qua ảnh, tăng chiến lược grounding đơn lẻ chỉ cải thiện một phần. Cần xác định ảnh/XML mâu thuẫn, thời gian và oracle đúng.',
              'Tạo một tập chỉ ảnh, một tập có cây, rồi tập hai nguồn có cùng oracle đích. Báo kích thước mẫu đúng ảnh nhưng sai ở hợp nhất, kèm tiêu chí xung đột.'),
        Model('Tỷ lệ ca ngắn q', Q, 'P(đạt hỗn hợp) = 0,90q + 0,55(1−q)', '%', lambda q: fraction(.55+.35*q),
              'Hai nhóm tác vụ có tỷ lệ giả định 90% và 55%, khác kiểu đầu vào và độ dài. Chỉ thay thành phần mẫu.',
              'Tỷ lệ gộp tăng khi mẫu chứa nhiều tác vụ ngắn. Tổng quan nghiên cứu nên ghi phân phối app và loại nhiệm vụ, không chấm hai benchmark chỉ qua số chung.',
              'Tách bảng kết quả theo nhóm nhiệm vụ và cung cấp macro-average bên cạnh micro-average nếu thích hợp.'),
    ],
    3: [
        Model('Độ trễ driver d', LAT, 'T = 80 + 160 + 210 + d', 'ms', lambda d: 450+d,
              'Giả định lần lượt có 80 ms API, 160 ms quan sát, 210 ms model. Đường gửi đang tính tuần tự, không có phần chồng thời gian.',
              'Độ trễ driver cộng tuyến tính trong hình thức này. Các tác vụ có observation và kế hoạch lặp có thể có phần chung lớn hơn phép mô hình một bước.',
              'Phân instrument thời gian ở API, model, observation và driver; kiểm khoảng chồng nhau trước khi dùng công thức tổng.'),
        Model('Tỷ lệ yêu cầu AI q', Q, 'E[T] = 100 + q × 440', 'ms', lambda q: 100+440*q,
              'Điều khiển trực tiếp giả định 100 ms; AI thêm quan sát và kế hoạch theo 440 ms. Không có số đo latency thật trong biểu thức.',
              'Khi lưu lượng AI tăng, thời gian gộp có thể tăng dù không tầng nào xấu đi. Cần đo phân tầng theo đường click và mục tiêu ngôn ngữ.',
              'Dùng cùng action ở điều kiện trực tiếp và điều kiện AI, ghi bytes ảnh và thời điểm request, rồi báo P50 theo từng nhóm.'),
        Model('Số phụ thuộc n', N, 'P(sẵn sàng toàn đường) = 0,98ⁿ', '%', lambda n: fraction(.98**n),
              'Giả định mọi thành phần độc lập, cùng readiness 0,98. Thực tế host, mạng và DB có thể tạo lỗi chung.',
              'Đường dài thêm phụ thuộc có thêm quyền và khả năng lỗi. Graceful degradation bán phần hữu ích khi một nhánh độc lập không hoạt động.',
              'Tiêm từng trạng thái nghỉ của một component fixture và kiểm ma trận UI, API, bridge và oracle. Ghi rõ phản hồi health nào được xem.'),
    ],
    4: [
        Model('Tỷ lệ cây có nhãn q', Q, 'P(đối chiếu hợp lệ) = 0,60 + 0,32q', '%', lambda q: fraction(.60+.32*q),
              'Đặt tỷ lệ giả định 0,60 trong nhóm thiếu nhãn và 0,92 trong nhóm có nhãn, vẫn giữ những yếu tố khác.',
              'Khác biệt hỗn hợp bề mặt native/WebView làm metric thay đổi ngay cả khi logic normalize giữ nguyên. Cần ghi tỷ trọng nhóm trong mỗi bộ kiểm.',
              'Biến thiên cùng kho fixture với số ca nhãn clear, duplicate, disabled và thiếu cây. Hậu kiểm đúng vùng theo nhãn gốc.'),
        Model('Số ứng viên k', N, 'P(đoán trúng ngẫu nhiên) = 1/k', '%', lambda k: 100/k,
              'Giả định k ứng viên không phân biệt và đúng một đích. Công thức là baseline ngẫu nhiên, không mô tả lựa chọn của planner.',
              'Chọn bừa theo thứ tự có thể khiến một bản demo trông đúng. Câu hỏi làm rõ thay đổi thông tin có thể bổ sung định danh và giảm mơ hồ.',
              'Thêm label duplicate, đổi thứ tự tree và sự hiện diện disabled. Kiểm mode exact không tự bấm khi không có duy nhất một đích.'),
        Model('Số lần đọc XML n', N, 'T quan sát = 180n + 30', 'ms', lambda n: 180*n+30,
              'Dùng 180 ms mỗi lần đọc như giả thiết đơn giản, 30 ms cho xử lý cuối. Không thay số đo XML thật ở Chương 14.',
              'Thử đọc lại có chi phí tích lũy, nhất là khi null root node lặp. Xác định lúc đổi modality hay dừng giúp giữ deadline.',
              'Đánh dấu lỗi đầu tiên và nguyên nhân trước retry. Đo số lần cây phục hồi sau lần đọc thêm, tách chuyển cảnh và lỗi transport.'),
    ],
    5: [
        Model('Tỷ lệ lượt cần Vision q', Q, 'E[T] = 250 + 700q', 'ms', lambda q: 250+700*q,
              'Một bước text giả định 250 ms và Vision bổ sung 700 ms trong các lượt dùng ảnh. Không tính transport chung và chi phí provider theo token.',
              'Chi phí kỳ vọng tăng theo tỷ lệ gửi ảnh. Triage theo tree quality có ích nếu những lượt bỏ Vision vẫn giữ accuracy và không làm tăng recovery lặp.',
              'So ba chế độ XML, ảnh và hợp nhất trên cùng app, ghi thời gian, số lần gửi ảnh, bytes và outcome đã hậu kiểm.'),
        Model('Thời lượng trung vị lượt d', (300, 700, 1200, 2500, 4000, 8000, 14000), 'Số lượt khả thi ≤ min(14, ⌊120000/d⌋)', 'lượt', lambda d: min(14, int(120000/d)),
              'Đặt d bằng nhau cho mọi lượt. Giá trị 14 và 120.000 ms là mặc định trong source, nhưng vòng thật kiểm budget ở đầu lượt và I/O có thể kéo dài.',
              'Khi quan sát hoặc provider quá chậm, ràng buộc thời gian chiếm ưu thế. Giảm số lượt vô ích có thể quan trọng hơn nâng trần loop.',
              'Log time per turn và thời gian còn lại trước từng I/O. Thiết kế deadline còn lại nếu muốn luôn dừng trong budget nghiêm ngặt.'),
        Model('Bề rộng sau resize w', WIDTH, 'Tỷ lệ số pixel = (w/1080)² × 100', '%', lambda w: 100*(w/1080)**2,
              'Ảnh gốc rộng 1080 px và mọi tỷ lệ giữ aspect ratio. Đây là tỷ lệ diện tích pixel, khác số byte JPEG và image-token billing.',
              'Khi thu nhỏ chiều rộng, số pixel giảm theo bình phương. Icon nhỏ giảm kích thước tuyến tính; cần đo riêng accuracy trên nút nhỏ.',
              'Dùng cùng ảnh gốc và vùng oracle, so 540 px với vài bề rộng khác, ghi bytes, latency, kết quả point-in-box và hậu kiểm.'),
    ],
    6: [
        Model('Xác suất provider chính a', P, 'P(có response) = a + (1−a) × 0,70', '%', lambda a: fraction(a+(1-a)*.7),
              'Provider phụ có xác suất giả định 0,70 và độc lập khi provider chính hỏng. Cùng sự cố mạng có thể làm giả định độc lập sai.',
              'Fallback tăng cơ hội có response. Kết quả trả về vẫn cần schema và quyền nghiệp vụ. Chi phí thêm một request và thay provider phải ghi riêng.',
              'Mô phỏng lỗi có kiểm soát, log số lần provider được gọi, schema hợp lệ và thời lượng. Giữ ngữ cảnh đủ mới lúc fallback.'),
        Model('Tỷ lệ request có ảnh q', Q, 'Chi phí quy ước = 100 × [(1−q) + 3q]', 'đơn vị', lambda q: 100*(1+2*q),
              'Giả sử có 100 requests, mỗi text request chi phí 1 đơn vị và vision request 3. Đây là gói giá trị quy ước để đánh đổi, không phải giá provider.',
              'Nếu người dùng gửi nhiều ảnh, lựa chọn model và chiến lược crop ảnh có ảnh hưởng đáng kể. Theo dõi ngân sách chính xác từ toán phí và usage thực.',
              'Lưu request counts và bytes, gắn với provider/model đúng snapshot; tránh ghi ảnh có thông tin cá nhân vào log.'),
        Model('Số cấu hình workspace n', N, 'Số cặp có thể cần kiểm tách scope = n(n−1)/2', 'cặp', lambda n: n*(n-1)/2,
              'Xem n workspace riêng và mọi cặp đều có khả năng cần kiểm nạp cấu hình chéo. Đây là số cặp tổ hợp cho thiết kế test.',
              'Kiểm UI không trả khóa thô và kiểm config cách ly user là hai bài toán khác. Kiểm scope theo mẫu ranh giới giúp giảm chi phí khi n tăng.',
              'Chọn cặp cùng provider và khác provider, đổi key trước và trong turn, đảm bảo operation không đổi quyền của phiên còn lại.'),
    ],
    7: [
        Model('Số đích đồng thời k', N, 'Speedup mô hình Amdahl = 1/[0,15+0,85/k]', 'lần', lambda k: 1/(.15+.85/k),
              'Giả định 15% công việc tuần tự. Đây là số mô hình, không dùng làm speedup thiết bị thật.',
              'Thêm k cho phần song song giảm dần lợi ích nếu chuẩn bị, hợp nhất hoặc hàng đợi vẫn giữ một phần tuần tự.',
              'So serial và parallel cùng workload, ghi setup, model phase, per-device time và queue. Đo phần chung bằng trace độc lập.'),
        Model('Số slot k', N, 'T_min ≥ max(438, 2301/k)', 'ms', lambda k: max(438,2301/k),
              'Dùng dữ liệu per-device của lượt fixture được ghi trước: sum 2.301 ms, máy chậm nhất 438 ms. Cận giả định runtime không đổi khi thay slot.',
              'Cận dùng tổng công việc và đường găng, không dự đoán hình dạng lịch thật. Cận ở slot lớn bị chi phối bởi máy chậm nhất.',
              'Chạy cùng suite theo nhiều slot thực sự để đo hàng chờ và contention; đây là kết quả suy ra từ log fixture, không là tốc độ sáu máy thật.'),
        Model('Xác suất đích sẵn sàng p', P, 'E[máy sẵn sàng] = 6p', 'máy', lambda p: 6*p,
              'Sáu máy giả định cùng có readiness p. Kỳ vọng tuyến tính không đòi các máy độc lập, còn xác suất cả lô đạt sẽ khác.',
              'Gộp outcome chỉ bằng success/fail của cả lô làm mất thông tin đích sẵn sàng. Thống kê expected count không nói rõ máy nào sẽ bị lỗi.',
              'Báo số kết quả verified, không ready và bất định. Kiểm thêm correlated failure khi ADB server hoặc Wi-Fi mất chung.'),
    ],
    8: [
        Model('Slot permit k', N, 'T_lô = 120 × ⌈12/k⌉', 'ms', lambda k: 120*ceil(12/k),
              '12 tác vụ giả định bằng nhau, mỗi tác vụ 120 ms, cùng tới một lúc, pool không có overhead. Các mức là ví dụ để nghĩ về backpressure.',
              'Tăng slot làm giảm bậc chờ, nhưng sau một điểm số wave giữ nguyên. Trong hệ thống thật, tranh tài nguyên làm duration có thể tăng.',
              'Đo queue, thực thi ADB và endpoint loại read/control. Xác minh số process thực thay đổi sau cập nhật permit.'),
        Model('Tỷ lệ timeout sau gửi q', Q, 'Số lần ở trạng thái bất định = 100q', 'yêu cầu', lambda q: 100*q,
              'Mẫu giả định 100 yêu cầu, q là phần timeout có thể đã gửi. Đây là mô hình đếm, không dự đoán tỷ lệ timeout thực.',
              'Một nhãn timeout không đủ quyết định retry. Quy tắc phân loại receipt giúp giới hạn phạm vi phải đọc lại trạng thái ở các yêu cầu bất định.',
              'Sử dụng fake bridge cho before-send và after-send, kiểm số lần dispatch thay vì chỉ assertion HTTP.'),
        Model('Độ trễ ADB mỗi thao tác d', LAT, 'Cận lý tưởng throughput = 4 × 1000/d', 'lệnh/s', lambda d: 4000/d,
              'Giả định bốn permit, mỗi tác vụ chiếm toàn slot d ms và overhead bằng không. Đây là cận mô hình cho trạng thái tải ổn định, không phải kết quả bench.',
              'Một thao tác ảnh chiếm slot lâu làm giảm throughput chung. Kết quả thật phụ thuộc phân phối duration và shared bottleneck.',
              'Đo riêng screenshot và control dưới workload trộn, ghi P50/P95 nếu đủ mẫu và đối chiếu state khi queue đầy.'),
    ],
    9: [
        Model('Chiều rộng khung B', (240, 280, 320, 360, 420, 600, 800), 'Diện tích ngang hữu ích = 100 × min(B, 225)/B', '%', lambda b: 100*min(b,225)/b,
              'Khung cao 400 CSS px, ảnh 1080×1920. Nếu giới hạn theo chiều cao, bề rộng ảnh là 225 CSS px; khi khung hẹp hơn, ảnh chiếm đủ ngang.',
              'Khi khung rộng hơn 225, viền ngang tăng và cần loại sự kiện nằm ngoài ảnh. Mô hình phản ánh trục ngang, không phải diện tích cả khung.',
              'Kiểm helper contain với lưới điểm trái/phải, đỉnh/đáy và natural size đúng. Test ảnh ngang đổi thành bù theo dọc.'),
        Model('Bề rộng thiết bị W', WIDTH, 'Sai số lượng tử hóa tỷ lệ ≤ 50/(W−1)', 'điểm %', lambda w: 50/(w-1),
              'Tọa độ chuẩn hóa q được ánh xạ bằng round(q(W−1)). Sai số làm tròn tối đa 0,5 pixel, không tính resize, orientation và stale frame.',
              'Tỷ lệ sai số lượng tử giảm khi tăng độ phân giải. Sai số từ ảnh cũ hoặc sai hệ tọa độ có thể lớn hơn nhiều.',
              'Đối chiếu pixel trong unit với tâm và biên, sau đó đo một thao tác trên ảnh thật bằng screenshot revision.'),
        Model('Độ rộng viền mỗi bên b', (0, 10, 25, 45, 65, 90, 110), 'Tỷ lệ ngang bị loại = 100 × 2b/420', '%', lambda b: 200*b/420,
              'Khung giả định 420 px với hai viền có b px. Mô hình giả định click phân bố đều trên trục ngang để minh họa phần ngoài ảnh.',
              'Nếu client nhận toàn khung như ảnh thì các điểm viền lại tạo action. Sửa object-contain triệt tiêu nhóm input không có điểm ánh xạ.',
              'Tạo counter driver khi click ở hai biên. Đo trước và sau chỉnh helper, dùng hình ảnh fixture để tránh tác động ngoài lab.'),
    ],
    10: [
        Model('Số mốc sẵn sàng n', N, 'P(kênh hoàn chỉnh) = 0,95ⁿ', '%', lambda n: fraction(.95**n),
              'Mô hình các mốc cùng xác suất giả định và độc lập. Các mốc WDA thật (ký, tunnel, session, ảnh, thao tác) có tương quan.',
              'Một status 200 chỉ chứng minh một checkpoint. Nếu thêm provisioning và postcondition, xác suất end-to-end phải tính tất cả mốc.',
              'Khi test iPhone thật, ghi checkpoint fail đầu và re-run setup. Không suy tỷ lệ này từ PNG fixture.'),
        Model('Tỷ lệ thiết lập lại session q', Q, 'T đầu tiên = 0,10 + 0,85q', 'giây', lambda q: .1+.85*q,
              'Giả định nhận status 0,10 giây và dựng tester session thêm 0,85 giây nếu cache không dùng được.',
              'Reuse session giảm time-to-first-action. Ghép sai authority hoặc tester đổi ở cùng port phải được ưu tiên làm lại.',
              'Đo port local với tab còn sống, tester restart và loopback fixture. Meter before-action không cần gửi input vào app thật.'),
        Model('Tỷ lệ ghép thành công p', P, 'P(đủ điều kiện ban đầu) = 0,80 × p', '%', lambda p: 80*p,
              'Giả định consent hợp lệ 80% sau ghép, không áp dụng để suy delivery và gesture callback của Companion.',
              'Nâng tỷ lệ pairing không tự cải thiện khả năng thao tác khi owner chưa chấp nhận hoặc APK không được cấp quyền.',
              'Thử pair/respond/end trước, sau đó đo callback gesture chỉ khi transport delivery nối đủ. Ghi outcome hai mốc riêng.'),
    ],
    11: [
        Model('Kích thước chunk b', (1, 2, 4, 8, 16, 32, 64), 'Số mảnh = ⌈240/b⌉', 'chunk', lambda b: ceil(240/b),
              'Dữ liệu SSE giả định 240 byte được chia đều theo b. Mạng thật không hứa kích thước đều; đây là mô hình để dựng set phân đoạn.',
              'Một message có thể chứa trong nhiều chunk. Khi b nhỏ, xử lý buffer quan trọng hơn số callback mạng.',
              'Thử UTF-8 và delimiter ở mọi vị trí cắt, đối chiếu thứ tự event theo từng thiết bị và terminal.'),
        Model('Cửa sổ gộp render w', (0, 10, 25, 50, 100, 150, 200), 'Độ trễ bổ sung trung bình giả định = w/2', 'ms', lambda w: w/2,
              'Giả định event tới đều và batch flush ở cuối mỗi cửa sổ cố định. Đây là độ trễ gộp render, không là network latency.',
              'Gộp update có thể giúp dashboard nhiều thẻ bớt render. Nếu gộp quá lâu, người hỗ trợ thấy state stale. Terminal và revoke cần ưu tiên.',
              'Đo frame rate, thời gian đến UI và alert cuối ở hai cách batch, giữ cùng event trace.'),
        Model('Số thiết bị n', N, 'Event mẫu = n × (5 progress + 1 terminal)', 'event', lambda n: 6*n,
              'Mỗi đích giả định phát năm progress và một terminal. Không dự đoán số frame thực của route.',
              'Số event tuyến tính với số đích và có thể dồn cùng lúc. Gộp state theo target giúp giữ đúng kết quả phân tán.',
              'Cấp trace đảo thứ tự hợp lệ, thêm mất frame trước terminal, kiểm UI không tự replay khi nối lại.'),
    ],
    12: [
        Model('Số server instance n', N, 'P(cùng instance) = 1/n', '%', lambda n: 100/n,
              'Giả định cấp và verify challenge chọn ngẫu nhiên độc lập, load đều, không sticky session và không chia map. Không là tỉ lệ lỗi thực.',
              'Khi challenge lưu theo process, deployment có nhiều instance cần kiểm khả năng verify đến instance khác. Thêm state chia sẻ cần atomic consume và TTL.',
              'Dùng lab hai instance kiểm quyền, tắt/bật chia store được phép, giữ nonce giả và đo kết quả verify theo cấu hình.'),
        Model('Thời gian của lượt verify d', (0, 25, 50, 100, 140, 179, 195), 'Khoảng TTL còn lại = max(0, 180−d)', 'giây', lambda d: max(0,180-d),
              'Challenge TTL 180 giây từ code; d là giá trị minh họa. Còn TTL chưa đủ chứng minh đúng relying party và một lần sử dụng.',
              'Người dùng và authenticator có thể chậm. Đến hết hạn nên xin challenge mới và giữ lý do từ chối, tránh dùng lại state cũ.',
              'Dùng clock fixture kiểm trước/sau TTL, từ sai origin, double-use và khác actor. Không sử dụng credential người dùng thật.'),
        Model('Số phiên cấp m mỗi phút', (1, 5, 10, 20, 50, 75, 100), 'Mức active tối đa mô hình = 3m', 'challenge', lambda m: 3*m,
              'Giả định challenge giữ đúng ba phút, cấp đều và chưa consume sớm. Đây là cận minh họa cho cửa sổ dữ liệu.',
              'Một map không dọn hết hạn có thể có tuổi lâu hơn công thức mô hình. Cần kiểm cơ chế cleanup và replay trong chính bản thực thi.',
              'Đo occupancy cache theo tuổi challenge bằng môi trường test. Giữ số lượng active, consumed, expired và bị từ chối.'),
    ],
    13: [
        Model('Số đích n', N, 'Số cặp actor–đích cho 2 vai trò = 2n', 'cặp', lambda n: 2*n,
              'Hai vai trò: người hỗ trợ đã xác thực và chủ thiết bị. Mỗi cặp cần outcome riêng. Chưa nhân thêm loại action và trạng thái phiên.',
              'Ma trận quyền tăng ngay cả khi UI vẫn chỉ có hai vai trò. Các trục consent, expired và revoke nên có case độc lập.',
              'Đặt các ID giả trong test, chấm số action được phép và driver counter. Không tái sử dụng key hoặc máy ngoài lab.'),
        Model('Số phiên dùng ảnh n', N, 'Ảnh giữ theo chính sách 3 tấm mỗi phiên = 3n', 'ảnh', lambda n: 3*n,
              'Ba ảnh mỗi phiên là giả thiết về retention tối thiểu của một runbook, không nói repo đang lưu ba ảnh.',
              'Ngay cả retention nhỏ theo từng phiên cũng tăng volume khi có nhiều sessions. Dấu trạng thái, hash và label đã che có thể đủ thay ảnh ở các ca đơn giản.',
              'Phân loại ảnh cần cho oracle và ảnh chỉ để debug. Thiết lập TTL và redaction; người review kiểm artifact trước xuất.'),
        Model('Tỷ lệ action sau thu hồi q', Q, 'Số ca phải chặn trong 100 biến thể = 100q', 'ca', lambda q: 100*q,
              'Dùng một tập ga lập lịch với q ca đến sau revoke. Đây là số ca thiết kế, không phải tỷ lệ gửi sai quyền thực.',
              'Thêm các ca đến muộn giúp kiểm ràng buộc start, end và consumer gần thời điểm dispatch. Đếm riêng accept nhầm và deny đúng.',
              'Lặp timestamp trước/trùng/sau deadline trên fixture, nhìn driver counter gắn execution ID và flag authorization.'),
    ],
    14: [
        Model('Số đích hoàn tất đợt giả lập n', N, 'Chồng lấp mô hình = n × 383,5/439', 'lần', lambda n: n*383.5/439,
              '383,5 ms là 2.301 ms chia sáu từ lượt fixture cũ. Giữ wall 439 ms là giả định minh họa tuyến tính, chưa extrapolate được tải mới.',
              'Tỷ số tại n=6 gần 5,24. Mô hình cho thấy điều kiện giữ wall sẽ hỏng khi queue và tài nguyên chung tăng.',
              'Đo lại lô khác số máy trong cùng lab, báo wall và per-device thay cho dùng công thức để dự đoán performance.'),
        Model('Tỷ phần RPC nguồn q', Q, 'Thời gian tích lũy trên 20.804,61 ms = 20.804,61q', 'ms', lambda q: 20804.61*q,
              'Tổng trên là counter Appium từ báo cáo Samsung; q là hệ số giả định khi phân tích tỷ trọng. Các counter có thể chồng nhau với ADB, không cộng vào wall.',
              'Giá trị khoảng 39% tương ứng nguồn khoảng 8.194 ms trong log cũ. Đổi tỷ phần không chứng minh CAS latency ứng dụng giảm tuyến tính.',
              'Gắn span/nesting cho capture và RPC. Thử thay nhịp đọc tree rồi đo thời gian tường và oracle còn đạt.'),
        Model('Cỡ mẫu n', SAMPLE, 'Nửa độ rộng Wilson khi p̂=0,80', 'điểm %', lambda n: wilson_half(n,.8),
              'Giả định các thử nghiệm Bernoulli độc lập và tỉ lệ 0,80. Khác với pass rate của test:voice và kết quả thiết bị thật.',
              'Mẫu 10–20 cho khoảng rộng. Kết quả fixture 37 PASS và một Skip chỉ mô tả suite chạy, không có tính độc lập để gọi khoảng đo người dùng thật.',
              'Khi thử trên nhiều app/máy, thiết kế phân cụm trước và nêu các ca không hợp lệ. Nếu không đủ n, báo các ca và dữ liệu gốc.'),
    ],
    15: [
        Model('Tác vụ trong mỗi nhóm n', SAMPLE, 'Tổng điều kiện của XML/ảnh/hợp nhất = 3n', 'lượt', lambda n: 3*n,
              'Ba điều kiện cho cùng n tác vụ đã khởi tạo. Chưa tính lặp seed, nền tảng, warm-up và lượt bị chặn.',
              'Giữ oracle và task chung giữa ba chế độ giảm hiệu ứng tích trữ chênh lệch tập nhiệm vụ. Khối lượng tăng kéo theo kế hoạch dữ liệu.',
              'Chốt seed, clip thời gian, cách xử lý model thiếu Vision và artifact permission trước khi chạy ablation.'),
        Model('Số profile thiết bị n', N, 'Bộ ca tối thiểu minh họa = 6n', 'ca', lambda n: 6*n,
              'Sáu ca cho mỗi profile giả định: ghép, ảnh, thao tác, mất kết nối, thu hồi và nối lại. Đây là lập kế hoạch, không tuyên bố đã kiểm.',
              'Tăng số profile làm coverage tốt hơn nhưng phải dự trù signing, quyền và nhân lực. Nên ưu tiên các profile thực tế khách sẽ dùng.',
              'Ghi model/OS/transport, mỗi ca kèm oracle và bằng chứng. Cổng phát hành cần phân biệt thất bại gói cài và thất bại driver.'),
        Model('Số lượt test mỗi tuần n', (5, 10, 15, 20, 25, 30, 40), 'Tổng lượt thiết kế bốn tuần = 4n', 'lượt', lambda n: 4*n,
              'Giả định kế hoạch pilot dài bốn tuần và số lượt const mỗi tuần. Các lượt cố định không đồng nghĩa người dùng độc lập.',
              'Năng lực theo tuần giúp phân bổ việc review, xử lý lỗi và kiểm lại scope. 25 lượt mỗi tuần tạo 100 lượt dự kiến.',
              'Mọi lượt phải giữ consent, log không nhạy cảm và cơ chế dừng. Ghi thiếu thiết bị hoặc lỗi provisioning theo trạng thái.'
        ),
    ],
}

# Each sheet is a separate sensitivity question, not a result of a hardware run.
