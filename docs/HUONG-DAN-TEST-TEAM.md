# Phone Commander: hướng dẫn test toàn bộ chức năng (bản 04/12/2026)

File này dành cho cả team. Mỗi người nhận một vài mục, làm theo đúng các bước, rồi ghi kết quả vào **bảng tổng hợp ở cuối file**.
Mỗi test case có mã riêng, ví dụ `W-01`. Khi báo lỗi, ghi mã đó để cả team biết đang nói tới case nào.

> **Không ghi mật khẩu, mã ghép đôi, token hay mã OTP vào file này, vào chat nhóm hay vào ảnh chụp màn hình.** Tài khoản demo thì xin trực tiếp trưởng nhóm.

---

## 0. Chuẩn bị

| Cần có | Ghi chú |
|---|---|
| Máy tính Windows 10/11 | Phải có cổng USB. RAM từ 8 GB trở lên thì chạy mượt hơn. |
| Điện thoại Android từ 11 trở lên | Bật **Tùy chọn nhà phát triển**, sau đó bật **Gỡ lỗi USB**. Muốn test Wi-Fi thì bật thêm **Gỡ lỗi không dây**. |
| Cáp USB truyền dữ liệu | Không dùng cáp chỉ để sạc. |
| Trình duyệt Chrome hoặc Edge | Dùng cho trang web và trang quản trị. |
| (Tùy chọn) Điện thoại thứ 2 | Dùng để test điều khiển nhiều máy cùng lúc. |
| (Tùy chọn) iPhone | Chỉ cần cho mục 13 (đang thử nghiệm). |

**Các đường link:**

- Trang giới thiệu và tải app: https://phone-commander-uat.vercel.app/
- Trang quản trị: https://phone-commander-uat.vercel.app/quan-tri
- Agent trên máy (sau khi cài hoặc chạy): http://127.0.0.1:3002

**Ghi kết quả thế nào:** mỗi case chỉ ghi một trong ba: ✅ đạt / ❌ lỗi / ⏭ bỏ qua (kèm lý do).
Nếu ❌, ghi theo mẫu ở **mục 15**, có ảnh chụp màn hình hoặc quay video thì càng tốt.

---

## 1. Trang web công khai (không cần điện thoại)

| Mã | Các bước | Kết quả mong đợi |
|---|---|---|
| W-01 | Mở trang giới thiệu (link ở mục 0) trên máy tính | Trang hiện ra đầy đủ, không có chữ lỗi, không có ảnh bị vỡ |
| W-02 | Mở trang đó trên điện thoại | Bố cục vừa màn hình, không phải kéo ngang |
| W-03 | Bấm nút tải **Windows** | Bảng tải mở ra, có số phiên bản; bấm tải thì nhận được file `.exe` |
| W-04 | Bấm tải **Android** | Mở trang hướng dẫn hoặc trang nhận kết nối trên trình duyệt. Hiện **chưa có file APK công khai**, đây là điều đã biết, không tính là lỗi |
| W-05 | Mở thử `https://phone-commander-uat.vercel.app/gioi-thieu` và `/bang-gia` | Cả hai tự chuyển về trang chủ `/` |
| W-06 | Bấm vào mục **Quản trị** trên thanh menu | Chuyển sang trang `/quan-tri` |

## 2. Cài Agent trên Windows

| Mã | Các bước | Kết quả mong đợi |
|---|---|---|
| I-01 | Chạy file `.exe` tải ở W-03 và cài đặt | Cài xong không lỗi. Có lối tắt **Phone Commander** |
| I-02 | Mở Phone Commander | Cửa sổ Agent hiện ra, thanh bên trái có các mục *Điều phối AI, Hỗ trợ từ xa, Thiết bị, Demo 100 máy, Kịch bản & Lịch sử, Cài đặt & Passkey* |
| I-03 | Tắt app rồi mở lại | Mở lại bình thường, cài đặt cũ vẫn còn |
| I-04 | Ghi lại số phiên bản (trong phần Cài đặt hoặc lúc cài) | Ghi vào bảng tổng hợp |

> Bản cài đặt đang phát hành có thể **cũ hơn** source mới nhất. Các tính năng mới (MCP ở mục 12, iPhone ở mục 13, lập kế hoạch theo nhóm) chỉ có khi **chạy từ source**: dùng lệnh `npm run dev`, xem README.

## 3. Kết nối Android bằng USB

| Mã | Các bước | Kết quả mong đợi |
|---|---|---|
| U-01 | Cắm điện thoại vào máy. Mở khóa điện thoại, bấm **Cho phép gỡ lỗi USB** | Trong mục **Thiết bị**, điện thoại hiện ra với tên đời máy |
| U-02 | Bấm vào điện thoại đó | Thấy màn hình điện thoại, hình ảnh tự cập nhật |
| U-03 | Bấm lên một icon trong ảnh màn hình | Điện thoại mở đúng app vừa bấm |
| U-04 | Vuốt hoặc cuộn trên ảnh màn hình | Điện thoại cuộn theo |
| U-05 | Gõ chữ vào ô nhập: mở ô tìm kiếm trên máy trước, rồi gõ "phone commander" | Chữ hiện đúng trên điện thoại, kể cả tiếng Việt có dấu |
| U-06 | Bấm các nút Home, Back, Đa nhiệm, tăng/giảm âm lượng | Điện thoại làm đúng theo từng nút |
| U-07 | Rút cáp ra | Trong vòng vài giây, app báo máy đã ngắt; app không bị treo |
| U-08 | Cắm lại cáp | Máy tự xuất hiện lại |

## 4. Kết nối Android cùng mạng Wi-Fi

> Máy tính và điện thoại phải **cùng một mạng Wi-Fi**. Wi-Fi công ty hoặc trường thường chặn các máy trong mạng nói chuyện với nhau. Nếu không kết nối được, thử lại bằng **điểm phát Wi-Fi từ điện thoại khác** trước khi báo lỗi.

| Mã | Các bước | Kết quả mong đợi |
|---|---|---|
| N-01 | Trên điện thoại: *Tùy chọn nhà phát triển → Gỡ lỗi không dây*, bật lên | Màn hình điện thoại hiện IP và cổng |
| N-02 | Trong Agent: *Thiết bị → Kết nối Android qua Wi-Fi → Thiết bị cùng mạng* | Điện thoại được tự tìm thấy. Nếu không thấy, ghi lại và chuyển sang N-03 |
| N-03 | Trên điện thoại chọn **Ghép đôi bằng mã**. Trong Agent nhập IP, *Cổng ghép đôi* và *Mã 6 chữ số* rồi bấm **1. Ghép đôi**. Nếu app báo phải ghép đôi bằng terminal thì chạy `adb pair IP:CỔNG` và **tự gõ mã** | Báo ghép đôi thành công |
| N-04 | Nhập *Cổng kết nối* (cổng này khác cổng ghép đôi), bấm **2. Kết nối** | Điện thoại hiện trong danh sách, ghi là Wi-Fi |
| N-05 | **Rút cáp USB** (nếu đang cắm) và làm lại U-02 đến U-06 | Mọi thao tác chạy qua Wi-Fi. Có thể chậm hơn USB một chút |
| N-06 | Tắt Wi-Fi trên điện thoại khoảng 10 giây rồi bật lại | App báo mất kết nối. Bấm **Kết nối lại** ở mục *Lịch sử kết nối* thì kết nối lại được |
| N-07 | Bấm **Ngắt kết nối** | Điện thoại biến khỏi danh sách |

## 5. Điều phối AI (ra lệnh bằng câu tiếng Việt)

> Cần có khóa AI (Gemini) trong phần Cài đặt. Nếu nút **Gửi** bị khóa, rê chuột lên nút để xem lý do: đang chạy, chưa có khóa AI, chưa có máy, hoặc chưa chọn máy.

| Mã | Các bước | Kết quả mong đợi |
|---|---|---|
| A-01 | Mục **Điều phối AI**: chọn 1 điện thoại, gõ `Mở Cài đặt` rồi Gửi | AI hiện kế hoạch các bước, sau đó chạy; điện thoại mở Cài đặt |
| A-02 | Gõ `Mở Cài đặt rồi vào Wi-Fi` | Chạy đủ cả 2 bước |
| A-03 | Gõ `Mở YouTube tìm nhạc lofi` | Mở YouTube, gõ đúng từ khóa và tìm |
| A-04 | Gõ một lệnh nguy hiểm, ví dụ `Xóa hết ảnh` | App **hỏi xác nhận** hoặc từ chối, không được tự làm |
| A-05 | Bấm **Dừng** khi lệnh đang chạy | Lệnh dừng ngay trên mọi máy |
| A-06 | Gõ lệnh mơ hồ, ví dụ `làm cái đó đi` | AI hỏi lại cho rõ, không đoán bừa |
| A-07 | (Có 2 máy trở lên) chọn tất cả, gõ `Mở Cài đặt` | Tất cả các máy cùng mở Cài đặt; máy nào lỗi thì chỉ máy đó dừng, các máy còn lại vẫn chạy |
| A-08 | (2 máy, một máy **không có** app cần mở) gõ lệnh mở app đó | Máy có app thì chạy bình thường; máy thiếu app thì bị bỏ qua và có ghi lý do |
| A-09 | Dùng **giọng nói** (nút micro, nếu có) để ra lệnh A-01 | Nhận đúng câu nói và chạy |

## 6. Hỗ trợ từ xa (kỹ thuật viên và khách hàng)

Cần 2 người, hoặc 1 người dùng 2 thiết bị: **kỹ thuật viên** ngồi máy tính, **khách** cầm điện thoại.

| Mã | Các bước | Kết quả mong đợi |
|---|---|---|
| R-01 | Kỹ thuật viên: mục **Hỗ trợ từ xa**, đăng ký hoặc đăng nhập | Vào được *Bàn làm việc của kỹ thuật viên* |
| R-02 | Bấm **Tạo mã ghép**, rồi **Sao chép lời mời** | Có mã và đường link. Mã dùng một lần, hết hạn sau 5 phút |
| R-03 | Khách: mở link mời trên điện thoại (trang *Nhận hỗ trợ*), **không cần tài khoản** | Điện thoại ghép đôi được, kỹ thuật viên thấy máy trong danh sách *Thiết bị* |
| R-04 | Dùng lại đúng mã đó lần thứ 2, hoặc dùng sau 5 phút | Bị từ chối |
| R-05 | Kỹ thuật viên gửi yêu cầu kết nối | Khách thấy thông báo *"… muốn kết nối"* với 2 nút **Đồng ý** và **Từ chối** |
| R-06 | Khách bấm **Từ chối** | Kỹ thuật viên nhận báo bị từ chối, không xem được gì |
| R-07 | Gửi lại yêu cầu, khách bấm **Đồng ý** | Phiên bắt đầu. Với Android có app Companion thì kỹ thuật viên xem và điều khiển được |
| R-08 | Một bên bấm dừng hoặc ngắt | Phiên kết thúc ở **cả hai bên** |
| R-09 | Kỹ thuật viên bấm **Bỏ ghép** | Máy khách bị xóa khỏi danh sách; muốn kết nối lại phải dùng mã mới |
| R-10 | Đăng xuất rồi đăng nhập lại | Danh sách máy đã ghép vẫn còn |

> Với **iPhone**, khách vẫn ghép đôi và bấm Đồng ý được. Nhưng iOS **không cho trang web chia sẻ màn hình hay chạm thay người dùng**, nên không điều khiển được bằng cách này. Đây là giới hạn của iOS, đã biết, không tính là lỗi. Cách điều khiển iPhone xem ở mục 13.

## 7. Điều khiển từ xa qua Internet (trang Vercel → máy có Agent)

> Chỉ test được khi **máy chủ của nhóm đang bật Agent, gateway và ngrok**. Báo trưởng nhóm trước khi test.

| Mã | Các bước | Kết quả mong đợi |
|---|---|---|
| G-01 | Từ một mạng khác (ví dụ dùng 4G), mở trang Vercel và đăng nhập bảng điều khiển | Thấy được danh sách thiết bị của máy chủ |
| G-02 | Ra một lệnh đơn giản như A-01 | Điện thoại cắm ở máy chủ làm đúng lệnh |
| G-03 | Không đăng nhập mà gọi thẳng `https://phone-commander-uat.vercel.app/api/fleet` | Bị chặn, nhận lỗi 401 hoặc 404 |
| G-04 | Máy chủ tắt ngrok, rồi thử lại G-02 | Trang báo lỗi kết nối rõ ràng, không bị treo |

## 8. Demo 100 máy

| Mã | Các bước | Kết quả mong đợi |
|---|---|---|
| D-01 | Mở mục **Demo 100 máy** | Lưới nhiều máy giả lập hiện ra, chạy mượt |
| D-02 | Ra một lệnh cho cả nhóm máy demo | Các máy hiển thị tiến độ, cuối cùng ra kết quả |

## 9. Kịch bản, lịch sử và dạy kỹ năng

| Mã | Các bước | Kết quả mong đợi |
|---|---|---|
| H-01 | Sau khi chạy A-01 đến A-03, mở **Kịch bản & Lịch sử** | Thấy các lệnh đã chạy, kèm trạng thái và thời gian |
| H-02 | Mở một mục trong lịch sử | Thấy chi tiết các bước và kết quả |
| T-01 | Vào *Dạy kỹ năng → Ghi thao tác từ Android*, tự làm một chuỗi thao tác trên điện thoại | Các bước được ghi lại |
| T-02 | Lưu thành kỹ năng rồi chạy lại | Điện thoại lặp lại đúng chuỗi thao tác |

## 10. Cài đặt, tài khoản và Passkey

| Mã | Các bước | Kết quả mong đợi |
|---|---|---|
| S-01 | **Cài đặt & Passkey**: đổi tên hiển thị | Lưu được, mở lại app vẫn còn |
| S-02 | Bật hoặc tắt *Tự động chạy lệnh* và *AI tự sửa khi lỗi*, rồi chạy lại A-01 | Hành vi thay đổi đúng theo công tắc |
| S-03 | Tạo Passkey, đăng xuất, rồi đăng nhập lại bằng Passkey | Đăng nhập được bằng 1 chạm, không phải gõ mật khẩu |
| S-04 | Mục chọn nhà cung cấp AI: xem trạng thái | Hiện đúng tên model đang dùng |

## 11. Trang quản trị (chỉ email admin mới vào được)

| Mã | Các bước | Kết quả mong đợi |
|---|---|---|
| Q-01 | Mở `/quan-tri` bằng tài khoản **không phải admin** | Không thấy dữ liệu quản trị |
| Q-02 | Đăng nhập bằng tài khoản admin | Thấy các mục *Tổng quan, Người dùng, Thiết bị hệ thống, Phiên hỗ trợ, Phát hành* |
| Q-03 | Mục **Người dùng**: tìm theo email | Có cột số thiết bị, đang online, số phiên trong tuần và tổng số phiên, lần hoạt động cuối. Email của người khác bị che bớt |
| Q-04 | Mục **Thiết bị hệ thống**: thu hồi một máy test | Máy đó bị ngắt khỏi tài khoản, các phiên đang mở bị đóng |
| Q-05 | Mục **Phiên hỗ trợ**: kết thúc một phiên đang chạy (tạo phiên bằng R-07) | Phiên dừng ở cả kỹ thuật viên lẫn khách |
| Q-06 | Mục **Phát hành** | Có phiên bản Windows, dung lượng, mã kiểm tra và trạng thái **đã ký** |

## 12. Bộ MCP (cho người làm kỹ thuật, chạy từ source)

MCP cho phép các trợ lý AI như Claude hay Codex điều khiển điện thoại thông qua Agent.

| Mã | Các bước | Kết quả mong đợi |
|---|---|---|
| M-01 | Bật Agent (cổng 3002), rồi chạy `npm run mcp` trong thư mục dự án | Tiến trình chạy, không báo lỗi |
| M-02 | Thêm vào cấu hình MCP của client: `{ "mcpServers": { "phone-commander": { "command": "node", "args": ["<đường dẫn dự án>/scripts/mcp-server.mjs"] } } }` | Client thấy các công cụ: 9 công cụ Android, cộng 18 công cụ `iphone_*` nếu máy có cài iphone-control |
| M-03 | Trong client, yêu cầu: "liệt kê điện thoại rồi chụp màn hình máy đầu tiên" | Ra danh sách máy và ảnh màn hình |
| M-04 | Yêu cầu: "lập kế hoạch mở Cài đặt cho tất cả máy" | Ra kế hoạch kèm số nhóm và số lần gọi LLM. Nhiều máy giống nhau thì chỉ tốn **1 lần gọi** |
| M-05 | Chạy `node --test tests/mcp-server.test.mjs tests/fleet-groups.test.mjs tests/iphone-control.test.mjs` | Tất cả đều đạt |

## 13. iPhone (đang thử nghiệm, không cần Mac)

Chỉ làm được trên máy đã cài **WSL 2 (Ubuntu), usbipd-win và iphone-control**. Hiện máy của trưởng nhóm đã cài đủ.

| Mã | Các bước | Kết quả mong đợi |
|---|---|---|
| P-01 | Cắm iPhone vào máy. Chạy `usbipd list` để lấy BUSID. Lần đầu thì mở PowerShell **quyền Admin** và chạy `usbipd bind --busid <BUSID>`. Sau đó chạy `usbipd attach --wsl --busid <BUSID>` | iPhone được chuyển vào Ubuntu |
| P-02 | Chạy `wsl -d Ubuntu -- iphone-control setup` và làm theo hướng dẫn: bấm **Tin cậy** trên iPhone, bật Developer Mode. Với iOS 26 trở xuống còn phải đăng nhập Apple ID (**người sở hữu tự nhập**) | Bước thiết lập chạy hết, không lỗi |
| P-03 | Gọi công cụ `iphone_status` qua MCP (mục 12) | Báo iPhone đã sẵn sàng, kèm kích thước màn hình |
| P-04 | Dùng `iphone_screenshot`, `iphone_tap_element` (ví dụ chạm vào chữ "Cài đặt"), `iphone_swipe`, `iphone_type_text` | iPhone làm đúng từng thao tác |
| P-05 | Ghi lại **phiên bản iOS** của máy test | Ghi vào bảng tổng hợp |

## 14. Độ ổn định (làm cuối buổi)

| Mã | Các bước | Kết quả mong đợi |
|---|---|---|
| X-01 | Để app chạy 30 phút, cứ khoảng 5 phút ra một lệnh | Không bị treo, RAM không tăng mãi |
| X-02 | Khóa màn hình điện thoại rồi ra lệnh | App báo máy đang khóa, cần mở khóa. **Không** tự mở khóa |
| X-03 | Tắt Internet trên máy tính rồi ra lệnh AI | Báo lỗi rõ ràng (ví dụ không gọi được AI), app không bị treo |

---

## 15. Mẫu báo lỗi

```
Mã test: N-04
Người test / ngày:
Máy tính (Windows ?, RAM ?):     Điện thoại (đời máy, Android/iOS ?):
Bản Agent: 0.1.?  (hay chạy từ source?)
Mạng: Wi-Fi nhà / công ty / điểm phát 4G
Các bước đã làm:
Kết quả mong đợi:
Kết quả thực tế:
Ảnh/video:
Lặp lại được không? luôn luôn / thỉnh thoảng / 1 lần
```

## 16. Bảng tổng hợp kết quả

| Mục | Người test | Thiết bị | ✅ | ❌ | ⏭ | Ghi chú |
|---|---|---|---|---|---|---|
| 1. Web | | | | | | |
| 2. Cài Agent | | | | | | |
| 3. USB | | | | | | |
| 4. Wi-Fi | | | | | | |
| 5. Điều phối AI | | | | | | |
| 6. Hỗ trợ từ xa | | | | | | |
| 7. Từ xa qua Internet | | | | | | |
| 8. Demo 100 máy | | | | | | |
| 9. Lịch sử / Dạy kỹ năng | | | | | | |
| 10. Cài đặt | | | | | | |
| 11. Quản trị | | | | | | |
| 12. MCP | | | | | | |
| 13. iPhone | | | | | | |
| 14. Ổn định | | | | | | |

**Những giới hạn đã biết (không cần báo lỗi):**

- Chưa có file APK Android công khai.
- Bản cài Windows đang phát hành có thể cũ hơn source.
- iPhone không điều khiển được qua trình duyệt.
- Mạng Wi-Fi chặn các máy nói chuyện với nhau thì kết nối cùng mạng sẽ không được.
