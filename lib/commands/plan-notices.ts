/** Display metadata only. Runtime permission and effect grants remain authoritative. */
export function commandPlanNotices(capabilities: readonly { capability: string; status: string }[]): string[] {
  const notices = new Set<string>();
  for (const row of capabilities) {
    if (row.status === 'EXPERIMENTAL') notices.add('Chức năng thử nghiệm: có thể dừng nếu thiếu bằng chứng UI hoặc không xác minh được kết quả.');
    if (['SET_STATE', 'ALARM', 'TIMER', 'CAMERA'].includes(row.capability)) {
      notices.add('Kế hoạch có thao tác thay đổi trạng thái hoặc tạo dữ liệu trên điện thoại. Kiểm tra nội dung trước khi Thực thi; xác nhận bổ sung sẽ xuất hiện khi runtime yêu cầu.');
    }
    if (row.capability === 'DIAL_PREFILL') notices.add('Chỉ điền bàn phím quay số; không thực hiện cuộc gọi.');
    if (row.capability === 'VIDEO_PLAYBACK') notices.add('Chọn video thường trong phạm vi được hỗ trợ; hệ thống cần xác minh đúng video và tiến độ phát.');
  }
  return [...notices];
}
