from base64 import b64decode
import json
import os
from pathlib import Path
from struct import unpack
import subprocess
import sys
import tempfile

from docx import Document
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH as Align
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.opc.constants import RELATIONSHIP_TYPE as RT
from docx.shared import Cm, Pt, RGBColor
from lxml import etree, html


source, output, cover = map(Path, sys.argv[1:4])
tree = html.parse(str(source), parser=html.HTMLParser(encoding='utf-8'))
compact = bool(tree.xpath('//article[@data-continue]'))
seminar = bool(tree.xpath('//article[@class="study-sheet"]'))
doc = Document(cover) if cover.is_file() else Document()
doc.core_properties.title = 'Phone Commander – Chuyên khảo nghiên cứu'
doc.core_properties.subject = 'Kiến trúc, thuật toán điều phối và đánh giá thực nghiệm'
doc.core_properties.author = 'Nhóm 2B'

if cover.is_file():
    first_body = next(p._p for p in doc.paragraphs if p.style.name == 'Heading 1' and p.text.strip() == 'TÓM TẮT')
    body = doc._body._body
    replacing = False
    for item in list(body):
        replacing = replacing or item is first_body
        if replacing and not item.tag.endswith('}sectPr'):
            body.remove(item)
else:
    doc.add_paragraph('TRƯỜNG ĐẠI HỌC SÀI GÒN', style='Title')
    doc.add_paragraph('PHONE COMMANDER', style='Title')
    doc.add_paragraph('Điều phối và kiểm chứng thao tác giao diện trên đội thiết bị di động', style='Title')
    doc.add_paragraph('Nhóm 2B · Thành phố Hồ Chí Minh · 2026')

section = doc.sections[-1]
section.page_width, section.page_height = Cm(21), Cm(29.7)
margins = (1.76, 1.76, 2.55, 1.95) if compact else (2.25, 2.25, 2.75, 2.15)
section.top_margin, section.bottom_margin, section.left_margin, section.right_margin = map(Cm, margins)


def element(name, **attributes):
    node = OxmlElement(name)
    for key, value in attributes.items():
        node.set(qn(key.replace('_', ':')), str(value))
    return node


def text_style(style):
    style.font.name = 'Times New Roman'
    style.font.size = Pt(13)
    style.font.color.rgb = RGBColor(0, 0, 0)
    fonts = style.element.get_or_add_rPr().rFonts
    for attr in list(fonts.attrib):
        if 'theme' in attr.lower():
            del fonts.attrib[attr]
    for attr in ('ascii', 'hAnsi', 'eastAsia', 'cs'):
        fonts.set(qn('w:' + attr), 'Times New Roman')


for style in doc.styles:
    if style.type in (WD_STYLE_TYPE.PARAGRAPH, WD_STYLE_TYPE.CHARACTER):
        text_style(style)
for name in ('Report Caption', 'Report Center', 'Report Cell', 'Report List', 'Report Reference'):
    if name not in doc.styles:
        doc.styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH).base_style = doc.styles['Normal']
    style = doc.styles[name]
    text_style(style)
    style.paragraph_format.first_line_indent = Cm(0)
    style.paragraph_format.space_after = Pt(4)
    style.paragraph_format.line_spacing = 1.12

normal = doc.styles['Normal'].paragraph_format
normal.alignment = Align.JUSTIFY
normal.line_spacing = 1.27 if compact else 1.36
normal.space_after = Pt(6)
normal.widow_control = True
for level in range(1, 6):
    fmt = doc.styles[f'Heading {level}'].paragraph_format
    fmt.first_line_indent = Cm(0)
    fmt.keep_with_next = True
    fmt.keep_together = True
    fmt.page_break_before = False
    fmt.space_before = Pt(11 if level > 1 else 0)
    fmt.space_after = Pt(6)
    fmt.line_spacing = 1.12

math_path = Path(os.environ.get('MONOGRAPH_MATH_XSL', 'C:/Program Files/Microsoft Office/Root/Office16/MML2OMML.XSL'))
math_transform = etree.XSLT(etree.parse(str(math_path))) if math_path.exists() else None


def inline(paragraph, node, bold=False, italic=False):
    def run(value):
        if value:
            text = paragraph.add_run(value)
            text.bold = bold
            text.italic = italic

    run(node.text)
    for child in node:
        href = child.get('href', '')
        if child.tag == 'a' and href.startswith(('https://', 'http://')):
            link_id = paragraph.part.relate_to(href, RT.HYPERLINK, is_external=True)
            link = element('w:hyperlink', r_id=link_id)
            linked = paragraph.add_run(child.text_content())
            linked.underline = True
            link.append(linked._r)
            paragraph._p.append(link)
        elif child.tag == 'br':
            paragraph.add_run().add_break()
        else:
            inline(paragraph, child, bold or child.tag in ('strong', 'b'), italic or child.tag in ('em', 'i'))
        run(child.tail)


def caption(text, keep=False):
    paragraph = doc.add_paragraph(text, style='Report Caption')
    paragraph.alignment = Align.CENTER
    paragraph.paragraph_format.keep_with_next = keep


def add_table(node, study):
    rows = node.xpath('./thead/tr|./tbody/tr|./tr')
    if not rows:
        return
    count = max(len(row) for row in rows)
    widths = {2: (.33, .67), 3: (.31, .33, .36), 4: (.19, .27, .28, .26), 5: (.18, .21, .18, .20, .23)}
    fractions = widths.get(count, [1 / count] * count)
    if count == 3:
        first_header = rows[0][0].text_content().strip()
        if len(rows) > 55:
            fractions = (.72, .14, .14)
        elif study and first_header == 'Điểm tra cứu':
            fractions = (.57, .30, .13)
        elif study and first_header == 'Ca':
            fractions = (.11, .42, .47)

    table = doc.add_table(rows=len(rows), cols=count)
    table.autofit = False
    props = table._tbl.tblPr
    borders = element('w:tblBorders')
    for edge in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        borders.append(element('w:' + edge, w_val='single', w_sz=5, w_color='D9D9D9'))
    props.append(borders)
    padding = element('w:tblCellMar')
    for edge in ('top', 'bottom', 'left', 'right'):
        size = 40 if study and edge in ('top', 'bottom') else 80
        padding.append(element('w:' + edge, w_w=size, w_type='dxa'))
    props.append(padding)

    for column, fraction in zip(table.columns, fractions, strict=True):
        column.width = Cm(16.1 * fraction)
    for index, (word_row, html_row) in enumerate(zip(table.rows, rows, strict=True)):
        row_props = word_row._tr.get_or_add_trPr()
        row_props.append(element('w:cantSplit'))
        if index == 0:
            row_props.append(element('w:tblHeader'))
        for cell, fraction, html_cell in zip(word_row.cells, fractions, html_row):
            cell.width = Cm(16.1 * fraction)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            paragraph = cell.paragraphs[0]
            paragraph.style = 'Report Cell'
            if study:
                paragraph.paragraph_format.space_after = Pt(1)
                paragraph.paragraph_format.line_spacing = 1.04
            inline(paragraph, html_cell, index == 0)
            if index == 0:
                cell._tc.get_or_add_tcPr().append(element('w:shd', w_fill='EDEDED'))


SVG_CONVERTER = """
const fs = require('node:fs');
const sharp = require(process.argv[1]);
const pairs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
async function worker(index) {
  for (let i = index; i < pairs.length; i += 4) {
    const [input, output] = pairs[i];
    await sharp(input, {density: 125}).resize({width: 1350}).png().toFile(output);
  }
}
Promise.all([0, 1, 2, 3].map(worker)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
"""


def prepare_figures(tmp):
    pairs, paths = [], {}
    for index, node in enumerate(tree.xpath('//figure[svg or img]'), 1):
        svg = tmp / f'figure-{index:03}.svg'
        png = svg.with_suffix('.png')
        img = node.find('img')
        if img is not None:
            prefix = 'data:image/png;base64,'
            url = img.get('src', '')
            if not url.startswith(prefix):
                raise ValueError('Ảnh giao diện phải là PNG nhúng')
            png.write_bytes(b64decode(url[len(prefix):], validate=True))
        else:
            raw = etree.tostring(node.find('svg'), encoding='unicode', method='xml', with_tail=False)
            for raw_name, native_name in (('viewbox', 'viewBox'), ('markerwidth', 'markerWidth'),
                                          ('markerheight', 'markerHeight'), ('refx', 'refX'), ('refy', 'refY')):
                raw = raw.replace(raw_name + '=', native_name + '=')
            svg.write_text(raw, encoding='utf-8')
            pairs.append([str(svg), str(png)])
        paths[node.get('id')] = png
    manifest = tmp / 'figures.json'
    manifest.write_text(json.dumps(pairs), encoding='utf-8')
    node_bin = os.environ.get('MONOGRAPH_NODE', 'node')
    sharp = os.environ.get('MONOGRAPH_SHARP_MODULE', 'sharp')
    subprocess.run([node_bin, '-e', SVG_CONVERTER, sharp, str(manifest)], check=True)
    return paths


def drawing(node, paths, study):
    png = paths[node.get('id')]
    paragraph = doc.add_paragraph(style='Report Center')
    paragraph.alignment = Align.CENTER
    paragraph.paragraph_format.keep_with_next = True
    width = 15.5
    if study is not None:
        width = 13.5 if study.get('id', '').endswith('-trace') else 14.65
    img = node.find('img')
    if img is not None:
        with png.open('rb') as file:
            image_width, image_height = unpack('>II', file.read(24)[16:24])
        width = min(width, 12.6 * image_width / image_height)
    shape = paragraph.add_run().add_picture(str(png), width=Cm(width))
    if img is not None:
        shape._inline.docPr.set('descr', img.get('alt', ''))
    cap = node.find('figcaption')
    if cap is not None:
        caption(cap.text_content())


def render(node, paths, study=None):
    tag = node.tag
    if tag == 'article' and node.get('class') == 'study-sheet':
        for child in node:
            render(child, paths, node)
    elif tag in {'h1', 'h2', 'h3', 'h4', 'h5'}:
        title = node.text_content().strip()
        previous = node.getprevious()
        chapter_heading = False
        if seminar and tag == 'h1' and previous is not None and previous.get('class') == 'kicker':
            label = previous.text_content().strip()
            if label.startswith('CHƯƠNG '):
                title = f'Chương {int(label.split()[1])}. {title}'
                chapter_heading = True
        paragraph = doc.add_heading(title, int(tag[1]))
        if chapter_heading or (study is not None and previous is None and study.get('data-continue') is None):
            paragraph.paragraph_format.page_break_before = True
            paragraph.paragraph_format.space_before = Pt(0)
    elif tag == 'p':
        klass = node.get('class', '')
        if klass == 'kicker':
            label = node.text_content().strip()
            if seminar and label.startswith('CHƯƠNG '):
                return
            paragraph = doc.add_paragraph(label, style='Report Reference')
            paragraph.runs[0].bold = True
            paragraph.paragraph_format.keep_with_next = True
            paragraph.paragraph_format.page_break_before = label in ('CHƯƠNG 01', 'PHỤ LỤC A')
            if not paragraph.paragraph_format.page_break_before:
                paragraph.paragraph_format.space_before = Pt(16)
        elif klass == 'tablecap':
            caption(node.text_content(), True)
        else:
            paragraph = doc.add_paragraph()
            inline(paragraph, node)
            if study is not None:
                paragraph.paragraph_format.line_spacing = 1.15 if compact else 1.2
                paragraph.paragraph_format.space_after = Pt(4)
    elif tag in {'ol', 'ul'}:
        for index, item in enumerate(node.findall('li'), 1):
            paragraph = doc.add_paragraph(style='Report List')
            paragraph.paragraph_format.left_indent = Cm(.45)
            paragraph.add_run(f'{index}. ' if tag == 'ol' else '•  ')
            inline(paragraph, item)
    elif tag == 'div' and node.get('class') == 'equation':
        paragraph = doc.add_paragraph(style='Report Center')
        paragraph.alignment = Align.CENTER
        math = node.find('math')
        if math is not None and math_transform is not None:
            xml = etree.tostring(math, encoding='utf-8', method='xml', with_tail=False)
            paragraph._p.append(math_transform(etree.fromstring(xml)).getroot())
        elif math is not None:
            inline(paragraph, math)
    elif tag == 'table':
        add_table(node, study is not None)
    elif tag == 'figure':
        drawing(node, paths, study)
    elif tag == 'pre':
        paragraph = doc.add_paragraph(node.text_content().strip(), style='Report Reference')
        paragraph.paragraph_format.keep_together = True
    elif tag == 'blockquote':
        for child in node:
            render(child, paths, study)


def render_section(section, paths):
    if (section.get('class') or '').startswith('front'):
        doc.add_paragraph(style='Report Center').paragraph_format.page_break_before = True
    for child in section:
        render(child, paths)


def contents_field():
    paragraph = doc.add_paragraph()
    paragraph.add_run()._r.append(element('w:fldChar', w_fldCharType='begin', w_dirty='true'))
    instruction = element('w:instrText', xml_space='preserve')
    instruction.text = ' TOC \\o "1-2" \\h \\z ' if seminar else ' TOC \\o "1-1" \\h \\z '
    paragraph.add_run()._r.append(instruction)
    paragraph.add_run()._r.append(element('w:fldChar', w_fldCharType='separate'))
    paragraph.add_run()._r.append(element('w:fldChar', w_fldCharType='end'))


with tempfile.TemporaryDirectory(prefix='pc-docx-figures-') as temporary:
    paths = prepare_figures(Path(temporary))
    sections = tree.xpath('//body/section')[1:]
    if compact and len(sections) > 1 and sections[1].get('id') == 'technical-highlights':
        for intro in sections[:2]:
            render_section(intro, paths)
        sections = sections[2:]
    doc.add_paragraph('MỤC LỤC', style='Title').paragraph_format.page_break_before = True
    contents_field()
    doc.add_heading('Danh mục hình và bảng', 1)
    for item in tree.xpath('//section/figure/figcaption|//figure[@class="ui-evidence"]/figcaption|//p[@class="tablecap"]'):
        doc.add_paragraph(item.text_content(), style='Report Reference')
    for item in sections:
        if item.get('id') == 'diagram-sources' or item.xpath('./h1[text()="Mục lục"]'):
            continue
        render_section(item, paths)
    print(f'Figures {len(paths)}')

doc.settings.element.append(element('w:updateFields', w_val='true'))
doc.save(output)
