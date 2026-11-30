#!/usr/bin/env python3
"""Small public-text quality gate before enabling automated translation runs.
This is NOT a proof of correctness; it catches known bad-model regressions.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent/'crawler'))
from translate import Translator,malayalam
root=Path(__file__).resolve().parents[1]
t=Translator(root/'artifacts/translation-cache.json')
examples=[
 ('ഭിന്നശേഷിയുള്ള വിദ്യാര്‍ഥികള്‍ക്ക് പഠനോപകരണങ്ങളും യൂണിഫോമും വാങ്ങുന്നതിന് ധനസഹായം നല്‍കുന്ന പദ്ധതി.',['disab','student']),
 ('ബി.പി.എല്‍ കുടുംബത്തില്‍പ്പെട്ട വയോജനങ്ങള്‍ക്ക് സൗജന്യ ഗ്ലൂക്കോമീറ്റർ വിതരണം.',['glucometer']),
 ('കര്‍ഷക തൊഴിലാളി പെന്‍ഷന്‍',['pension']),
]
for original,required in examples:
 translated=t.translate(original,'en')
 if not all(word in translated.lower() for word in required):raise RuntimeError('Translation quality smoke check failed; do not publish new translations')
 print('Malayalam to English check passed.')
result=t.translate('Students with disabilities can apply.','ml')
if not malayalam(result):raise RuntimeError('Malayalam output missing')
print('English to Malayalam check passed. Original text must still accompany translations.')
