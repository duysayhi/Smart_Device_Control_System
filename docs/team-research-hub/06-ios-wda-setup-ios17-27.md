# Hướng dẫn Kết nối & Điều khiển Chuột iPhone thật (iOS 17 – iOS 26/27)

Phone Commander hỗ trợ điều khiển **iPhone trực tiếp bằng chuột (Chạm, Vuốt, Home, Quay lại, Mở khóa, Nhập chữ)** và **điều khiển AI Fleet** thông qua chuẩn **Appium WebDriverAgent (WDA)** trên cổng cục bộ `127.0.0.1:8100`.

---

## 1. Chuẩn bị 1 lần duy nhất trên iPhone
1. Cắm iPhone vào máy tính và bấm **Tin cậy (Trust)** trên iPhone.
2. Bật **Developer Mode** (*Cài đặt → Quyền riêng tư & Bảo mật → Chế độ nhà phát triển*).
3. Ký và cài đặt **Appium WebDriverAgent** (`WebDriverAgentRunner`) lên iPhone bằng **Xcode** (trên macOS, dùng Apple ID miễn phí 7 ngày hoặc Apple Developer 1 năm).

---

## 2. Chạy hằng ngày trên Windows (iOS 17 – iOS 27 với `pymobiledevice3`)
1. Cài `pymobiledevice3` (Python 3.10+):
   ```powershell
   pip install -U pymobiledevice3
   ```
2. Mở terminal **Administrator** khởi chạy RSD tunnel (bắt buộc từ iOS 17+):
   ```powershell
   python -m pymobiledevice3 remote tunneld
   ```
3. Khởi chạy WDA đã cài sẵn trên iPhone:
   ```powershell
   python -m pymobiledevice3 developer dvt xcuitest com.facebook.WebDriverAgentRunner.xctrunner
   ```
4. Chạy cầu nối forward cổng `8100` của Phone Commander:
   ```powershell
   npm run ios:wda
   ```
5. Mở **Dashboard (`/`) → tab Thiết bị → Kết nối iPhone → nhập `8100` → bấm `+ Thêm cổng WDA` → bấm `Điều khiển chuột`**.

---

## 3. Chạy hằng ngày trên macOS (Xcode / Appium WDA)
```bash
# Chạy WDA trực tiếp lên iPhone qua Xcode
xcodebuild -project WebDriverAgent.xcodeproj -scheme WebDriverAgentRunner -destination "id=<UDID>" test
# Mở forward cổng 8100 (nếu dùng iproxy)
iproxy 8100 8100
```

---

## 4. Test nhanh KHÔNG cần iPhone thật (Mock WDA Simulator)
```powershell
npm run mock:wda
```
Sau đó vào Dashboard → **Kết nối iPhone** → thêm cổng `8100` → bấm **Điều khiển chuột** để kiểm thử toàn bộ luồng chụp màn hình, chạm, vuốt, phím cứng và nhập chữ.
