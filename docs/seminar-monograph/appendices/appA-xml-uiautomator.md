# Mẫu XML, JSON và nguồn gốc bằng chứng

Mẫu XML được giữ nguyên từ fixture trong lib/voice-controller/mock.ts. Một báo cáo phần cứng ghi triệu chứng không tự cung cấp cây nguồn. Các bản trích dưới đây ghi rõ ranh giới của artifact.

## A.1. Fixture native đầy đủ trong repo

~~~xml
<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><hierarchy rotation="0">
<node text="Đăng nhập" resource-id="btn_login" class="android.widget.Button" content-desc="" bounds="[100,1000][980,1160]" />
<node text="Tìm kiếm" resource-id="search" class="android.widget.EditText" content-desc="" bounds="[100,200][980,320]" /></hierarchy>
~~~

## A.2. Nguồn trống hoặc không đọc được

Ca test XML thiếu thẻ đóng là dữ liệu âm dành cho parser. Báo cáo thiết bị M5 ghi dump thành công ở tầng tiến trình nhưng nguồn XML không đọc được. Trạng thái null root node có thể khiến cả cây không tồn tại. Repo chưa cung cấp XML gốc được phép chia sẻ cho tình huống này. Trích đoạn bao gồm guard nạp XML và fallback trong recovery.

{{SOURCE lib/voice-controller/adaptive-recovery.ts:108-187}}

## A.3. IME và mInputShown

mInputShown lấy từ trạng thái hệ thống. Bộ ca test dưới đây chứng minh cách đọc true, false và UNKNOWN. Báo cáo M2b/M3b ghi nhận mInputShown=false trước bước can thiệp trên thiết bị thật. Không có cây IME vật lý đầy đủ trong nguồn đã kiểm.

{{SOURCE tests/general-agent-v2-m2b.test.cjs:42-76}}

## A.4. YouTube: phần tử quảng bá, nhãn và lớp phủ

Fixture dưới đây mô hình hóa hàng video có tín hiệu Sponsored. Nó phục vụ kiểm chọn nội dung thật, không chứa XML từ một hộp thoại quảng cáo vật lý. Tiêu chí skip thực tế và đường hồi tiếp có trong recovery. Một lần nghiệm thu quảng cáo cần timestamp, loại giao diện và hậu điều kiện phát nội dung.

{{SOURCE tests/android-executor.test.cjs:62-100}}

{{SOURCE tests/youtube-reliability.test.cjs:424-456}}

## A.5. Planner và recovery JSON

Các object trong test là dữ liệu đầu vào, giả lập đầu ra và kỳ vọng. Schema quyết định recovery là nguồn ràng buộc JSON chứ không phải lịch sử hội thoại sản xuất.

{{SOURCE tests/voice-controller/fleet-planner.test.ts:1-132}}

{{SOURCE lib/voice-controller/adaptive-recovery.ts:189-227}}

{{SOURCE lib/devices/control-schema.ts:1-160}}

### Bằng chứng đầu ra đã chuẩn hóa của planner

Ca kiểm trong tests/voice-controller/fleet-planner.test.ts cấp hai đích giả lập android_1 và ios_1. Tồn kho Android chứa com.example.library với nhãn “Thư Viện”. Stub trả bước chạm đánh số 8 và nhãn có khoảng trắng thừa. Kỳ vọng của test là đích chỉ còn android_1 và hành động sau chuẩn hóa đúng như phần tử JSON dưới đây.

~~~json
{
  "step": 2,
  "action_type": "TAP",
  "params": {"label": "Tìm sách", "exact_unique": true}
}
~~~

Fixture này kiểm đánh số lại bước, chuẩn hóa nhãn và phạm vi nền tảng. Nó chưa gửi thao tác tới điện thoại. Trong recovery, TAP_POINT dùng x_pct và y_pct thuộc khoảng 0,01–0,99. Trong API chuột, action tap dùng xPct và yPct hữu hạn trong khoảng 0–1 hoặc cặp pixel x và y tương ứng. Hai schema thuộc hai điểm vào riêng và cần test riêng ở mép.
