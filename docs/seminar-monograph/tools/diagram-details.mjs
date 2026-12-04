import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = fileURLToPath(new URL('../figures/', import.meta.url));
const escapeXml = input => String(input).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function save(name, title, height, graphic, mermaid) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 960 ' + height +
    '" font-family="Segoe UI, Arial, sans-serif"><title>' + escapeXml(title) + '</title>' +
    '<defs><marker id="arr-' + name + '" markerWidth="9" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 Z"/></marker></defs>' +
    '<rect x="1" y="1" width="958" height="' + (height - 2) + '" fill="white" stroke="#999"/>' +
    '<text x="32" y="43" font-size="28" font-weight="700">' + escapeXml(title) + '</text>' + graphic + '</svg>\n';
  fs.writeFileSync(path.join(directory, name + '.svg'), svg);
  fs.writeFileSync(path.join(directory, name + '.mmd'), mermaid.trim() + '\n');
}

function sequence(name, title, participants, messages) {
  const bottom = 157 + messages.length * 42;
  const dx = 700 / (participants.length - 1);
  const columns = participants.map((participant, index) => {
    const x = 130 + index * dx;
    return '<rect x="' + (x - 95) + '" y="62" width="190" height="46" fill="#eee" stroke="#111" rx="4"/>' +
      '<text x="' + x + '" y="91" font-size="19" text-anchor="middle">' + escapeXml(participant) + '</text>' +
      '<path d="M' + x + ' 108 V' + (bottom - 26) + '" stroke="#777" stroke-dasharray="5 4"/>';
  }).join('');
  const actions = messages.map(([from, to, label, reply], index) => {
    const x1 = 130 + from * dx;
    const x2 = 130 + to * dx;
    const y = 150 + index * 42;
    return '<path d="M' + x1 + ' ' + y + ' H' + x2 + '" stroke="#111" stroke-width="1.7" ' +
      (reply ? 'stroke-dasharray="7 4" ' : '') + 'marker-end="url(#arr-' + name + ')"/>' +
      '<text x="' + ((x1 + x2) / 2) + '" y="' + (y - 8) + '" font-size="17" text-anchor="middle">' + escapeXml(label) + '</text>';
  }).join('');
  const mermaid = 'sequenceDiagram\n' + participants.map((participant, index) => '  participant P' + index + ' as ' + participant).join('\n') +
    '\n' + messages.map(([from, to, label, reply]) => '  P' + from + (reply ? '-->>' : '->>') + 'P' + to + ': ' + label).join('\n');
  save(name, title, bottom, columns + actions, mermaid);
}

sequence('07-fleet', 'Phân phối kế hoạch tới nhiều thiết bị',
  ['API fleet', 'Executor', 'Android A', 'iPhone B'],
  [[0, 1, 'Kế hoạch có phạm vi'], [1, 2, 'ADB action'], [1, 3, 'WDA action'],
    [2, 1, 'Kết quả A', true], [3, 1, 'Kết quả B', true], [1, 0, 'Kết quả độc lập', true]]);

sequence('10-wda', 'Trình tự tương tác với phiên WDA',
  ['Giao diện', 'API local', 'WebDriverAgent', 'XCTest'],
  [[0, 1, 'Chọn cổng đã đăng ký'], [1, 2, 'Đọc status / session'], [2, 3, 'Đọc trạng thái'],
    [3, 2, 'Kích thước / ảnh', true], [2, 1, 'Payload ảnh và phiên', true],
    [0, 1, 'Tap / swipe chuẩn hóa'], [1, 2, 'Gọi endpoint phiên'], [2, 3, 'Thao tác']]);

save('09-coordinates', 'Từ điểm chuột tới tọa độ màn hình', 395,
  '<rect x="40" y="82" width="388" height="241" fill="#2f2f2f"/>' +
  '<rect x="145" y="82" width="178" height="241" fill="#eee"/>' +
  '<line x1="145" y1="82" x2="145" y2="323" stroke="#111" stroke-dasharray="5 3"/>' +
  '<circle cx="230" cy="188" r="7" fill="#111"/>' +
  '<text x="150" y="106" font-size="17">(x₀, y₀)</text><text x="245" y="195" font-size="17">(x, y)</text>' +
  '<text x="62" y="223" fill="#fff" font-size="16">Viền đen</text>' +
  '<text x="40" y="352" font-size="18">Viewport (w, h)</text>' +
  '<text x="165" y="300" font-size="18">Ảnh (sW, sH)</text>' +
  '<path d="M 446 195 H 573" stroke="#111" stroke-width="3" marker-end="url(#arr-09-coordinates)"/>' +
  '<text x="455" y="177" font-size="17">Chia theo rect</text>' +
  '<rect x="600" y="82" width="295" height="241" fill="#fafafa" stroke="#111" stroke-width="2"/>' +
  '<circle cx="740" cy="188" r="7" fill="#111"/>' +
  '<text x="616" y="107" font-size="18">(0, 0)</text><text x="757" y="197" font-size="18">(pₓ, pᵧ)</text>' +
  '<text x="837" y="306" font-size="18">(1, 1)</text>' +
  '<text x="600" y="352" font-size="18">Mặt phẳng chuẩn hóa</text>',
  'flowchart LR\n  V["Viewport (w,h)"] --> C["Rect ảnh (x₀,y₀,sW,sH)"]\n  C --> P{"Điểm nằm trong ảnh?"}\n  P -->|Có| N["(pₓ,pᵧ) ∈ [0,1]²"]\n  P -->|Không| R["Bỏ thao tác"]');

const entities = [
  ['users', 378, 63], ['sessions', 40, 163], ['passkeys', 265, 163], ['user_settings', 490, 163],
  ['saved_devices', 715, 163], ['chat_sessions', 153, 275], ['chat_turns', 378, 275], ['app_memory', 715, 275],
];
const entityNodes = entities.map(([name, x, y]) => '<rect x="' + x + '" y="' + y +
  '" width="197" height="46" rx="3" fill="#f5f5f5" stroke="#111"/><text x="' + (x + 98) + '" y="' + (y + 29) +
  '" text-anchor="middle" font-size="18" font-weight="600">' + name + '</text>').join('');
save('13-erd', 'Quan hệ trong schema app_workspace', 373,
  '<path d="M476 109 V135 H138 V163 M363 135 V163 M476 135 H588 V163 M588 135 H813 V163 M476 135 V245 H251 V275 M476 245 V275 M350 298 H378" fill="none" stroke="#282828" stroke-width="2"/>' +
  entityNodes + '<text x="33" y="351" font-size="17">Cạnh biểu diễn khóa ngoại. user_settings dùng user_id làm khóa chính; app_memory theo ứng dụng.</text>',
  'erDiagram\n  users ||--o{ sessions : owns\n  users ||--o{ passkeys : registers\n  users ||--o| user_settings : sets\n  users ||--o{ saved_devices : saves\n  users ||--o{ chat_sessions : starts\n  users ||--o{ chat_turns : owns\n  chat_sessions ||--o{ chat_turns : contains\n  app_memory {\n    text package_name\n  }');

const states = [
  ['Ghép mã', 39, 100], ['Đợi chấp thuận', 265, 100], ['Phiên hoạt động', 490, 100], ['Kết thúc', 716, 100],
  ['Từ chối / hết hạn', 490, 210],
];
const stateNodes = states.map(([name, x, y]) => '<rect x="' + x + '" y="' + y +
  '" width="195" height="54" rx="10" fill="#f5f5f5" stroke="#111" stroke-width="2"/><text x="' + (x + 98) + '" y="' + (y + 33) +
  '" text-anchor="middle" font-size="20">' + name + '</text>').join('');
save('11-companion', 'Trạng thái phiên Android Companion', 312,
  stateNodes + '<g stroke="#222" stroke-width="2" fill="none" marker-end="url(#arr-11-companion)">' +
  '<path d="M234 127 H264"/><path d="M460 127 H489"/><path d="M685 127 H715"/>' +
  '<path d="M362 154 V237 H489"/><path d="M587 154 V209"/></g>' +
  '<text x="39" y="285" font-size="17">Trạng thái chấp thuận cần được đối chiếu với token, transport và quyền accessibility.</text>',
  'stateDiagram-v2\n  state "Ghép mã" as Paired\n  state "Đợi chấp thuận" as Pending\n  state "Phiên hoạt động" as Active\n  state "Kết thúc" as Ended\n  state "Từ chối / hết hạn" as Rejected\n  [*] --> Paired\n  Paired --> Pending\n  Pending --> Active\n  Active --> Ended\n  Pending --> Rejected\n  Active --> Rejected');
