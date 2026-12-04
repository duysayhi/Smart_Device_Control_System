import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const output = path.join(root, 'docs', 'seminar-monograph', 'appendices');
fs.mkdirSync(output, { recursive: true });

function list(dir, match = () => true) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true })
    .flatMap(entry => {
      const relative = path.posix.join(dir, entry.name);
      return entry.isDirectory() ? list(relative, match) : match(relative) ? [relative] : [];
    })
    .sort((a, b) => a.localeCompare(b, 'en'));
}

const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, '');
const write = (name, lines) => fs.writeFileSync(path.join(output, name), lines.join('\n') + '\n');
const cell = value => String(value).replaceAll('|', '\\|').replaceAll('\n', ' ');
const code = value => '\x60' + value + '\x60';
const source = (file, start = 1, end = 99999) => '{{SOURCE ' + file + ':' + start + '-' + end + '}}';

const mock = read('lib/voice-controller/mock.ts').match(/export const MOCK_UI_XML = \x60([\s\S]*?)\x60;/)?.[1];
if (!mock) throw new Error('MOCK_UI_XML not found');
const xml = [
  '# Mẫu XML, JSON và nguồn gốc bằng chứng',
  '',
  'Mẫu XML được giữ nguyên từ fixture trong lib/voice-controller/mock.ts. Một báo cáo phần cứng ghi triệu chứng không tự cung cấp cây nguồn. Các bản trích dưới đây ghi rõ ranh giới của artifact.',
  '',
  '## A.1. Fixture native đầy đủ trong repo',
  '',
  '~~~xml', mock, '~~~',
  '',
  '## A.2. Nguồn trống hoặc không đọc được',
  '',
  'Ca test XML thiếu thẻ đóng là dữ liệu âm dành cho parser. Báo cáo thiết bị M5 ghi dump thành công ở tầng tiến trình nhưng nguồn XML không đọc được. Trạng thái null root node có thể khiến cả cây không tồn tại. Repo chưa cung cấp XML gốc được phép chia sẻ cho tình huống này. Trích đoạn bao gồm guard nạp XML và fallback trong recovery.',
  '',
  source('lib/voice-controller/adaptive-recovery.ts', 108, 187),
  '',
  '## A.3. IME và mInputShown',
  '',
  'mInputShown lấy từ trạng thái hệ thống. Bộ ca test dưới đây chứng minh cách đọc true, false và UNKNOWN. Báo cáo M2b/M3b ghi nhận mInputShown=false trước bước can thiệp trên thiết bị thật. Không có cây IME vật lý đầy đủ trong nguồn đã kiểm.',
  '',
  source('tests/general-agent-v2-m2b.test.cjs', 42, 76),
  '',
  '## A.4. YouTube: phần tử quảng bá, nhãn và lớp phủ',
  '',
  'Fixture dưới đây mô hình hóa hàng video có tín hiệu Sponsored. Nó phục vụ kiểm chọn nội dung thật, không chứa XML từ một hộp thoại quảng cáo vật lý. Tiêu chí skip thực tế và đường hồi tiếp có trong recovery. Một lần nghiệm thu quảng cáo cần timestamp, loại giao diện và hậu điều kiện phát nội dung.',
  '',
  source('tests/android-executor.test.cjs', 62, 100),
  '',
  source('tests/youtube-reliability.test.cjs', 424, 456),
  '',
  '## A.5. Planner và recovery JSON',
  '',
  'Các object trong test là dữ liệu đầu vào, giả lập đầu ra và kỳ vọng. Schema quyết định recovery là nguồn ràng buộc JSON chứ không phải lịch sử hội thoại sản xuất.',
  '',
  source('tests/voice-controller/fleet-planner.test.ts', 1, 132),
  '',
  source('lib/voice-controller/adaptive-recovery.ts', 189, 227),
  '',
  source('lib/devices/control-schema.ts', 1, 160),
];

const verbs = /^(GET|POST|PATCH|PUT|DELETE|OPTIONS|HEAD)$/;
const descriptions = new Map([
  ['agent', 'Điểm vào điều phối tác tử; route đọc intent và cấu hình phiên.'],
  ['agent/assistance', 'Tương tác trợ giúp từ người dùng trong một lần chạy agent.'],
  ['agent/diagnostics', 'Dữ liệu chẩn đoán khả năng chạy tác tử.'],
  ['agent/runtime', 'Điều khiển hoặc quan sát runtime của tác tử.'],
  ['ai/provider', 'Đọc metadata đã che khóa và lưu hoặc đặt lại BYOK.'],
  ['ai/status', 'Kiểm tra năng lực provider qua cấu hình server.'],
  ['auth', 'Xác thực, cookie phiên và các ceremony passkey.'],
  ['commands/interpret', 'Giải nghĩa lệnh; đầu ra phải tuân hợp đồng cấu trúc.'],
  ['devices', 'Kiểm kê thiết bị khả dụng theo driver.'],
  ['devices/[serial]/control', 'Tap, swipe, text và key có schema; hỗ trợ Rust hoặc Node theo lỗi.'],
  ['devices/[serial]/remote', 'Bắt đầu hoặc kiểm trạng thái phiên xem thiết bị theo serial.'],
  ['devices/[serial]/screenshot', 'Ảnh màn hình thiết bị được chọn.'],
  ['devices/wireless', 'Ghép Android wireless và quản lý endpoint hợp lệ.'],
  ['executions', 'Truy vấn hoặc quản lý kết quả thực thi từ UI.'],
  ['fleet', 'Tạo và thực thi plan, quản lý WDA trong kiểm kê fleet.'],
  ['fleet/stream', 'Tiến độ thực thi qua text/event-stream.'],
  ['history', 'Truy cập dữ liệu lịch sử theo hợp đồng route.'],
  ['ios/[port]/control', 'Thao tác typed qua phiên WDA trên loopback.'],
  ['ios/[port]/screenshot', 'Đọc ảnh PNG qua WDA sử dụng port hợp lệ.'],
  ['owner-auth', 'Xác thực hoặc quản lý chế độ owner cục bộ.'],
  ['remote-access', 'Ghép thiết bị và quản lý quyền điều khiển theo phiên.'],
  ['skills', 'Liệt kê hoặc thao tác các skill theo hợp đồng kỹ năng.'],
  ['skills/[id]/versions/[version]', 'Truy vấn hoặc thay đổi trạng thái của phiên bản skill.'],
  ['skills/[id]/versions/[version]/replay', 'Request replay của phiên bản skill đã xác định.'],
  ['skills/replay', 'Danh sách hoặc tạo phiên replay có kiểm soát.'],
  ['skills/replay/[leaseId]', 'Giải quyết một replay lease đã được định danh.'],
  ['teach-recorder', 'Bắt đầu hoặc truy vấn trạng thái bản ghi quá trình dạy thao tác.'],
  ['teach-recorder/[id]/[operation]', 'Thao tác trên recorder theo id và operation.'],
  ['teach-sessions', 'Quản lý phiên dạy thao tác có định danh.'],
  ['teach-sessions/[id]/[operation]', 'Thao tác trong phiên dạy được chọn.'],
  ['unified-agent', 'Route tích hợp agent và policy tại API.'],
  ['voice/transcribe', 'Chuyển audio gửi lên thành văn bản khi provider khả dụng.'],
  ['workspace', 'Đọc, ghi dữ liệu workspace gắn với phiên xác thực.'],
]);

function ast(file, contents) {
  return ts.createSourceFile(file, contents, ts.ScriptTarget.Latest, true);
}

function methods(tree) {
  const result = [];
  for (const statement of tree.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name && verbs.test(statement.name.text) &&
        statement.modifiers?.some(mod => mod.kind === ts.SyntaxKind.ExportKeyword)) {
      result.push(statement.name.text);
    }
    if (ts.isVariableStatement(statement) && statement.modifiers?.some(mod => mod.kind === ts.SyntaxKind.ExportKeyword)) {
      for (const decl of statement.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && verbs.test(decl.name.text)) result.push(decl.name.text);
      }
    }
    if (ts.isExportDeclaration(statement) && statement.exportClause && ts.isNamedExports(statement.exportClause)) {
      for (const decl of statement.exportClause.elements) {
        if (verbs.test(decl.name.text)) result.push(decl.name.text);
      }
    }
  }
  return [...new Set(result)];
}

const routes = list('app/api', file => file.endsWith('/route.ts')).map(file => {
  const contents = read(file);
  const route = file.slice('app/api/'.length, -'/route.ts'.length);
  const statuses = [...new Set([...contents.matchAll(/\bstatus:\s*([1-5][0-9]{2})\b/g)].map(m => m[1]))].sort();
  const schemas = [...new Set([...contents.matchAll(/\b([A-Za-z_$][\w$]*)\.(?:safeParse|parseAsync)\(/g)].map(m => m[1]))];
  return { file, route, methods: methods(ast(file, contents)), statuses, schemas };
});
const api = [
  '# Danh mục và đặc tả route REST/SSE', '',
  'Danh mục đối chiếu ' + routes.length + ' tệp route. Cột method dựa trên export tĩnh. Trạng thái là các HTTP status literal hiện diện trong tệp. Trạng thái giao qua helper, middleware, service hoặc nhánh mạng xem tại định nghĩa tương ứng. Schema và response được cung cấp theo thân handler đánh số dòng, cùng bảng tra cứu bên dưới.', '',
  '{{TABLE Bảng tra cứu REST và SSE trong App Router.}}', '',
  '| Đường dẫn | Method | HTTP status literal | Vai trò |', '|---|---|---|---|',
  ...routes.map(({route, methods: routeMethods, statuses}) => '| ' + code('/api/' + route) + ' | ' +
    (routeMethods.join(', ') || 'Xem export') + ' | ' + (statuses.join(', ') || 'Theo handler') + ' | ' +
    descriptions.get(route) + ' |'),
];
for (const [index, {file, route, methods: routeMethods, schemas, statuses}] of routes.entries()) {
  api.push('', '## B.' + (index + 1) + '. /api/' + route, '', descriptions.get(route), '',
    '**Method** · ' + (routeMethods.join(', ') || 'Xem export') + '  ',
    '**Biến schema parse** · ' + (schemas.length ? schemas.map(code).join(', ') : 'Kiểm trong helper hoặc thân route') + '  ',
    '**Trạng thái HTTP literal tại route** · ' + (statuses.join(', ') || 'Xem kiểu phản hồi theo nhánh'), '',
    source(file));
}

const sqlFiles = list('db', file => file.endsWith('.sql'));
const sql = [
  '# Lược đồ SQL và quy trình migration', '',
  'Tổng cộng ' + sqlFiles.length + ' tệp SQL. Lược đồ core, remote-access, history và teach cùng nằm trong repo. Đường dẫn proposals là thiết kế đề xuất; các tệp verify, uninstall và rollback được giữ để kiểm toán vòng đời. Thứ tự dưới đây phục vụ tra cứu. Việc áp dụng migration dựa theo installer tương ứng và quyền cơ sở dữ liệu.', '',
  '{{TABLE Phạm vi các lược đồ lưu trữ.}}', '', '| Nhóm | Vai trò |', '|---|---|',
  '| app | Danh tính, session, chat, saved devices, settings và bộ nhớ |',
  '| remote-access | Quyền phiên, pairing và signaling |',
  '| history | Dữ liệu quan sát và lịch sử việc đã chạy |',
  '| teach | Session dạy, hành động có cấu trúc, quyền và phiên bản |',
];
for (const [i, file] of sqlFiles.entries()) sql.push('', '## C.' + (i + 1) + '. ' + file, '', source(file));

function testNames(file, contents) {
  if (!/\.(?:ts|tsx|js|mjs|cjs)$/.test(file)) return [];
  const tree = ast(file, contents);
  const results = [];
  const visit = node => {
    if (ts.isCallExpression(node)) {
      const name = node.expression.getText(tree);
      const first = node.arguments[0];
      if (/^(?:\w+\.)?(?:test|it|describe)(?:\.(?:skip|only|todo|concurrent))?$/.test(name) && first &&
          (ts.isStringLiteralLike(first) || ts.isTemplateExpression(first))) {
        const title = ts.isStringLiteralLike(first) ? first.text : first.getText(tree);
        results.push({ line: tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1, title, name });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return results;
}

const tests = list('tests').map(file => {
  const contents = read(file);
  return { file, lines: contents.split(/\r?\n/).length - Number(contents.endsWith('\n')), cases: testNames(file, contents) };
});
const catalog = [
  '# Danh mục kiểm thử và tái lập thực nghiệm', '',
  'Danh mục kiểm kê ' + tests.length + ' tệp dưới tests, gồm fixture, helper và bộ test. Có ' +
  tests.reduce((sum, row) => sum + row.cases.length, 0) +
  ' khai báo có tiêu đề tĩnh hoặc template literal, tính cả suite. Con số này khác số ca đã thực thi. Một phần test được sinh động theo dữ liệu hoặc dùng hàm bao, do đó có thể chỉ thấy tại mã nguồn.', '',
  '## D.1. Tái lập', '',
  'Chạy từ thư mục gốc theo manifest của repo. Phép đo voice giữ fixture 3 Android và 3 iOS. E2E real protocol dùng ADB binary thật, socket loopback và thiết bị giả. Nếu thiếu Ollama hoặc ADB không mở được profile, ghi lỗi môi trường ở cột riêng. Việc kiểm vai trò và consent dùng dữ liệu thử nghiệm, độc lập với thiết bị khách.', '',
  '~~~powershell',
  'npm run typecheck',
  'npm run test:voice',
  'node --test tests/qa-remediation-regression.test.ts tests/remote-access.test.mjs',
  'npm run test:e2e',
  '~~~', '',
  '{{TABLE Chỉ mục tệp kiểm thử và số khai báo được phân tích tĩnh.}}', '',
  '| Tệp | Dòng | Khai báo |', '|---|---:|---:|',
  ...tests.map(({file, lines, cases}) => '| ' + code(file) + ' | ' + lines + ' | ' + cases.length + ' |'),
  '', '## D.2. Danh mục khai báo và dấu vết dòng',
];
for (const {file, cases} of tests.filter(row => row.cases.length)) {
  catalog.push('', '### ' + file, '', '| Dòng | Loại | Tiêu đề |', '|---:|---|---|',
    ...cases.map(({line, name, title}) => '| ' + line + ' | ' + code(name) + ' | ' + cell(title) + ' |'));
}

write('appA-xml-uiautomator.md', xml);
write('appB-api-contracts.md', api);
write('appC-sql-schema.md', sql);
write('appD-full-test-catalog.md', catalog);
console.log(JSON.stringify({ routes: routes.length, methods: routes.reduce((n, route) => n + route.methods.length, 0),
  sql: sqlFiles.length, tests: tests.length, declarations: tests.reduce((n, test) => n + test.cases.length, 0) }));
