#!/usr/bin/env python3
"""Collect official evidence, translate, and emit an atomic versioned JSON catalogue.
Runs outside Holm. Nothing here reads or writes user bookmarks/notes.
"""
import argparse
import copy
import hashlib
import json
import re
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from adapters import discover, document_text, clean
from network import Client, SourceBlocked
from translate import Translator

ROOT=Path(__file__).resolve().parents[2]

def now():return datetime.now(timezone.utc).isoformat().replace('+00:00','Z')
def digest(text):return hashlib.sha256(text.encode()).hexdigest()
def pending_count(status):
    if isinstance(status.get('pendingCount'),int):return status['pendingCount']
    match=re.search(r'; (\d+) awaiting extraction',status.get('message',''))
    return int(match.group(1)) if match else 0
def write_json(path,data):
    path=Path(path);path.parent.mkdir(parents=True,exist_ok=True)
    temp=path.with_suffix('.tmp');temp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n');temp.replace(path)

def build_record(candidate,source,translator,overlays,previous,checked):
    original=clean(candidate['text'])
    fingerprint=digest(original)
    overlay=overlays.get(candidate['id'],{})
    pinned=overlay.get('sourceHash')==fingerprint
    if previous and previous['sourceHash']==fingerprint:
        record=copy.deepcopy(previous)
        record.update(lastCheckedAt=checked,verification='source_confirmed')
        if record.get('rules'):record['lastVerifiedAt']=checked
        return record
    title,title_methods=translator.bilingual(candidate['title'],overlay.get('titleTranslation'))
    excerpt=original[:3500]
    texts,methods=translator.bilingual(excerpt,overlay.get('textTranslation') if pinned else None)
    summary={language:value[:900] for language,value in texts.items()}
    rules=copy.deepcopy(overlay.get('rules')) if pinned else None
    record={
        'id':candidate['id'],'title':title,'summary':summary,'sourceText':texts,
        'aliases':overlay.get('aliases',[]) if pinned else [],
        'department':source['department'],'categories':overlay.get('categories',candidate['categories']) if pinned else candidate['categories'],
        'scope':overlay.get('scope',candidate['scope']) if pinned else candidate['scope'],
        'sourceId':source['id'],'sourceUrl':candidate['sourceUrl'],'applicationUrl':candidate['applicationUrl'],
        'criteriaUrl':candidate.get('criteriaUrl',candidate['sourceUrl']),
        'sourceHash':fingerprint,'lastCheckedAt':checked,'lastVerifiedAt':checked if pinned and rules else None,
        'verification':'source_confirmed','rules':rules,'rulesComplete':False,
        'applicationStatus':'unknown','deadline':None,'documents':overlay.get('documents',[]) if pinned else [],
        'steps':overlay.get('steps',[]) if pinned else [],'translation':methods,'titleTranslation':title_methods,
        'translationModel':'IndicTrans2 distilled 200M (revision-pinned)' if 'machine' in methods.values() else None,
    }
    return record

def run(args):
    sources=json.loads((ROOT/'config/sources.json').read_text())
    overlays=json.loads((ROOT/'config/verified-excerpts.json').read_text())
    base=Path(args.previous)
    previous=json.loads(base.read_text()) if base.exists() else {'schemes':[],'sources':[]}
    records={r['id']:copy.deepcopy(r) for r in previous['schemes']}
    statuses={r['id']:r for r in previous.get('sources',[])}
    client=Client(urlsplit(s['url']).hostname for s in sources)
    translator=Translator(ROOT/'artifacts/translation-cache.json',enabled=not args.no_translate)
    report=[];pending=[];success=0
    for source in sources:
        old=statuses.get(source['id'],{})
        if args.only and source['id'] not in args.only.split(','):
            report.append(copy.deepcopy(old) if old else {**{k:source[k] for k in ('id','name','url')},'status':'not_checked','lastAttemptedAt':None,'lastCheckedAt':None,'message':''})
            continue
        status={k:source[k] for k in ('id','name','url')}
        status.update(status='not_checked',lastAttemptedAt=now(),lastCheckedAt=old.get('lastCheckedAt'),message='',pendingCount=pending_count(old))
        try:
            candidates=[]
            for start in source['paths']:
                data,headers,final=client.get(start)
                if source.get('browser') and args.browser:
                    # Render only a successful JS shell, not a blocked website.
                    if len(document_text(data,headers.get('Content-Type','')))<150:
                        data,headers,final=client.render(final)
                path=ROOT/'artifacts/raw'/source['id']/(digest(final)+'.html')
                path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
                candidates.extend(discover(source,data,final))
            checked=now();success+=1
            status.update(status='ok',lastCheckedAt=checked)
            source_pending=0;found=set()
            for candidate in candidates:
                found.add(candidate['id'])
                try:
                    if candidate.get('follow'):
                        data,headers,final=client.get(candidate['sourceUrl'])
                        candidate['sourceUrl']=final
                        text=document_text(data,headers.get('Content-Type',''))
                        # Keep the index title as context but never manufacture a scheme from empty content.
                        if len(text)<80:raise RuntimeError('Detail page contains insufficient text')
                        candidate['text']=candidate['title']+' — '+text
                        path=ROOT/'artifacts/raw'/source['id']/(digest(final)+'.bin')
                        path.write_bytes(data)
                    record=build_record(candidate,source,translator,overlays,records.get(candidate['id']),checked)
                    records[record['id']]=record
                except Exception as error:
                    source_pending+=1
                    # Do not leave changed information falsely marked fresh/verified.
                    if candidate['id'] in records:
                        records[candidate['id']]['verification']='changed'
                    pending.append({'sourceId':source['id'],'id':candidate['id'],'url':candidate['sourceUrl'],'reason':str(error)[:250]})
            # Missing entries may be moved, not discontinued. Preserve and flag them.
            for record in records.values():
                if record['sourceId']==source['id'] and record['id'] not in found:
                    record['verification']='changed'
            status['pendingCount']=source_pending
            status['message']=str(len(candidates))+' entries checked; '+str(source_pending)+' awaiting extraction or translation.'
        except Exception as error:
            status.update(status='blocked' if isinstance(error,SourceBlocked) else 'error',message=str(error)[:250])
            for record in records.values():
                if record['sourceId']==source['id']:record['verification']='unavailable'
        report.append(status)
        print(source['id']+': '+status['status']+' '+status['message'],flush=True)
    if not success:raise RuntimeError('No source checks succeeded; refusing to replace catalogue')
    if len(records)>250:raise RuntimeError('Catalogue exceeds current bounded app capacity')
    output={'schemaVersion':1,'runId':'crawl-'+uuid.uuid4().hex,'generatedAt':now(),'schemes':list(records.values()),'sources':report,'pendingCount':sum(pending_count(status) for status in report)}
    encoded=json.dumps(output,ensure_ascii=False).encode()
    if len(encoded)>950000:raise RuntimeError('Catalogue exceeds safe import size')
    write_json(args.output,output)
    write_json(ROOT/'artifacts/pending.json',pending)
    translator.save()
    print('Catalogue: %s records. %s pending. %s'%(len(records),len(pending),args.output))

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--previous',default=str(ROOT/'api/catalogue.json'))
    p.add_argument('--output',default=str(ROOT/'artifacts/catalogue.json'))
    p.add_argument('--only',default='',help='Comma-separated source IDs for a targeted check; other source timestamps remain unchanged')
    p.add_argument('--no-translate',action='store_true',help='Only publish records with existing authored/cached translations; queue the rest')
    p.add_argument('--browser',action='store_true',help='Allow headless rendering of successful JS-only pages')
    run(p.parse_args())
