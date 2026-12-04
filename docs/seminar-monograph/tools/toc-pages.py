"""Fill or verify printed contents page numbers using PDF link destinations."""

from pathlib import Path
import re
import sys

from pypdf import PdfReader


html_path, pdf_path = map(Path, sys.argv[1:3])
source = html_path.read_text(encoding='utf-8')
reader = PdfReader(pdf_path)
destinations = reader.named_destinations
verify = '--verify' in sys.argv[3:]
pattern = re.compile(r'(<span class="toc-page" data-destination="([\w-]+)">)([^<]+)(</span>)')


def fill(match):
    prefix, anchor, previous, suffix = match.groups()
    destination = destinations.get('/' + anchor)
    if destination is None:
        raise ValueError(f'Chưa có điểm đến trong PDF: {anchor}')
    page = reader.get_destination_page_number(destination)
    if page < 0:
        raise ValueError(f'Điểm đến không có trang hợp lệ: {anchor}')
    number = str(page + 1)
    if verify and previous != number:
        raise ValueError(f'Sai số trang ở {anchor}: mục lục {previous}, PDF {number}')
    return prefix + number + suffix


updated, count = pattern.subn(fill, source)
if not count:
    raise ValueError('Không tìm thấy mục lục có số trang')
if not verify:
    html_path.write_text(updated, encoding='utf-8')
print(f'{count} dòng mục lục, {len(reader.pages)} trang PDF')
