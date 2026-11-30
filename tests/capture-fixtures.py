"""Build sanitized historical HTML fixtures for local tests, never production data."""
import sys
from pathlib import Path
from bs4 import BeautifulSoup
source=Path(sys.argv[1]);dest=Path(__file__).parent/'fixtures';dest.mkdir(exist_ok=True)
for original,target,selector in [('pension.html','pension-index.html','body'),('pension-schemes.html','pension-schemes.html','#content-page'),('pension-criteria.html','pension-criteria.html','#content-page')]:
 soup=BeautifulSoup((source/original).read_bytes(),'html.parser')
 for node in soup.select('script,style,input,textarea,select,button,iframe,img,link'):node.decompose()
 root=soup.select_one(selector) or soup.body
 content='<!-- Historical public HTML fixture: NEVER a live-crawl fallback. -->\n<html><head><title>Sevana Pension</title></head><body>'+str(root)+'</body></html>'
 (dest/target).write_text(content)
