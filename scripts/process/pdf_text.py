"""Offline PDF extraction only. Never executes PDF JavaScript or performs network I/O."""
import json
import sys
from pypdf import PdfReader
reader = PdfReader(sys.argv[1])
if reader.is_encrypted:
    raise ValueError('Encrypted PDF requires manual review')
if len(reader.pages) > 80:
    raise ValueError('PDF exceeds 80-page extraction limit')
parts = []
for page in reader.pages:
    parts.append(page.extract_text() or '')
    if sum(map(len, parts)) > 150000:
        raise ValueError('PDF text exceeds extraction limit')
text = '\n'.join(parts).strip()
print(json.dumps({'pageCount': len(reader.pages), 'text': text, 'needsOCR': len(text) < 80}, ensure_ascii=False))
