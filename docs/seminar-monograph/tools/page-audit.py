import re
import sys
from pypdf import PdfReader

reader = PdfReader(sys.argv[1])
starts = []
for number, page in enumerate(reader.pages, 1):
    text = page.extract_text()
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    for line in lines[:7]:
        if re.fullmatch(r'CHƯƠNG \d{2}|PHỤ LỤC [A-E]|Nguồn Mermaid của sơ đồ', line):
            starts.append((line, number))
            break

print(f'Tổng số trang PDF: {len(reader.pages)}')
for index, (label, first) in enumerate(starts):
    last = starts[index + 1][1] - 1 if index + 1 < len(starts) else len(reader.pages)
    print(f'{label}: {first}–{last} ({last-first+1} trang)')
