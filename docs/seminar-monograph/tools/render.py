from html import escape, unescape
import os
from pathlib import Path
import re
import sys

if os.environ.get('MONOGRAPH_PYTHON_PACKAGES'):
    sys.path.insert(0, os.environ['MONOGRAPH_PYTHON_PACKAGES'])

from markdown_it import MarkdownIt
from latex2mathml.converter import convert


source, destination = map(Path, sys.argv[1:3])
through = sys.argv[3]
technical = len(sys.argv) > 4 and sys.argv[4] == 'technical'
compact = len(sys.argv) > 4 and sys.argv[4] == 'seminar-compact'
seminar = compact or len(sys.argv) > 4 and sys.argv[4] == 'seminar'
model_sheets = int(sys.argv[5]) if seminar and len(sys.argv) > 5 else 37
if seminar:
    from seminar_studies import render_studies, load_topics, load_analysis_notes, measured_geometry
    from ui_evidence import screenshot_figures
root = source.parent.parent
markdown = MarkdownIt('commonmark', {'html': True}).enable('table')
source_pattern = re.compile(r'^\{\{SOURCE ([\w./@+\[\]-]+):(\d+)-(\d+)\}\}$', re.M)


def include_snippet(match):
    if compact:
        return ''
    relative, first, last = match.groups()
    path = (root / relative).resolve()
    if not path.is_relative_to(root.resolve()) or relative.startswith(('.', 'data/')):
        raise ValueError(f'Forbidden source path: {relative}')
    lines = path.read_text(encoding='utf-8-sig').splitlines()
    start, end = int(first), min(len(lines), int(last))
    if start > end:
        raise ValueError(f'Empty source range: {relative}:{start}-{end}')
    if not technical:
        return f'\nĐối chiếu mã nguồn `{relative}:{start}–{end}`.\n'
    snippet = '\n'.join(f'{i:4}  {line}' for i, line in enumerate(lines[start-1:end], start))
    return f'\nNguồn mã `{relative}:{start}–{end}`.\n\n~~~~text\n{snippet}\n~~~~\n'


def render_markdown(raw):
    # Convert standalone TeX display blocks outside Markdown code fences.
    pieces = re.split(r'(^ {0,3}(?:`{3,}|~{4,})[^\n]*\n)', raw, flags=re.M)
    if len(pieces) == 1:
        return markdown.render(math_blocks(raw))
    in_code = False
    for i, chunk in enumerate(pieces):
        if i % 2:
            in_code = not in_code
        elif not in_code:
            pieces[i] = math_blocks(chunk)
    return markdown.render(''.join(pieces))


def report_text(file, raw):
    if file.name.startswith('appB-'):
        summary, _, _ = raw.partition('\n## B.1.')
        return summary + '''
## Đọc hợp đồng theo nhóm chức năng

| Nhóm | Request và response | Nhánh kết quả cần đối chiếu |
|---|---|---|
| Tài khoản | Cookie phiên, mệnh đề mật khẩu hoặc cấu trúc passkey | Challenge, dữ liệu sai schema, phiên hết hạn |
| Thiết bị và WDA | Path parameter của đích hoặc cổng và action phân loại | Host local, thiết bị offline, phạm vi đích |
| Fleet và SSE | Mục tiêu, thiết bị, kế hoạch hoặc yêu cầu thực thi | Lỗi từng thiết bị, update từng bước, kết quả cuối |
| AI provider | Provider, model và cấu hình thuộc server | Capability, khóa đã che, lỗi transport hoặc model |
| Ghép và hỗ trợ | Session, trạng thái đồng ý, credential theo phạm vi | Hết hạn, thu hồi, phiên chưa được đồng ý |
| Workspace, history và teach | Dữ liệu thuộc tài khoản hoặc job | Ràng buộc quyền, trạng thái, phiên bản, lỗi backend |

Đối chiếu request, response và các nhánh trạng thái trong từng handler ở `app/api/` và tệp đặc tả điện tử `appendices/appB-api-contracts.md`. Tệp đặc tả giữ đường dẫn và dòng mã triển khai của tất cả phương thức.
'''
    if file.name.startswith('appC-'):
        lead, _, _ = raw.partition('\n## C.1.')
        rows = []
        for path in re.findall(r'^\{\{SOURCE (db/[^:]+):[0-9]+-[0-9]+\}\}$', raw, flags=re.M):
            ddl = (root / path).read_text(encoding='utf-8-sig')
            operations = sum(len(re.findall(rf'(?im)^\s*{verb}\b', ddl)) for verb in ('CREATE', 'ALTER', 'DROP'))
            rows.append(f'| `{path}` | {len(ddl.splitlines())} | {operations} |')
        return (lead + '\n## Tệp đối chiếu\n\n| Tệp | Dòng vật lý | Dòng mở đầu CREATE, ALTER hoặc DROP |\n'
                '|---|---:|---:|\n' + '\n'.join(rows) + '\n\nDDL đầy đủ nằm tại các đường dẫn trên. Tệp '
                '`appendices/appC-sql-schema.md` cung cấp danh mục nạp toàn văn theo phiên bản repo.\n')
    if file.name.startswith('appD-'):
        index, _, _ = raw.partition('\n## D.2.')
        return index + '\nChỉ mục theo từng ca và số dòng nằm ở tệp tra cứu điện tử `appendices/appD-full-test-catalog.md`.\n'
    if file.name.startswith('ch'):
        # Use editable, enumerated procedures for the typeset edition.
        def procedure(match):
            return '\n' + '\n'.join(f'{i}. {line.strip()}' for i, line in
                                    enumerate(match.group(1).strip().splitlines(), 1) if line.strip()) + '\n'
        return re.sub(r'^~~~text\s*\n([\s\S]+?)^~~~\s*$', procedure, raw, flags=re.M)
    return raw


def math_blocks(text):
    def replace(match):
        return '\n<div class="equation">' + convert(match.group(1).strip(), display='block') + '</div>\n'
    return re.sub(r'^\$\$[ \t]*\n([\s\S]+?)^\$\$[ \t]*$', replace, text, flags=re.M)


files = sorted((source / 'chapters').glob('ch[0-9][0-9].md'))
if through != 'all':
    files = files[:int(through)]
    if len(files) != int(through):
        raise ValueError('Thiếu chương trong đợt cần dựng')
else:
    if len(files) != 15:
        raise ValueError('Cần đủ 15 chương')
    appendices = sorted((source / 'appendices').glob('app[A-E]-*.md'))
    if len(appendices) != 5:
        raise ValueError('Cần đủ 5 phụ lục')
    files += appendices

sections, toc, figures, tables = [], [], [], []
capture_index = []
if seminar:
    notes = load_analysis_notes(source / 'studies' / 'analysis-notes.txt')
    screenshots = screenshot_figures(source, capture_index, 15 if through == 'all' else int(through), prefer_hosted=compact)
mermaid_sources = {}
assets = source / 'figures'


def figure_tag(match):
    file, caption = match.groups()
    vector = (assets / file).read_text(encoding='utf-8')
    anchor = f'fig-{len(figures)+1:02}'
    figures.append((anchor, caption))
    return f'\n<figure id="{anchor}">{vector}<figcaption>Hình {len(figures)}. {escape(caption)}</figcaption></figure>\n'


def table_tag(match):
    caption = match.group(1)
    anchor = f'tab-{len(tables)+1:02}'
    tables.append((anchor, caption))
    return f'\n<p class="tablecap" id="{anchor}">Bảng {len(tables)}. {escape(caption)}</p>\n'


def mermaid_link(match):
    label, filename = match.groups()
    anchor = f'mermaid-{Path(filename).stem}'
    mermaid_sources[anchor] = (assets / filename).read_text(encoding='utf-8')
    return f'[{label}](#{anchor})'


def list_links(rows, numbered=False):
    tag = 'ol' if numbered else 'ul'
    return f'<{tag}>' + ''.join(f'<li><a href="#{anchor}">{escape(label)}</a></li>' for anchor, label in rows) + f'</{tag}>'


def chapter_headings(html, chapter):
    entries = []
    subsection = 0

    def heading(match):
        nonlocal subsection
        level, text = match.groups()
        if level == '2':
            subsection = 0
            ordinal = len(entries) + 1
            anchor = f'section-{chapter}-{ordinal}'
            name = unescape(re.sub(r'<[^>]+>', '', text))
            entries.append((anchor, f'{chapter}.{ordinal} {name}'))
            return f'<h2 id="{anchor}">{chapter}.{ordinal} {text}</h2>'
        if not entries:
            return match[0]
        subsection += 1
        return f'<h3>{chapter}.{len(entries)}.{subsection} {text}</h3>'

    numbered = re.sub(r'<h([23])>(.*?)</h\1>', heading, html, flags=re.S)
    return numbered, entries


def contents(rows):
    items = []
    for anchor, label, entries in rows:
        for dest, name, klass in [(anchor, label, 'toc-chapter'),
                                  *((key, value, 'toc-section') for key, value in entries)]:
            items.append(f'<li class="{klass}"><a href="#{dest}"><span>{escape(name)}</span>'
                         f'<span class="toc-leader"></span><span class="toc-page" data-destination="{dest}">–</span></a></li>')
    return '<ul class="toc-list">' + ''.join(items) + '</ul>'


figure_pattern = r'^\{\{FIGURE ([\w.-]+\.svg) \| ([^\n]+)\}\}$'
mermaid_pattern = r'\[([^\]]+)\]\(\.\./figures/([\w.-]+\.mmd)\)'
highlights = ''
if compact:
    opener = (source / 'studies' / 'technical-highlights.md').read_text(encoding='utf-8-sig')
    if any(anchor.startswith('ui-cloud-') for anchor, _ in capture_index):
        opener += ('\n\nTrang dùng thử trên web trình bày luồng đăng nhập, ghép thiết bị và nhận hỗ trợ. '
                   '[Mở Phone Commander UAT](https://phone-commander-uat.vercel.app/remote).\n')
    opener = re.sub(figure_pattern, figure_tag, opener, flags=re.M)
    highlights = f'<section class="front" id="technical-highlights">{render_markdown(opener)}</section>'
    toc.append(('technical-highlights', 'Điểm kỹ thuật nổi bật', []))


for file in files:
    if file.name.startswith('ch'):
        label = 'CHƯƠNG ' + file.stem[-2:]
    else:
        label = 'PHỤ LỤC ' + file.name[3]
    title, *body = file.read_text(encoding='utf-8-sig').splitlines()
    if not title.startswith('# '):
        raise ValueError(f'Chưa có tiêu đề chuẩn: {file.name}')
    title = title[2:]
    raw = '\n'.join(body)
    if not technical:
        raw = report_text(file, raw)
    raw = source_pattern.sub(include_snippet, raw)
    raw = re.sub(figure_pattern, figure_tag, raw, flags=re.M)
    raw = re.sub(r'^\{\{TABLE ([^\n]+)\}\}$', table_tag, raw, flags=re.M)
    if compact:
        raw = '\n'.join(line for line in raw.split('\n') if not re.search(mermaid_pattern, line))
    else:
        raw = re.sub(mermaid_pattern, mermaid_link, raw)
    body_html = render_markdown(raw)
    studies, entries = '', []
    if seminar and file.name.startswith('ch'):
        chapter = int(file.stem[2:])
        if chapter == 2:
            body_html += render_markdown((source / 'studies' / 'seminar-method.md').read_text(encoding='utf-8-sig'))
        if chapter == 14 and compact and any(anchor.startswith('ui-cloud-') for anchor, _ in capture_index):
            body_html += render_markdown((source / 'studies' / 'hosted-uat-verification.md').read_text(encoding='utf-8-sig'))
        body_html, entries = chapter_headings(body_html, chapter)
        topics = load_topics(source / 'studies' / f'ch{chapter:02}.txt')
        first_section = len(entries) + 1
        studies = render_studies(root, chapter, topics, first_section, model_sheets, notes, screenshots, compact=compact)
        entries.extend((f'study-{chapter:02}-{i}', f'{chapter}.{first_section + i - 1} {topic["title"]}')
                       for i, topic in enumerate(topics, 1))
        if chapter == 9:
            studies = measured_geometry(source) + studies
    toc.append((file.stem, label.title() + ' · ' + title, entries))
    sections.append(f'<section id="{file.stem}" class="chapter"><p class="kicker">{label}</p>'
                    f'<h1>{escape(title)}</h1>{body_html}{studies}</section>')

style = (source / 'tools' / 'print.css').read_text(encoding='utf-8')
if compact:
    style += '.chapter > p:not([class]) { line-height: 1.555; }'
front = render_markdown((source / 'front-matter.md').read_text(encoding='utf-8-sig'))
diagram_sources = ''
if not compact:
    diagram_sources = '<section class="chapter" id="diagram-sources"><h1>Nguồn Mermaid của sơ đồ</h1>'
    for anchor, definition in sorted(mermaid_sources.items()):
        name = anchor.removeprefix('mermaid-')
        if technical:
            diagram_sources += f'<h2 id="{anchor}">{escape(name)}.mmd</h2><pre><code>{escape(definition)}</code></pre>'
        else:
            diagram_sources += (f'<details id="{anchor}"><summary><code>figures/{escape(name)}.mmd</code></summary>'
                                f'<pre><code>{escape(definition)}</code></pre></details>')
    diagram_sources += '</section>'
    toc.append(('diagram-sources', 'Nguồn Mermaid của sơ đồ', []))
chapter_index = contents(toc) if seminar else list_links((row[:2] for row in toc), True)
index = ('<section class="front"><h1>Mục lục</h1>' + chapter_index +
         '<h2>Danh mục hình</h2>' + list_links(figures, True) +
         ('<h2>Ảnh giao diện</h2>' + list_links(capture_index, True) if capture_index else '') +
         '<h2>Danh mục bảng</h2>' + list_links(tables, True) + '</section>')
cover = '''<section class="cover"><p class="institution">TRƯỜNG ĐẠI HỌC SÀI GÒN<br>KHOA CÔNG NGHỆ THÔNG TIN</p>
<div class="cover-main"><p class="kicker">SEMINAR CHUYÊN NGÀNH · CHUYÊN KHẢO NGHIÊN CỨU</p>
<h1>Phone Commander</h1><p class="subtitle">Điều phối và kiểm chứng thao tác giao diện trên đội thiết bị di động</p>
<p class="en-title">A Technical Monograph on Mobile GUI Agents and Multi-Device Orchestration</p></div>
<p class="cover-foot">Nhóm 2B<br>Thành phố Hồ Chí Minh · 2026</p></section>'''
html = ('<!doctype html><html lang="vi"><meta charset="utf-8"><title>Phone Commander · Chuyên khảo Seminar</title>'
        f'<style>{style}</style><body>{cover}<section class="front">{front}</section>{highlights}{index}'
        + ''.join(sections) + diagram_sources + '</body></html>')
destination.write_text(html, encoding='utf-8')
