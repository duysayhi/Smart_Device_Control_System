# Lược đồ SQL và quy trình migration

Tổng cộng 12 tệp SQL. Lược đồ core, remote-access, history và teach cùng nằm trong repo. Đường dẫn proposals là thiết kế đề xuất; các tệp verify, uninstall và rollback được giữ để kiểm toán vòng đời. Thứ tự dưới đây phục vụ tra cứu. Việc áp dụng migration dựa theo installer tương ứng và quyền cơ sở dữ liệu.

{{TABLE Phạm vi các lược đồ lưu trữ.}}

| Nhóm | Vai trò |
|---|---|
| app | Danh tính, session, chat, saved devices, settings và bộ nhớ |
| remote-access | Quyền phiên, pairing và signaling |
| history | Dữ liệu quan sát và lịch sử việc đã chạy |
| teach | Session dạy, hành động có cấu trúc, quyền và phiên bản |

## C.1. db/app/001_workspace_schema.sql

{{SOURCE db/app/001_workspace_schema.sql:1-99999}}

## C.2. db/history/10_install_history_schema.sql

{{SOURCE db/history/10_install_history_schema.sql:1-99999}}

## C.3. db/remote-access/001_foundation.sql

{{SOURCE db/remote-access/001_foundation.sql:1-99999}}

## C.4. db/remote-access/002_web_pairing.sql

{{SOURCE db/remote-access/002_web_pairing.sql:1-99999}}

## C.5. db/remote-access/003_screen_signaling.sql

{{SOURCE db/remote-access/003_screen_signaling.sql:1-99999}}

## C.6. db/teach/10_install_teach_schema.sql

{{SOURCE db/teach/10_install_teach_schema.sql:1-99999}}

## C.7. db/teach/11_uninstall_teach_schema.sql

{{SOURCE db/teach/11_uninstall_teach_schema.sql:1-99999}}

## C.8. db/teach/12_verify_install.sql

{{SOURCE db/teach/12_verify_install.sql:1-99999}}

## C.9. db/teach/proposals/20_admin_orphan_quarantine.sql

{{SOURCE db/teach/proposals/20_admin_orphan_quarantine.sql:1-99999}}

## C.10. db/teach/proposals/21_clearance_reauthorization.sql

{{SOURCE db/teach/proposals/21_clearance_reauthorization.sql:1-99999}}

## C.11. db/teach/proposals/22_g3_continuation_rollback.sql

{{SOURCE db/teach/proposals/22_g3_continuation_rollback.sql:1-99999}}

## C.12. db/teach/proposals/22_g3_continuation.sql

{{SOURCE db/teach/proposals/22_g3_continuation.sql:1-99999}}
