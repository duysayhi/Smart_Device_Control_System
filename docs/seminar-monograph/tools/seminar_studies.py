from html import escape
from pathlib import Path
from textwrap import wrap
import csv
import hashlib
import importlib.util
import json
import re
import sys


def load_models():
    path = Path(__file__).with_name('study-models.py')
    spec = importlib.util.spec_from_file_location('pc_study_models', path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module.MODELS


METHODS = {
  1: ('Nghiên cứu tình huống [48]', 'Đơn vị chính là một mục tiêu có đối tượng và quyền xác định. Hãy tách câu nói của operator, nguồn nhận dạng máy và trạng thái cuối. Nếu goal quy định cả dàn, cần chấm tại từng đích trước khi gộp.', 'Các mức “đã hiểu”, “đã gửi” và “đã đạt” có nguồn bằng chứng khác nhau. Một kết luận khoa học cần ghi mức nào đã được đo, thay cho trộn transport và nghiệp vụ trong cùng nhãn.'),
  2: ('Tổng quan nguồn và thiết kế trao đổi [49], [51], [52]', 'Lập phiếu cho mỗi công trình: benchmark, modality, model, budget, đơn vị chấm và hạn chế. Chỉ so tỷ lệ khi ca đo tương thích. Chốt tiêu chí chọn nguồn rồi mới đọc kết quả.', 'Khi một benchmark chỉ đánh giá ảnh, định lượng của nó không tự cho biết hiệu ứng trên điện thoại. Có thể mượn phương pháp trích oracle và xây kiểm chứng riêng trên Phone Commander.'),
  3: ('Kịch bản chất lượng kiến trúc theo ATAM [53]', 'Xác định nguồn kích thích, cấu hình chạy, thành phần bị tác động, phản hồi phải có và cách đo. Cùng một kịch bản cần được lần theo từ UI, qua API, đến execution và thiết bị.', 'Đánh đổi kiến trúc cần gắn với workload và biên quyền. Hãy thử deploy local và cloud với cùng câu hỏi nghiệp vụ để phân biệt khả dụng route với khả dụng driver.'),
  4: ('Grounding theo vùng, cây và trạng thái [5]–[7]', 'Tạo dữ kiện đối chiếu từ đúng snapshot. Ghi đặc tính node, độ mới, loại bề mặt và oracle ở vùng nhìn thấy. Kiểm cả ca target được loại vì disabled hoặc bị hai node trùng nhãn.', 'Kết quả cho một cây native rõ chưa đủ suy sang WebView thiếu nhãn. Cần giữ provenance của cây, ảnh và kết quả trước khi nói có cải thiện.'),
  5: ('Đối chứng tri giác theo kênh và chuyển tầng [11], [52]', 'Xác định chất lượng nguồn và phạm vi mà model được phép dùng. Giữ prompt, app và budget chung giữa các điều kiện, chỉ thay modality hoặc chính sách recovery. Ghi riêng số lần đọc ảnh, retry và hậu kiểm.', 'Ảnh bổ sung bằng chứng, cũng có thể đến muộn hoặc đưa chi phí lớn hơn. Cần định lượng cả outcome cuối, tỷ lệ hỏi lại và việc dừng an toàn.'),
  6: ('Kiểm hợp đồng adapter và bằng chứng triển khai [40]–[43], [51]', 'Cố định ý định và schema khi đổi model hoặc provider. Với fixture giữ envelope đầu vào và đo nơi xảy ra lỗi decode, schema, chính sách và transport. Bật ảnh theo capability của từng model.', 'Test adapter chứng minh shape và cách xử lý response trong điều kiện đã đặt. Latency, quota và khả năng phiên bản provider sống cần smoke riêng được cấp quyền.'),
  7: ('Thực nghiệm điều phối và phép đo lặp [21], [52], [54]', 'Chốt số target, công việc từng đích, trạng thái khởi tạo và scheduler. Chạy serial và parallel theo thứ tự cân bằng nếu cần đo speedup thật. Giữ lỗi từng thiết bị và trạng thái bất định.', 'Phần chuẩn bị và nguồn chung làm các đích phụ thuộc nhau. Một phần trăm tăng tốc phải ghi workload, số lặp và cách tính thay cho dựa một trace sum/wall.'),
  8: ('Đánh giá cầu nối và tiêu chí về tác động [16], [17], [53]', 'Soi qua ranh giới HTTP tới process còn quyền. Khi gặp lỗi, phân định thời điểm trước gửi, có khả năng đã gửi và receipt. Đếm dispatch và hậu quả bên thiết bị, bên cạnh status code.', 'Số permit, timeout và chính sách fallback ảnh hưởng availability và sự an toàn. Ghi riêng T chờ, T ADB, thứ tự bị hủy và ca có thể gây lặp hiệu ứng.'),
  9: ('Đối chiếu hình học và kiểm chứng miền đầu vào [47], [52]', 'Lấy natural size, rect CSS và độ phân giải máy cùng mốc quan sát. Tính point-in-rect bằng oracle riêng trước khi so với helper. Xem luồng pointer theo revision và đích.', 'Một phép đúng về hình học chưa chứng minh action đúng nội dung. Nếu orientation hoặc target đổi, phải giữ trạng thái không xác minh và đọc lại ảnh.'),
 10: ('Nghiên cứu tình huống theo transport [18]–[20], [38], [39], [48]', 'Giữ provisioning, transport và lifecycle thao tác thành ba điều kiện có thể thử riêng. Dùng fixture để đối chiếu giao thức, và cần máy lab được phép để chấm hậu điều kiện.', 'Kết quả HTTP, ảnh hợp lệ và chữ ký tester là những checkpoint khác. Chỉ kết luận cho phiên bản OS và đích đã thử. Khi thiếu phần cứng, mô tả gate đang mở.'),
 11: ('Đo giao diện tác nghiệp và sự kiện thời gian thực [22], [33], [53]', 'Ghi actor, trạng thái UI đầu và điều kiện thiết bị. Thử đường thành công cùng ca mất ảnh, reorder, fragment mạng, hủy và nhận terminal muộn. Quan sát lỗi có thể hiểu được và hành vi sau khi nối lại.', 'Khả năng dùng dashboard không chỉ là màu sắc. Cần đo người thử có phân biệt đúng máy, đúng phiên và tác vụ terminal; lưu tình trạng thật để hỗ trợ.'),
 12: ('Ràng buộc dữ liệu, xác thực và cách ly [14], [15], [31], [32]', 'Đặt bộ dữ liệu nhỏ tách user và instance. Kiểm challenge, session, quyền hàng và backend đang phục vụ. Có dữ liệu sau reload là điều kiện khác với query vừa trả 200.', 'PGlite và PostgreSQL cùng dialect ở nhiều phần, song persistence, privileges và distribution phụ thuộc deploy. Test guest, cookie và passkey không thay kiểm consent remote.'),
 13: ('Threat model theo tài sản và bằng chứng [28], [45], [53]', 'Ghi actor, target, quyền phiên, thông tin bị bảo vệ và đường tới tác động. Dùng actor và thiết bị fixture để kiểm điều kiện hợp lệ và ca từ chối. Lấy counter hoặc receipt đã khử thông tin.', 'Một kết luận bảo mật phải ghi địa điểm áp dụng và giới hạn. Health, CORS, credential và consent bảo vệ các đoạn khác nhau. Không xuất bí mật và hình riêng tư trong hồ sơ.'),
 14: ('Kiểm định thực nghiệm và chất lượng artifact [51], [52], [54], [55]', 'Lấy sao chép trạng thái đầu, marker phiên bản, workload, số lượt và lý do fail/skip. Giữ cả terminal và lỗi đầu để người khác phân loại được. Đối với latency, sử dụng đồng hồ nhất quán và tách các counter chồng lên nhau.', 'Fixture, static review, endpoint smoke và phần cứng trả lời câu hỏi khác nhau. Báo kết quả theo mức chứng cứ. Đừng gọi tài liệu xuất bản là một xác minh độc lập khi chỉ mới tái dựng.'),
 15: ('Design Science, cổng pilot và báo cáo [50], [51], [55]', 'Với từng giai đoạn, ghi mục tiêu, owner, điều kiện vào, bằng chứng ra và ngưỡng dừng. Tách tài liệu đã triển khai khỏi KPI đề xuất. Các quyết định rollout cần nguồn có thể truy vết.', 'Demo trên thiết bị sẵn có hữu ích cho giao tiếp đồ án, còn pilot cần consent, support và rollback. Paper nền nói rõ phương pháp, không tuyên bố dự án đã đạt thay nhóm.'),
}

QUALITIES = {
 1: ('Tính đúng mục tiêu', 'miền nhiệm vụ và số target', 'tình trạng đúng thiết bị và đúng mục tiêu'),
 2: ('Khả năng so sánh', 'đơn vị quan sát, mẫu số và protocol', 'tính hợp lệ của phép diễn giải'),
 3: ('Tính sẵn sàng và cô lập', 'host, transport và điểm giao quyền', 'lane được hỏng và lane còn khả dụng'),
 4: ('Độ tin cậy quan sát', 'nguồn cây, nhãn, kích thước và thời điểm', 'tính hợp lệ của vị trí và node'),
 5: ('Độ tin cậy quyết định', 'năng lực model, chất lượng ảnh và số lượt', 'mục tiêu đạt sau một chuỗi bước'),
 6: ('Tính tương thích và bảo vệ dữ liệu', 'provider, model, tenant và destination', 'request đúng format, bí mật đúng scope'),
 7: ('Hiệu suất theo lô', 'n, số slot và phần tuần tự', 'makespan, kết quả từng đích'),
 8: ('Tính khả dụng có điều kiện', 'receipt, queue và thời điểm timeout', 'số lần action và tình trạng đã gửi'),
 9: ('Độ chính xác điều khiển', 'hệ tọa độ, revision và target', 'đúng pixel trong hình hữu ích'),
 10: ('Khả năng liên vận', 'thiết bị, transport, quyền và tester session', 'ảnh, input và quyền dừng end-to-end'),
 11: ('Khả năng thao tác và theo dõi', 'vai trò, event, viewport và trạng thái', 'operator hiểu đúng tình trạng của đích'),
 12: ('Độ bền và cách ly', 'user, scope, DB backend và tuổi phiên', 'vòng đời record và quyền đọc/ghi'),
 13: ('An toàn thao tác và bí mật', 'chủ thể, consent, egress và giới hạn', 'đếm input trái phép trong bộ thử'),
 14: ('Sức mạnh bằng chứng', 'cỡ mẫu, oracle, phép đo và thiết lập', 'suy diễn đúng mức dữ liệu'),
 15: ('Sẵn sàng bàn giao', 'snapshot, stage, actor và tiêu chí thoát', 'bằng chứng nhất quán với mục tiêu'),
}


def load_topics(path):
    data = []
    for index, raw in enumerate(path.read_text(encoding='utf-8-sig').splitlines(), 1):
        if not raw.strip():
            continue
        cols = raw.split('|')
        if len(cols) != 10:
            raise ValueError(f'{path.name}:{index}: {len(cols)} cột, cần 10')
        title, view, nodes, anchors, premise, invariant, risk, scenarios, measure, choice = (c.strip() for c in cols)
        cases = [tuple(text.strip() for text in item.split('→', 1)) for item in scenarios.split('//')]
        if len(cases) != 4 or any(len(c) != 2 for c in cases):
            raise ValueError(f'{path.name}:{index}: cần bốn kịch bản kiểm chứng')
        data.append({
            'title': title, 'view': view, 'nodes': nodes.split(' > '), 'anchors': anchors.split(';'),
            'premise': premise, 'invariant': invariant, 'risk': risk,
            'cases': cases, 'measure': measure, 'choice': choice,
        })
    if len(data) != 5:
        raise ValueError(f'{path.name}: cần năm chuyên đề')
    return data


def load_analysis_notes(path):
    notes = {}
    for line in path.read_text(encoding='utf-8-sig').splitlines():
        if line.strip():
            key, analysis, review = (part.strip() for part in line.split('|'))
            notes[key] = (analysis, review)
    expected = {f'{chapter:02}.{index}' for chapter in METHODS for index in range(1, 6)}
    if set(notes) != expected:
        raise ValueError('Thiếu nhận xét phân tích theo chuyên đề')
    return notes


def paragraph(text):
    return f'<p>{escape(text)}</p>'


def para(label, text):
    return f'<p><strong>{escape(label)}.</strong> {escape(text)}</p>'


def table(headers, rows):
    th = ''.join(f'<th scope="col">{escape(str(h))}</th>' for h in headers)
    cells = ''.join('<tr>'+''.join(f'<td>{escape(str(v))}</td>' for v in row)+'</tr>' for row in rows)
    return f'<table><thead><tr>{th}</tr></thead><tbody>{cells}</tbody></table>'


def svg_text(text, x, y, size=16, weight=400, anchor='middle', max_width=28, break_long_words=False):
    fragments = wrap(text, max_width, break_long_words=break_long_words, break_on_hyphens=False) or ['']
    tspans = [f'<tspan x="{x}" dy="{0 if i == 0 else size+5}">{escape(t)}</tspan>' for i, t in enumerate(fragments)]
    return f'<text x="{x}" y="{y}" text-anchor="{anchor}" font-size="{size}" font-weight="{weight}">{"".join(tspans)}</text>'


def rect(x, y, w, h, fill='#f3f3f3', stroke='#303030', rx=7):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" stroke="{stroke}" stroke-width="1.4" fill="{fill}"/>'


def line(a, b, ident='', dotted=False):
    flags = (' stroke-dasharray="5 5"' if dotted else '') + (f' marker-end="url(#{ident}-a)"' if ident else '')
    return f'<path d="M{a[0]} {a[1]} L{b[0]} {b[1]}" fill="none" stroke="#303030" stroke-width="1.5"{flags}/>'


def svg(ident, height, elements, title):
    return (f'<svg role="img" aria-label="{escape(title)}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 {height}" font-family="Arial,sans-serif">'
            f'<title>{escape(title)}</title><defs><marker id="{ident}-a" markerWidth="8" markerHeight="8" '
            'refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#303030"/></marker></defs>'
            + rect(1, 1, 958, height-2, '#fff', '#a1a1a1', 0) + ''.join(elements) + '</svg>')


def workflow(ident, stages, view):
    if view == 'seq':
        labels = stages
        xs = [100, 290, 480, 670, 860]
        el = []
        for x, name in zip(xs, labels):
            el += [rect(x-82, 22, 164, 64), svg_text(name, x, 49, 16, 700, max_width=18),
                   line((x, 86), (x, 300), dotted=True)]
        for i, verb in enumerate(['Bắt đầu', 'Chuyển ngữ cảnh', 'Kiểm điều kiện', 'Đối chiếu kết quả']):
            y = 111 + 47 * i
            el += [line((xs[i], y), (xs[i+1], y), ident), svg_text(verb, (xs[i]+xs[i+1])/2, y-7, 14)]
        return svg(ident, 325, el, 'Các mốc truyền và phản hồi')
    if view == 'use':
        el = [rect(247, 12, 469, 320, '#fff'), svg_text('Phạm vi ca sử dụng', 482, 35, 17, 700)]
        for i, label in enumerate(stages[1:]):
            y = 79+66*i
            el.append(f'<ellipse cx="480" cy="{y}" rx="174" ry="25" fill="#f5f5f5" stroke="#333"/>')
            el.append(svg_text(label, 480, y+5, 17, 700, max_width=38))
            el.append(line((170, 153), (306, y)))
        el += [f'<circle cx="140" cy="108" r="13" fill="#fff" stroke="#333" />',
               line((140,121),(140,168)), line((114,146),(166,146)), line((140,168),(122,191)), line((140,168),(158,191)),
               svg_text(stages[0], 140, 226, 16, 700, max_width=19),
               svg_text('Xét trong', 833, 137, 16, 700), svg_text('phiên có quyền', 833, 157, 16, 700)]
        return svg(ident, 346, el, 'Use case và phạm vi hệ thống')
    if view == 'state':
        points = [(480,38),(232,119),(727,119),(480,205),(480,285)]
        edges = [(0,1),(0,2),(1,3),(2,3),(3,4)]
        el = [line((points[i][0],points[i][1]+24),(points[j][0],points[j][1]-24),ident) for i,j in edges]
        for (x,y), stage in zip(points, stages):
            el += [rect(x-164,y-24,328,48), svg_text(stage, x, y+5, 17, 700, max_width=32)]
        return svg(ident, 335, el, 'Các lớp trạng thái cần quan sát')
    el = []
    for i, label in enumerate(stages):
        y = 13 + i * 62
        if i:
            el.append(line((500,y-14),(500,y),ident))
        el += [rect(155, y, 690, 49), svg_text(str(i+1).zfill(2), 190, y+31, 15, 700),
               svg_text(label, 500, y+31, 20, 700, max_width=51)]
    return svg(ident, 331, el, 'Luồng xử lý theo các lớp trách nhiệm')


def source_facts(root, specification):
    path, _, symbol = specification.partition('@')
    file = (root / path).resolve()
    if not file.is_relative_to(root.resolve()) or path.startswith(('.', 'data/', 'node_modules/')) or not file.is_file():
        return (path, '', '', False)
    raw = file.read_text(encoding='utf-8-sig', errors='replace')
    lines = raw.splitlines()
    found = [i for i, line in enumerate(lines, 1) if symbol.casefold() in line.casefold()] if symbol else []
    # Only names and line numbers go into the reader edition. Raw lines remain in the repo.
    return (path, symbol if found else '', f'{found[0]}' if found else f'1–{len(lines)}', True)


def normal_name(path):
    if path.endswith('/route.ts'):
        parts=path.split('/')
        return parts[-2] if len(parts[-2])>2 else parts[-3]
    return Path(path).stem


def header(ident, title, subtitle=None, *, main=False, continuation=False):
    level = 'h2' if main else 'h3'
    subheading = f'<h3>{escape(subtitle)}</h3>' if subtitle else ''
    flow = ' data-continue="true"' if continuation else ''
    return (f'<article id="{ident}" class="study-sheet"{flow}>'
            f'<{level}>{escape(title)}</{level}>{subheading}')


def make_figure(ident, drawing, caption):
    return f'<figure id="{ident}-figure">{drawing}<figcaption>{escape(caption)}</figcaption></figure>'


def source_table(facts):
    return table(('Điểm tra cứu', 'Neo', 'Dòng'),
                 [(path, symbol or 'Tệp liên quan', number or 'Đường dẫn cần kiểm lại')
                  for path,symbol,number,exists in facts])


def evidence_map(ident, root, facts, stages):
    el = [svg_text('Từ mô hình nghiệp vụ đến điểm tra cứu', 480, 32, 19, 700, max_width=60)]
    for i, (path, symbol, number, exists) in enumerate(facts):
        x = 480 + (i-(len(facts)-1)/2)*202
        # Facts are reference points, not dynamic trace events.
        el += [line((480,82),(x,136),ident),
               rect(x-94,136,188,86), svg_text(normal_name(path),x,158,14,700,max_width=20,break_long_words=True),
               svg_text('dòng '+number if exists else 'cần đối chiếu',x,202,13),
               line((x,222),(480,267),ident)]
    el += [rect(265,48,430,34,'#eee'), svg_text(stages[0],480,71,16,700,max_width=46),
           rect(192,266,576,45,'#eee'), svg_text(stages[-1],480,293,18,700,max_width=56)]
    return svg(ident,327,el,'Neo mã hoặc tài liệu dùng để truy vết')


def fmt_float(value):
    if int(value) == value:
        return str(int(value))
    return f'{value:.3f}'.rstrip('0').rstrip('.').replace('.', ',')


def measured_geometry(source):
    path = source / 'studies' / 'geometry-result.json'
    result = json.loads(path.read_text(encoding='utf-8-sig'))
    if not re.fullmatch(r'[a-f0-9]{64}', result['fingerprint']):
        raise ValueError('Thiếu dấu vết nguồn của phép thử hình học')
    profiles = result['result']
    attempted = sum(row['attempts'] for row in profiles)
    passed = sum(row['matched'] for row in profiles)
    axis_total = sum(row['attempts'] for row in result['pixel'])
    axis_passed = sum(row['matched'] for row in result['pixel'])
    ident = 'measured-geometry'
    el = [svg_text('Điểm kỳ vọng rơi ngoài ảnh trên 81 điểm mỗi khung', 490, 31, 20, 700, max_width=64)]
    for i, row in enumerate(profiles):
        y = 56 + i * 37
        el.append(svg_text(row['name'], 195, y+17, 16, anchor='end', max_width=23))
        el.append(rect(216, y, 520, 23, '#f4f4f4'))
        n = row['expectedNull']
        if n:
            el.append(rect(216, y, 520*n/81, 23, '#555'))
        el.append(svg_text(f'{n}/81', 780, y+17, 16, 700))
    content = header(ident, 'Phép kiểm số học trên helper điều khiển thật')
    content += paragraph(f'Môi trường chạy {result["runtime"]} gọi trực tiếp hai hàm computeContainedImageCoords và mapAxisCoord trong {result["source"]}. Oracle độc lập dùng hệ số contain là min theo hai trục. Đầu vào là lưới nhân tạo trên sáu profile; phép thử không gọi driver điện thoại.')
    content += make_figure(ident, svg('measured-geometry-plot', 296, el, 'Phân bố điểm ngoài ảnh theo profile'), 'Hình học tạo ra tỉ lệ viền khác nhau dù đều dùng lưới 9 × 9 trong khung.')
    content += table(('Profile', 'Khung CSS', 'Ảnh nguồn', 'Khớp oracle'),
                     [(row['name'], '×'.join(map(str,row['box'])), '×'.join(map(str,row['image'])), f'{row["matched"]}/{row["attempts"]}') for row in profiles])
    content += para('Kết quả đo', f'{passed}/{attempted} điểm contain khớp oracle với dung sai 10⁻⁹ cho tọa độ tỷ lệ; {axis_passed}/{axis_total} phép thử pixel khớp trên tám kích thước. Đây là bằng chứng về helper hiện tại trên bộ số thử này, chưa xác nhận tap thật hay trạng thái ảnh sau xoay.')
    content += para('Tái lập', 'Chạy tools/geometry-experiment.mjs từ gốc repo; dữ liệu và dấu SHA-256 của tệp nguồn nằm trong studies/geometry-result.json.')
    return content + '</article>'


def plot_chart(ident, model):
    rows=model.rows()
    x=[105+i*124 for i in range(len(rows))]
    vals=[y for _,y in rows]
    maximum=max(vals) or 1
    minimum=min(0,min(vals))
    span=maximum-minimum or 1
    def calc_y(y):
        return 235-(y-minimum)/span*168
    el=[svg_text(model.unit, 57, 37, 15,700)]
    for i in range(5):
        y=67+i*42
        el.append(line((90,y),(870,y),dotted=i<4))
        el.append(svg_text(fmt_float(maximum-span*i/4),77,y+5,13,anchor='end'))
    el += [line((90,67),(90,235)), line((90,235),(870,235))]
    for i, ((arg,val), xp) in enumerate(zip(rows,x)):
        top=calc_y(val)
        el.append(f'<rect x="{xp-21}" y="{min(234,top)}" width="42" height="{max(1,235-top)}" fill="#5b5b5b"/>')
        el.append(svg_text(fmt_float(arg),xp,257,14))
        el.append(svg_text(fmt_float(val),xp,max(48,top-7),14,700))
    el.append(svg_text(model.variable, 480, 284, 16,700))
    return svg(ident, 300, el, model.variable)


def render_studies(root, chapter, topics, first_section, requested_extra, notes, screenshots, *, compact=False):
    models=load_models().get(chapter,[])
    method, method_detail, validity = METHODS[chapter]
    _, dimension, outcome = QUALITIES[chapter]
    review_title = (
        'Điều kiện áp dụng', 'Diễn giải kết quả nghiên cứu', 'Đánh giá lựa chọn kiến trúc',
        'Đọc dấu hiệu quan sát', 'Điều kiện xác minh của AI', 'Đánh giá cấu hình model',
        'Diễn giải kết quả của lô', 'Bằng chứng ở cầu nối', 'Đọc hiệu ứng thao tác',
        'Mốc nghiệm thu thiết bị', 'Ý nghĩa của trạng thái hiển thị', 'Dấu hiệu ở tầng dữ liệu',
        'Phạm vi quyền và bằng chứng', 'Đọc kết quả trong đúng môi trường', 'Đánh giá trước bàn giao',
    )[chapter - 1]
    payload=[]
    for index, topic in enumerate(topics,1):
        ref=f'{chapter:02}.{index}'
        notes_on_evidence, notes_on_review = notes[ref]
        ident=f'study-{chapter:02}-{index}'
        section=f'{chapter}.{first_section + index - 1}'
        facts=[source_facts(root, a) for a in topic['anchors']]
        retained=[(p,s,l) for p,s,l,e in facts if e]
        top=header(ident,f'{section} {topic["title"]}',f'{section}.1 Vấn đề và luồng xử lý',main=True)
        top+=paragraph(topic['premise'])
        if topic['view'] in ('use', 'seq', 'state') or index == 1:
            diagram=workflow(ident+'-workflow', topic['nodes'], topic['view'])
            top+=make_figure(ident+'-workflow',diagram,f'Sơ đồ {ref}a. {topic["title"]}')
        else:
            top+=para('Các mốc kiểm tra theo thứ tự', ' → '.join(topic['nodes']) + '.')
        top+=para('Bất biến cần giữ',topic['invariant'])
        top+=para('Dạng sai lệch cần theo dõi',topic['risk'])
        top+=para('Cách đặt vấn đề Seminar', method_detail if index == 1 else f'Theo {method.lower()}, điều kiện đối chứng bắt đầu với “{topic["cases"][0][0]}”. Sau lượt đó, thay riêng trạng thái “{topic["cases"][1][0]}” để kiểm mức tác động lên {outcome}.')
        payload.append(top+'</article>')

        detail=header(ident+'-trace',f'{section}.2 Đối chiếu mô hình với hiện thực',continuation=compact)
        detail+=paragraph(notes_on_evidence)
        detail+=source_table(facts)
        if (chapter, index) in {(3, 1), (6, 1), (8, 2), (10, 4), (12, 1), (13, 2)}:
            detail+=make_figure(ident+'-trace', evidence_map(ident+'-trace', root, facts, topic['nodes']),
                               f'Sơ đồ {ref}b. Điểm chuyển từ nghiệp vụ sang hiện thực')
        if retained:
            first=retained[0]
            last=retained[-1]
            detail+=paragraph(f'Mốc nguồn gần nhất của đầu vào là {normal_name(first[0])}, dòng {first[2]}. Mốc đối chiếu còn lại là {normal_name(last[0])}, dòng {last[2]}. Vị trí chỉ là điểm bắt đầu để đọc handler, kiểu dữ liệu hoặc báo cáo; số dòng được xác định trên snapshot dùng để dựng tài liệu.')
        if index == 1:
            detail+=para('Phạm vi suy diễn',validity)
        payload.append(detail+'</article>')

        protocol_page = chapter in {4, 7, 10, 13, 14}
        conditions=header(ident+'-cases',f'{section}.3 Thiết kế ca kiểm chứng và đối chứng',
                          continuation=compact and not protocol_page)
        conditions+=paragraph(topic['measure'])
        if chapter in {1, 3, 8, 10, 11, 15}:
            conditions+='<ol>' + ''.join(f'<li><strong>{escape(case)}.</strong> Dấu hiệu dự kiến: {escape(expected)}.</li>'
                                         for case,expected in topic['cases']) + '</ol>'
        else:
            conditions+=table(('Ca', 'Biến hoặc tình trạng đưa vào', 'Dấu hiệu dự kiến'),
                              [(i,a,b) for i,(a,b) in enumerate(topic['cases'],1)])
        conditions+=para('Dữ liệu cần giữ khi chạy',f'Ghi {dimension} trong manifest chạy và đánh dấu biến thay đổi giữa các lượt.')
        if index in (1, 3):
            conditions+=para('Căn cứ phương pháp',method)
        payload.append(conditions+'</article>')

        title='Giữ đúng đích khi danh sách thay đổi' if (chapter, index) == (11, 4) else review_title
        screenshot = screenshots.get((chapter, index))
        analysis=header(ident+'-decision',f'{section}.4 {title}',continuation=compact and screenshot is None)
        analysis+=paragraph(topic['choice'])
        if screenshot:
            analysis+=screenshot
        analysis+=paragraph(notes_on_review)
        payload.append(analysis+'</article>')
        ordinal = (index - 1) * len(METHODS) + chapter - 1
        if index <= len(models) and ordinal < requested_extra:
            m=models[index-1]
            model=header(ident+'-model',f'{section}.5 Phân tích định lượng theo giả thiết')
            model+=paragraph(m.assumption)
            model+=para('Biểu thức',m.formula)
            model+=make_figure(ident+'-model',plot_chart(ident+'-model',m),f'Hình {ref}e. Giá trị tính theo mô hình, không phải phép đo phần cứng')
            rows=m.rows()
            selected=[rows[0], rows[len(rows)//2], rows[-1]]
            model+=table((m.variable, f'Giá trị tính được ({m.unit})'),[(fmt_float(a),fmt_float(b)) for a,b in selected])
            model+=para('Diễn giải',m.interpretation)
            model+=para('Phép kiểm tiếp theo',m.experiment)
            payload.append(model+'</article>')
    return ''.join(payload)
