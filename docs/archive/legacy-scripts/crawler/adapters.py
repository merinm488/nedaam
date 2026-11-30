"""Explicit adapters; directories are not silently treated as welfare schemes."""
import hashlib
import re
from urllib.parse import urljoin
from bs4 import BeautifulSoup

def clean(value):
    return re.sub(r'\s+',' ',value).strip()

def identifier(source, key):
    return source+'-'+hashlib.sha256(key.encode()).hexdigest()[:16]

def tags(text):
    mapping={
        'education':('education','scholar','student','വിദ്യാ','വിദ്യാർ','വിദ്യാര്','പഠി','പഠന','സ്കോള'),
        'seniors':('old age','elder','senior','വയോ','വാര്‍ദ്ധക്യ','വാർദ്ധക്യ','മുതിര്‍ന്ന'),
        'women':('women','widow','mother','വിധവ','സ്ത്രീ','വനിത','അമ്മ','പെൺ'),
        'disability':('disab','ഭിന്നശേഷി','വൈകല്യ','വികലാംഗ'),
        'employment':('employment','livelihood','തൊഴി'),
        'agriculture':('agricult','farmer','കൃഷി','കര്‍ഷ','കർഷ'),
        'fisheries':('fish','മത്സ്യ'),
        'housing':('housing','slum','life mission','വീട്','ഭവന'),
        'health':('health','medical','treatment','ചികിത്സ','ആരോഗ്യ','ഗ്ലൂക്കോ','ദന്ത'),
        'transgender':('transgender','ട്രാന്‍സ്','ട്രാൻസ്')}
    lower=text.lower()
    return [key for key,words in mapping.items() if any(w in lower for w in words)]

def extract_suneethi(html,url):
    soup=BeautifulSoup(html,'html.parser')
    records=[]
    counts={}
    for block in soup.select('#services .services__content'):
        group=clean(block.select_one('h3').get_text(' ')) if block.select_one('h3') else ''
        for li in block.select('ol > li'):
            content=clean(li.get_text(' '))
            if not content:continue
            strong=li.select('strong')
            title=clean(' '.join(x.get_text(' ') for x in strong)) if strong else re.split(r'\s[-–]\s',content,maxsplit=1)[0]
            key=group+'|'+title
            counts[key]=counts.get(key,0)+1
            key+='|'+str(counts[key])
            records.append({'id':identifier('suneethi',key),'title':title,'text':content,'sourceUrl':url,'applicationUrl':url,'categories':tags(group+' '+content),'scope':'state','criteriaUrl':urljoin(url,'criteria.php')})
    return records

def discover(source,html,url):
    soup=BeautifulSoup(html,'html.parser')
    kind=source['adapter']
    if kind=='suneethi':return extract_suneethi(html,url)
    if kind=='directory':return []
    if kind=='pension':
        result=[]
        for panel in soup.select('#content-page .toggle'):
            heading=panel.select_one('.tab-index a')
            body=panel.select_one('.content-tab p')
            criteria=panel.select_one('a[href*="pentypeid="]')
            if not heading or not body or not criteria:continue
            title=clean(heading.get_text(' '));href=criteria['href']
            result.append({'id':identifier(source['id'],href.lower()),'title':title,'text':title+' — '+clean(body.get_text(' ')),'sourceUrl':url,'applicationUrl':url,'criteriaUrl':urljoin(url,href),'categories':tags(title),'scope':'central' if 'ദേശീയ' in title else 'state'})
        return result
    if kind=='lsg':
        links=soup.select('.field--name-body a[href]')
    elif kind=='egrantz':
        links=[a for a in soup.select('a[href]') if '/egrantz_uploads/' in a.get('href','')][:8]
    else:
        links=[a for a in soup.select('main a[href], article a[href], .content a[href]') if re.search(r'scheme|scholar|പദ്ധതി|സ്കോള',a.get_text(' '),re.I)][:6]
    records=[]
    seen=set()
    for a in links:
        title=clean(a.get_text(' '));href=urljoin(url,a['href'])
        if href in seen or len(title)<5:continue
        seen.add(href)
        # Conservative state-scheme scope; distinguish explicitly central programmes.
        scope='central' if re.search(r'pradhan|national|mahatma gandhi|indira|pm.yasasvi',title,re.I) else 'unknown'
        if kind=='lsg' and re.search(r'life|ayyankali|ems housing',title,re.I):scope='state'
        if kind=='egrantz':scope='unknown'
        records.append({'id':identifier(source['id'],href),'title':title[:600],'text':title,'sourceUrl':href,'applicationUrl':url,'categories':tags(title),'scope':scope,'follow':True})
    return records[:10]

def document_text(data,content_type):
    if 'pdf' in content_type or data.startswith(b'%PDF'):
        from pypdf import PdfReader
        from io import BytesIO
        reader=PdfReader(BytesIO(data))
        if len(reader.pages)>30:raise RuntimeError('PDF exceeds page limit')
        value='\n'.join(page.extract_text() or '' for page in reader.pages)
        if len(value.strip())<80:raise RuntimeError('Scanned PDF needs OCR; no text invented')
        return clean(value)[:12000]
    soup=BeautifulSoup(data,'html.parser')
    for el in soup.select('script,style,nav,header,footer,input,select,button'):el.decompose()
    root=soup.select_one('.field--name-body') or soup.select_one('#content-page') or soup.select_one('main') or soup.select_one('article') or soup.body or soup
    return clean(root.get_text(' '))[:12000]
